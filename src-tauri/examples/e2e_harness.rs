// LEGAL NOTE:
// LATTICE (tm) - The Portable and standard Markdown Editor
// Copyright (C) 2026 Owner of blessini.com (a.k.a Blessia)
// See LICENCE file in GitHUB root folder of the repository.

//! Desktop E2E test harness (Windows / macOS / Linux).
//!
//! Requires a pre-built instrumented Lattice binary:
//! ```
//! npm run build:e2e_test                               # embed frontend assets (E2E mode)
//! RUSTFLAGS="-C instrument-coverage" \
//!   cargo build --bin lattice --features e2e_test      # --features, no env-var cfg needed
//! ```
//!
//! Then run this harness:
//! ```
//! cargo run --example e2e_harness --manifest-path src-tauri/Cargo.toml
//! ```
//!
//! Each scenario launches the binary, waits for a signal, writes
//! `e2e_shutdown.txt` to trigger a clean exit (portable WM_QUIT equivalent),
//! then asserts success.  Coverage profraw files are written by the binary on
//! exit and merged into the combined llvm-cov report by the build pipeline.
//!
//! # Scenarios
//! 1. `cli_no_args`        — app starts with no file paths → one empty window
//! 2. `cli_single_path`    — app starts with one file path → file window
//! 3. `cli_multi_path`     — app starts with two paths → two windows
//! 4. `conflict_detection` — reproduces the conflict scenario (replaces reproduce_conflict.rs)
//! 5. `daily_note_defaults`, `daily_note_cw_no_prefix` — clicks the 🗒 toolbar
//!    button twice in the real WebView; the note is created once, opened in
//!    the editor, and the second click leaves it untouched (STST, Chapter DLN)
//! 6. `last_vault` — a launch without a document works in the last vault, and
//!    in the home vault once that vault is gone (STST, Chapter VLT)
//! 7. `start_view` — a window opens in the view its settings choose, with and
//!    without a document (STST, REQ-LTTCE-WIN-00003)
//! 8. `copy_diagram` — a Mermaid diagram's "Copy Mermaid Code", "Copy SVG" and "Copy
//!    PNG image" buttons, clicked in the real WebView; the system clipboard is read
//!    back after each (STST, REQ-LTTCE-PRV-00004 / 00006 / 00007)
//!
//! Every launch gets an isolated home (`LATTICE_E2E_HOME`, honoured by E2E
//! builds only), so no scenario reads or writes the real home vault.

use chrono::{Local, NaiveDate};
use lattice_lib::daily_note::{
    daily_note_base_name, daily_note_title, DailyNotePrefix, DAILY_NOTE_PREFIX_DEFAULT,
};
use lattice_lib::e2e::{E2E_HOME_ENV, WEBVIEW2_USER_DATA_ENV};
use lattice_lib::last_vault::LAST_VAULT_FILE;
use std::fs;
use std::path::{Path, PathBuf};
use std::io::Read;
use std::process::{Child, Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

// ─────────────────────────────────────────────────────────────────────────────
// Paths
// ─────────────────────────────────────────────────────────────────────────────

fn repo_root() -> PathBuf {
    let cwd = std::env::current_dir().expect("cannot get cwd");
    if cwd.ends_with("src-tauri") {
        cwd.parent().expect("src-tauri has no parent").to_path_buf()
    } else {
        cwd
    }
}

/// Path to the instrumented Lattice binary.
///
/// `cargo llvm-cov --no-report run` redirects `CARGO_TARGET_DIR` to `target/llvm-cov/`
/// on a clean build (CI / first run), so the binary lands in `target/llvm-cov/debug/`.
/// On a warm-cache local build where nothing changed, cargo-llvm-cov skips
/// recompilation and runs the existing binary, leaving it in `target/debug/`.
/// We check `target/llvm-cov/debug/` first (CI path) and fall back to `target/debug/`
/// (local dev path).  Using whichever binary cargo-llvm-cov actually built ensures
/// profraw files share the same build-ID and map correctly in `cargo llvm-cov report`.
///
/// On macOS 14+/Sequoia, WKWebView's WebContent XPC service requires the host app to
/// have a `.app` bundle with `CFBundleIdentifier` in `Info.plist`.  A raw cargo binary
/// has no bundle context → XPC terminates immediately.  `build-test.sh` creates a
/// minimal bundle, copies the binary inside, signs it, and points `LATTICE_E2E_BIN`
/// at the binary within the bundle so this function picks it up.
fn lattice_bin(repo_root: &PathBuf) -> PathBuf {
    // build-test.sh (macOS) sets this to the binary inside a minimal .app bundle.
    if let Ok(override_bin) = std::env::var("LATTICE_E2E_BIN") {
        let p = PathBuf::from(&override_bin);
        if p.exists() {
            return p;
        }
        eprintln!(
            "[WARN] LATTICE_E2E_BIN={override_bin} does not exist; falling back to default path"
        );
    }
    let name = if cfg!(target_os = "windows") { "lattice.exe" } else { "lattice" };
    let src_tauri = repo_root.join("src-tauri");
    // Prefer the cargo-llvm-cov redirected target dir (clean / CI build).
    let llvm_cov = src_tauri.join("target").join("llvm-cov").join("debug").join(name);
    if llvm_cov.exists() {
        return llvm_cov;
    }
    // Fallback: warm-cache local build — binary stayed in the standard target dir.
    src_tauri.join("target").join("debug").join(name)
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/// The isolated home folder of the launch named `name` — the app's home vault
/// and its last-vault memory live there instead of in the real home
/// (`lattice_lib::e2e::isolated_home`, E2E builds only).
fn e2e_home(root: &Path, name: &str) -> PathBuf {
    root.join("src-tauri").join("target").join("e2e-home").join(name)
}

/// Launch the Lattice binary with optional CLI arguments, in its own
/// isolated home (see [`e2e_home`]).
fn launch(bin: &PathBuf, root: &PathBuf, args: &[&str], profile_name: &str) -> Child {
    launch_in_home(bin, root, args, profile_name, &e2e_home(root, profile_name))
}

/// Launch with an explicit isolated home — for scenarios whose launches
/// share one, so state written by one launch is seen by the next.
/// Sets LLVM_PROFILE_FILE so each launch writes its own profraw, and gives
/// the WebView its own data folder inside the home (`WEBVIEW2_USER_DATA_ENV`).
fn launch_in_home(bin: &PathBuf, root: &PathBuf, args: &[&str], profile_name: &str, home: &Path) -> Child {
    let profraw = root
        .join("src-tauri")
        .join("target")
        .join("llvm-cov")
        .join(format!("{}.profraw", profile_name));

    Command::new(bin)
        .args(args)
        .current_dir(root)
        .env("LLVM_PROFILE_FILE", &profraw)
        .env(E2E_HOME_ENV, home)
        .env(WEBVIEW2_USER_DATA_ENV, home.join("webview2"))
        .spawn()
        .unwrap_or_else(|e| panic!("Failed to launch lattice binary: {e}"))
}

/// Write the shutdown signal file.  The app polls for this every 500 ms and
/// calls `app_handle.exit(0)` — the portable WM_QUIT equivalent.
fn signal_shutdown(root: &PathBuf) {
    fs::write(root.join("e2e_shutdown.txt"), "shutdown")
        .expect("cannot write e2e_shutdown.txt");
}

/// Wait up to `timeout` for `signal_file` to appear.
/// Aborts early if the child process exits (user closed the window, crash, etc.).
/// Returns `(found, child)` — child is returned so the caller can still shut it down.
fn wait_for_signal(
    signal_file: &PathBuf,
    mut child: Child,
    timeout: Duration,
) -> (bool, Child) {
    let start = Instant::now();
    while start.elapsed() < timeout {
        if signal_file.exists() { return (true, child); }
        // If the child already exited there is nothing left to wait for.
        match child.try_wait() {
            Ok(Some(_)) => {
                println!("\n  [child exited before signal]");
                return (false, child);
            }
            _ => {}
        }
        thread::sleep(Duration::from_millis(500));
        print!(".");
        use std::io::Write;
        std::io::stdout().flush().ok();
    }
    (false, child)
}

/// Ask the app to exit cleanly, then wait; kill as a last resort.
/// Always cleans up `e2e_shutdown.txt` — the app deletes it on a clean exit,
/// but if we fall through to kill() the file may still be on disk.
fn shutdown(mut child: Child, root: &PathBuf) {
    signal_shutdown(root);
    let deadline = Instant::now() + Duration::from_secs(10);
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if Instant::now() < deadline => {
                thread::sleep(Duration::from_millis(200));
            }
            _ => { let _ = child.kill(); break; }
        }
    }
    // Safety net: remove signal file if the app was killed before it could.
    let _ = fs::remove_file(root.join("e2e_shutdown.txt"));
}

// ─────────────────────────────────────────────────────────────────────────────
// Scenarios
// ─────────────────────────────────────────────────────────────────────────────

/// Wait up to `timeout` for the frontend startup signal (`e2e_startup_ok.txt`).
/// Returns `(started, child)`.  Removes the signal file on success so it does
/// not bleed into the next scenario.
fn wait_for_startup(root: &PathBuf, child: Child, timeout: Duration) -> (bool, Child) {
    let startup = root.join("e2e_startup_ok.txt");
    let (ok, child) = wait_for_signal(&startup, child, timeout);
    if ok { let _ = fs::remove_file(&startup); }
    (ok, child)
}

/// Prime the WebView runtime before the timed scenarios begin.
///
/// On a *fresh* CI runner the very first WebView2 launch is slow: WebView2 has
/// to create its per-user data folder and perform first-run initialisation,
/// which can exceed the 15 s per-scenario startup budget. This was observed on
/// GitHub Actions `windows-latest`, where `cli_no_args` (the first scenario)
/// failed with "frontend did not signal startup within 15 s" while every later
/// scenario passed — they reused the now-warm runtime and started in < 5 s.
/// Local Windows runs always have a warm WebView2 and pass 4/4, which is why
/// this only ever reproduced in CI.
///
/// We do one throwaway launch with a generous cold-start budget so the timed
/// scenarios below all see a warm runtime and can keep their tight 15 s budget
/// (a genuinely hung scenario therefore still fails fast). A warm-up failure is
/// non-fatal: the real scenarios still run and report the true result.
fn warm_up(bin: &PathBuf, root: &PathBuf) {
    println!("\n[WARM-UP] Priming WebView runtime (first cold launch can exceed the 15 s scenario budget) …");
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt")); // stale cleanup
    let child = launch(bin, root, &[], "warmup");
    let (ok, child) = wait_for_startup(root, child, Duration::from_secs(30));
    println!(
        "\n[WARM-UP] {}",
        if ok { "runtime warm — proceeding with scenarios" } else { "no startup signal (continuing anyway)" }
    );
    shutdown(child, root);
}

/// Scenario 1: no CLI args → app starts, frontend loads, no crash.
fn scenario_cli_no_args(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] cli_no_args");
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt")); // stale cleanup
    let child = launch(bin, root, &[], "cli_no_args");
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    if !started {
        println!("\n → FAIL (frontend did not signal startup within 15 s)");
        shutdown(child, root);
        return false;
    }
    thread::sleep(Duration::from_secs(2)); // brief settle for coverage flush
    shutdown(child, root);
    println!(" → PASS");
    true
}

/// Scenario 2: single file path → app opens that file, frontend loads.
fn scenario_cli_single_path(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] cli_single_path");
    let file = root.join("e2e_single.md");
    fs::write(&file, "# E2E Single Path\n").expect("cannot write test file");
    let path_str = file.to_string_lossy().into_owned();
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt")); // stale cleanup
    let child = launch(bin, root, &[&path_str], "cli_single_path");
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    let _ = fs::remove_file(&file);
    if !started {
        println!("\n → FAIL (frontend did not signal startup within 15 s)");
        shutdown(child, root);
        return false;
    }
    thread::sleep(Duration::from_secs(2));
    shutdown(child, root);
    println!(" → PASS");
    true
}

/// Scenario 3: multiple file paths → app opens each file, frontend loads.
fn scenario_cli_multi_path(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] cli_multi_path");
    let file_a = root.join("e2e_multi_a.md");
    let file_b = root.join("e2e_multi_b.md");
    fs::write(&file_a, "# E2E Multi A\n").expect("cannot write test file a");
    fs::write(&file_b, "# E2E Multi B\n").expect("cannot write test file b");
    let path_a = file_a.to_string_lossy().into_owned();
    let path_b = file_b.to_string_lossy().into_owned();
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt")); // stale cleanup
    let child = launch(bin, root, &[&path_a, &path_b], "cli_multi_path");
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    let _ = fs::remove_file(&file_a);
    let _ = fs::remove_file(&file_b);
    if !started {
        println!("\n → FAIL (frontend did not signal startup within 15 s)");
        shutdown(child, root);
        return false;
    }
    thread::sleep(Duration::from_secs(2));
    shutdown(child, root);
    println!(" → PASS");
    true
}

/// Scenario 4: conflict (external-edit) detection.
///
/// Flow:
/// 1. Harness writes `conflict_test.md` with initial content.
/// 2. App launches with the file as CLI arg.
/// 3. Harness waits for `e2e_startup_ok.txt` (frontend loaded signal) → FAIL if absent.
/// 4. Brief settle so React + watchFile finish registering the notify watcher.
/// 5. Harness overwrites `conflict_test.md` on disk with different content.
/// 6. Rust notify watcher fires → emits `"file-changed"` Tauri event.
/// 7. `StaticRuntime.dev.ts::setupTestModeListeners` catches the event and calls
///    `invoke("write_text_file", { path: "conflict_success.txt", … })`.
///    (Active because the frontend was built with `vite.e2e_test.config.ts`.)
/// 8. Harness detects `conflict_success.txt` → PASS.
fn scenario_conflict(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] conflict_detection");
    let test_file   = root.join("conflict_test.md");
    let success_path = root.join("conflict_success.txt");

    // Safety: clean up any leftover signals from a previous failed run.
    let _ = fs::remove_file(&success_path);
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt"));

    fs::write(&test_file, "# Conflict Test\n\nInitial content.")
        .expect("cannot write conflict_test.md");

    let path_str = test_file.to_string_lossy().into_owned();
    let child = launch(bin, root, &[&path_str], "conflict");

    // Step 3: wait for frontend to load before doing anything else.
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    if !started {
        println!("\n → FAIL (frontend did not signal startup within 15 s)");
        shutdown(child, root);
        let _ = fs::remove_file(&test_file);
        return false;
    }

    // Step 4: brief settle so watchFile finishes registering the notify watcher.
    println!(" settling (3 s after startup) …");
    thread::sleep(Duration::from_secs(3));

    // Step 5: external modification → triggers the notify watcher.
    println!(" writing external change to conflict_test.md …");
    fs::write(&test_file, "# Conflict Test\n\nInitial content.\n\n[EXTERNAL EDIT — conflict trigger]")
        .expect("cannot overwrite conflict_test.md");

    // Steps 6-8: wait for the frontend to write conflict_success.txt.
    let timeout = Duration::from_secs(30);
    println!(" waiting up to {}s for conflict_success.txt …", timeout.as_secs());
    let (ok, child) = wait_for_signal(&success_path, child, timeout);
    if ok {
        let content = fs::read_to_string(&success_path).unwrap_or_default();
        println!("\n  conflict_success.txt: {}", content.trim());
        let _ = fs::remove_file(&success_path);
    }

    shutdown(child, root);
    let _ = fs::remove_file(&test_file);

    if ok { println!(" → PASS"); } else { println!("\n → FAIL (timeout/exit)"); }
    ok
}


//******************************************************************************
// Daily note scenarios (STST, Chapter DLN)
//******************************************************************************
// The frontend half is src/services/StaticRuntime/DailyNoteE2EDriver.ts (E2E
// builds only). Both write down the file and folder paths on which they wait
// for each other (Rust and TypeScript cannot import each other);
// E2EProtocol.test.ts checks they are the same. Harness → app
// signals are directories, so the app can poll them with the side-effect-free
// `is_dir` command.

/// Created before launch: tells the driver the scenario is active.
const DAILY_NOTE_E2E_MARKER: &str = "e2e_daily_note";

fn daily_note_click_signal(n: u32) -> String { format!("e2e_daily_note_click_{n}") }
fn daily_note_done_file(n: u32) -> String { format!("e2e_daily_note_click_{n}_done.txt") }

/// One run of the app with one fixture vault.
struct DailyNoteVariant {
    name: &'static str,
    /// Body of the fixture vault's `.lattice/settings.json`.
    settings_json: &'static str,
    /// What that settings file must resolve to.
    prefix: &'static str,
    use_calendar_week_title: bool,
}

/// Defaults (absent keys → `DLN`, file-name title), and both non-defaults at
/// once (empty prefix → no leading dash, calendar-week title).
const DAILY_NOTE_VARIANTS: [DailyNoteVariant; 2] = [
    DailyNoteVariant {
        name: "daily_note_defaults",
        settings_json: "{}",
        prefix: DAILY_NOTE_PREFIX_DEFAULT,
        use_calendar_week_title: false,
    },
    DailyNoteVariant {
        name: "daily_note_cw_no_prefix",
        settings_json: r#"{ "dailyNotePrefix": "", "useCalendarWeekTitle": true }"#,
        prefix: "",
        use_calendar_week_title: true,
    },
];


//******************************************************************************
// clear_daily_note_signals
//******************************************************************************
/// Remove every signal of the daily-note protocol from `root`.
fn clear_daily_note_signals(root: &Path) {
    let _ = fs::remove_dir(root.join(DAILY_NOTE_E2E_MARKER));
    for n in [1, 2] {
        let _ = fs::remove_dir(root.join(daily_note_click_signal(n)));
        let _ = fs::remove_file(root.join(daily_note_done_file(n)));
    }
}
// clear_daily_note_signals END ************************************************


//******************************************************************************
// click_and_wait
//******************************************************************************
/// Signal click `n`, wait for the driver's done file, return its content
/// (`clicks=<k>\n<window title>`) and the child.
fn click_and_wait(root: &Path, n: u32, child: Child) -> (Result<String, String>, Child) {
    if let Err(e) = fs::create_dir(root.join(daily_note_click_signal(n))) {
        return (Err(format!("cannot create click {n} signal: {e}")), child);
    }
    let done = root.join(daily_note_done_file(n));
    let (ok, child) = wait_for_signal(&done, child, Duration::from_secs(30));
    if !ok {
        return (Err(format!("no done file for click {n} within 30 s")), child);
    }
    // The driver writes the file in one call; a short pause covers the gap
    // between the file appearing and its content being flushed.
    thread::sleep(Duration::from_millis(200));
    let report = fs::read_to_string(&done).unwrap_or_default();
    // write_text_file gives the file native line endings — CRLF on Windows.
    println!("\n  click {n}: {}", report.lines().collect::<Vec<_>>().join(" | "));
    if report.starts_with("ERROR") {
        return (Err(format!("driver reported: {report}")), child);
    }
    (Ok(report), child)
}
// click_and_wait END **********************************************************


//******************************************************************************
// check_daily_note_clicks
//******************************************************************************
/// The assertions of one daily-note run, after startup. `days` holds the
/// local date before launch and now — a run that crosses midnight may
/// legitimately produce either note.
fn check_daily_note_clicks(
    root: &Path,
    vault: &Path,
    v: &DailyNoteVariant,
    first_day: NaiveDate,
    child: Child,
) -> (Result<(), String>, Child) {
    let prefix = match DailyNotePrefix::new(v.prefix) {
        Ok(p) => p,
        Err(e) => return (Err(format!("bad variant prefix: {e}")), child),
    };
    let daily_dir = vault.join("daily");

    // ── Click 1: the note is created with its title and opened ───────────────
    let (report, child) = click_and_wait(root, 1, child);
    let report = match report { Ok(r) => r, Err(e) => return (Err(e), child) };

    let found = [first_day, Local::now().date_naive()].into_iter().find_map(|day| {
        let base = daily_note_base_name(&prefix, day);
        let path = daily_dir.join(format!("{base}.md"));
        path.is_file().then_some((day, base, path))
    });
    let Some((day, base, note)) = found else {
        return (Err(format!("no daily note was created in {}", daily_dir.display())), child);
    };
    let file_name = format!("{base}.md");
    if !report.contains(&file_name) {
        return (Err(format!("window title does not show {file_name}: {report:?}")), child);
    }

    let expected = daily_note_title(&base, day, v.use_calendar_week_title);
    let content = fs::read_to_string(&note).unwrap_or_default();
    if content != expected {
        return (Err(format!("note content {content:?}, expected exactly {expected:?}")), child);
    }
    let modified = fs::metadata(&note).and_then(|m| m.modified()).ok();

    // Let a rewrite show up in the timestamp even on a coarse filesystem clock.
    thread::sleep(Duration::from_millis(1500));

    // ── Click 2: same note, still open, not changed on disk ──────────────────
    let (report, child) = click_and_wait(root, 2, child);
    let report = match report { Ok(r) => r, Err(e) => return (Err(e), child) };
    if !report.contains(&file_name) {
        return (Err(format!("after click 2 the window shows {report:?}")), child);
    }
    if report.lines().nth(1).is_some_and(|title| title.starts_with("* ")) {
        return (Err(format!("click 2 left the document dirty: {report:?}")), child);
    }
    if fs::read_to_string(&note).unwrap_or_default() != content {
        return (Err("click 2 changed the note's content".into()), child);
    }
    if fs::metadata(&note).and_then(|m| m.modified()).ok() != modified {
        return (Err("click 2 rewrote the note (modification time changed)".into()), child);
    }
    let notes = fs::read_dir(&daily_dir).map(|d| d.count()).unwrap_or(0);
    if notes != 1 {
        return (Err(format!("expected exactly one note in the folder, found {notes}")), child);
    }
    (Ok(()), child)
}
// check_daily_note_clicks END *************************************************


//******************************************************************************
// scenario_daily_note
//******************************************************************************
/// Scenario 5: the 🗒 toolbar button, end to end, for one settings variant.
///
/// Flow:
/// 1. Fixture vault `src-tauri/target/e2e-daily-note/<variant>/` with
///    `.lattice/settings.json` and `start.md`; the vault walk-up from
///    `start.md` finds this vault first, so the run never touches a real one.
/// 2. Marker directory, launch with `start.md`, wait for startup, settle 3 s
///    so the vault settings are loaded before the first click.
/// 3. Click 1 → the note `<prefix>-YYYY-MM-DD-ddd.md` exists in `daily/` with
///    exactly the title line, and the window title shows it.
/// 4. Click 2 → content and modification time unchanged, still the only
///    note, window still shows it and is not dirty.
fn scenario_daily_note(bin: &PathBuf, root: &PathBuf, v: &DailyNoteVariant) -> bool {
    println!("\n[SCENARIO] {}", v.name);
    let vault = root.join("src-tauri").join("target").join("e2e-daily-note").join(v.name);
    let _ = fs::remove_dir_all(&vault);
    let setup = fs::create_dir_all(vault.join(".lattice"))
        .and_then(|_| fs::write(vault.join(".lattice").join("settings.json"), v.settings_json))
        .and_then(|_| fs::write(vault.join("start.md"), "# Daily note E2E\n"));
    if let Err(e) = setup {
        println!(" → FAIL (cannot create fixture vault: {e})");
        return false;
    }

    let start = vault.join("start.md").to_string_lossy().into_owned();
    let result = daily_note_launch(bin, root, &e2e_home(root, v.name), &[&start], v.name, &vault, v);
    match result {
        Ok(()) => {
            let _ = fs::remove_dir_all(&vault);
            println!(" → PASS");
            true
        }
        Err(e) => {
            // The fixture stays on disk for inspection; the next run clears it.
            println!("\n → FAIL ({e}); fixture kept at {}", vault.display());
            false
        }
    }
}
// scenario_daily_note END *****************************************************


//******************************************************************************
// daily_note_launch
//******************************************************************************
/// One launch that clicks the 🗒 button twice and checks the note in
/// `<notes_root>/daily` (see [`check_daily_note_clicks`]); the notes root is
/// the vault folder, except for the home vault (`<home>/lattice-notes`).
/// `args` empty = launch without a document. Signals are cleared before and after.
fn daily_note_launch(
    bin: &PathBuf,
    root: &PathBuf,
    home: &Path,
    args: &[&str],
    profile: &str,
    vault: &Path,
    v: &DailyNoteVariant,
) -> Result<(), String> {
    clear_daily_note_signals(root);
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt"));
    fs::create_dir(root.join(DAILY_NOTE_E2E_MARKER))
        .map_err(|e| format!("cannot create scenario marker: {e}"))?;

    let first_day = Local::now().date_naive();
    let child = launch_in_home(bin, root, args, profile, home);
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    let (result, child) = if started {
        println!(" settling (3 s after startup) …");
        thread::sleep(Duration::from_secs(3));
        check_daily_note_clicks(root, vault, v, first_day, child)
    } else {
        (Err("frontend did not signal startup within 15 s".into()), child)
    };

    shutdown(child, root);
    clear_daily_note_signals(root);
    result
}
// daily_note_launch END *******************************************************


//******************************************************************************
// last_vault_steps
//******************************************************************************
/// The three launches of [`scenario_last_vault`], sharing one isolated home.
fn last_vault_steps(bin: &PathBuf, root: &PathBuf, home: &Path, notes: &Path) -> Result<(), String> {
    // Both vaults have settings "{}": default prefix, file-name title.
    let defaults = &DAILY_NOTE_VARIANTS[0];

    // 1. A document inside `notes` makes it the last vault.
    let start = notes.join("start.md").to_string_lossy().into_owned();
    let child = launch_in_home(bin, root, &[&start], "last_vault_1_document", home);
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    if started {
        thread::sleep(Duration::from_secs(3));
    }
    shutdown(child, root);
    if !started {
        return Err("launch 1: frontend did not signal startup within 15 s".into());
    }
    let state = home.join("app-local-data").join(LAST_VAULT_FILE);
    let text = fs::read_to_string(&state)
        .map_err(|e| format!("launch 1 left no {}: {e}", state.display()))?;
    let remembered = serde_json::from_str::<serde_json::Value>(&text)
        .ok()
        .and_then(|j| j["vaultSettingsPath"].as_str().map(PathBuf::from));
    let expected = notes.join(".lattice").join("settings.json");
    if remembered.as_deref() != Some(expected.as_path()) {
        return Err(format!("launch 1 remembered {remembered:?}, expected {}", expected.display()));
    }
    println!("  launch 1: last vault = {}", expected.display());

    // 2. No document: the window works in `notes` at once (REQ-LTTCE-VLT-00001/-00002).
    daily_note_launch(bin, root, home, &[], "last_vault_2_no_document", notes, defaults)
        .map_err(|e| format!("launch 2 (no document): {e}"))?;

    // 3. `notes` is no longer a vault: no document falls back to the home vault (-00003),
    //    whose notes live under `<home>/lattice-notes` (settings::get_vault_root).
    fs::remove_dir_all(notes.join(".lattice")).map_err(|e| format!("cannot remove the vault: {e}"))?;
    let home_notes = home.join("lattice-notes");
    daily_note_launch(bin, root, home, &[], "last_vault_3_vault_gone", &home_notes, defaults)
        .map_err(|e| format!("launch 3 (vault gone): {e}"))
}
// last_vault_steps END ********************************************************


//******************************************************************************
// scenario_last_vault
//******************************************************************************
/// Scenario 6: the last vault (STST, Chapter VLT).
///
/// 1. Launch on a document in the fixture vault `notes` → the app remembers
///    `notes` in `<home>/app-local-data/last-vault.json`.
/// 2. Launch **without** a document, click 🗒 twice → today's note is created
///    in `notes/daily`, with no file or Settings opened first.
/// 3. Remove `notes/.lattice`, launch without a document, click 🗒 twice →
///    the note goes to the home vault, `<home>/lattice-notes/daily`.
///
/// All three launches share one isolated home, so the real home vault and the
/// real last-vault file are never touched.
fn scenario_last_vault(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] last_vault");
    let base = root.join("src-tauri").join("target").join("e2e-last-vault");
    let home = base.join("home");
    let notes = base.join("notes");
    let _ = fs::remove_dir_all(&base);
    let setup = fs::create_dir_all(notes.join(".lattice"))
        .and_then(|_| fs::write(notes.join(".lattice").join("settings.json"), "{}"))
        .and_then(|_| fs::write(notes.join("start.md"), "# Last vault E2E\n"))
        .and_then(|_| fs::create_dir_all(&home));
    if let Err(e) = setup {
        println!(" → FAIL (cannot create fixture: {e})");
        return false;
    }

    match last_vault_steps(bin, root, &home, &notes) {
        Ok(()) => {
            let _ = fs::remove_dir_all(&base);
            println!(" → PASS");
            true
        }
        Err(e) => {
            println!("\n → FAIL ({e}); fixture kept at {}", base.display());
            false
        }
    }
}
// scenario_last_vault END *****************************************************


//******************************************************************************
// start_view_launch
//******************************************************************************
/// Paths on which the harness and `src/services/StaticRuntime/StartViewE2EDriver.ts`
/// wait for each other (written in both; `E2EProtocol.test.ts` checks they are the same).
const START_VIEW_E2E_MARKER: &str = "e2e_start_view";
const START_VIEW_E2E_REPORT: &str = "e2e_start_view.txt";

/// One launch: the driver reports the view the window settled in, which must
/// be `expected`. `args` empty = launch without a document. Signals are
/// cleared before and after.
fn start_view_launch(
    bin: &PathBuf,
    root: &PathBuf,
    home: &Path,
    args: &[&str],
    profile: &str,
    expected: &str,
) -> Result<(), String> {
    let clear = || {
        let _ = fs::remove_dir(root.join(START_VIEW_E2E_MARKER));
        let _ = fs::remove_file(root.join(START_VIEW_E2E_REPORT));
    };
    clear();
    let _ = fs::remove_file(root.join("e2e_startup_ok.txt"));
    fs::create_dir(root.join(START_VIEW_E2E_MARKER))
        .map_err(|e| format!("cannot create scenario marker: {e}"))?;

    let child = launch_in_home(bin, root, args, profile, home);
    let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
    let (result, child) = if started {
        // The driver reports within its 15 s change budget plus 1.5 s settling.
        let (reported, child) = wait_for_signal(&root.join(START_VIEW_E2E_REPORT), child, Duration::from_secs(30));
        thread::sleep(Duration::from_millis(200)); // content flushed after the file appears
        let view = fs::read_to_string(root.join(START_VIEW_E2E_REPORT)).unwrap_or_default();
        let view = view.trim();
        println!("\n  {profile}: started in {view:?}");
        let result = if !reported {
            Err("no start-view report within 30 s".to_string())
        } else if view == expected {
            Ok(())
        } else {
            Err(format!("started in {view:?}, expected {expected:?}"))
        };
        (result, child)
    } else {
        (Err("frontend did not signal startup within 15 s".into()), child)
    };

    shutdown(child, root);
    clear();
    result
}
// start_view_launch END *******************************************************


//******************************************************************************
// scenario_start_view
//******************************************************************************
/// Scenario 7: the start view (STST for REQ-LTTCE-WIN-00003).
///
/// 1. A document in a vault with settings `{}` → the default, Preview.
/// 2. A document in a vault whose `startViewWithFile` is `dual-top` → that.
/// 3. No document, the home vault's `startViewWithoutFile` is `dual` → that.
///
/// The default without a document, Edit, is also the view before the settings
/// arrive, so a launch cannot tell it from "nothing applied"; the unit tests
/// (src/lib/view-mode.test.ts, App.test.tsx) cover it. Each launch has its own
/// isolated home.
fn scenario_start_view(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] start_view");
    let base = root.join("src-tauri").join("target").join("e2e-start-view");
    let _ = fs::remove_dir_all(&base);

    let vault = |name: &str, settings: &str| -> Result<String, String> {
        let dir = base.join(name);
        fs::create_dir_all(dir.join(".lattice"))
            .and_then(|_| fs::write(dir.join(".lattice").join("settings.json"), settings))
            .and_then(|_| fs::write(dir.join("start.md"), "# Start view E2E\n"))
            .map_err(|e| format!("cannot create fixture {name}: {e}"))?;
        Ok(dir.join("start.md").to_string_lossy().into_owned())
    };
    let steps = || -> Result<(), String> {
        let default_doc = vault("default", "{}")?;
        start_view_launch(bin, root, &base.join("home-1"), &[&default_doc], "start_view_1_file_default", "preview")?;

        let set_doc = vault("set", r#"{ "startViewWithFile": "dual-top" }"#)?;
        start_view_launch(bin, root, &base.join("home-2"), &[&set_doc], "start_view_2_file_set", "dual-top")?;

        // Without a document a fresh home has no last vault: the home vault applies.
        let home = base.join("home-3");
        fs::create_dir_all(home.join(".lattice"))
            .and_then(|_| fs::write(home.join(".lattice").join("settings.json"), r#"{ "startViewWithoutFile": "dual" }"#))
            .map_err(|e| format!("cannot create the home vault: {e}"))?;
        start_view_launch(bin, root, &home, &[], "start_view_3_no_file_set", "dual")
    };

    match steps() {
        Ok(()) => {
            let _ = fs::remove_dir_all(&base);
            println!(" → PASS");
            true
        }
        Err(e) => {
            println!("\n → FAIL ({e}); fixture kept at {}", base.display());
            false
        }
    }
}
// scenario_start_view END *****************************************************


/// Paths on which the harness and `src/services/StaticRuntime/CopyDiagramE2EDriver.ts`
/// wait for each other (written in both; `E2EProtocol.test.ts` checks they are the same). Click n is button n of
/// [`COPY_DIAGRAM_BUTTONS`].
const COPY_DIAGRAM_E2E_MARKER: &str = "e2e_copy_diagram";
const COPY_DIAGRAM_E2E_TARGETS: &str = "e2e_copy_diagram_targets.txt";
/// The diagram buttons' accessible names (aria-label) in click order (`COPY_MERMAID_CODE_LABEL`,
/// `COPY_SVG_LABEL`, `COPY_IMAGE_LABEL` in `CodeBlock.tsx`).
const COPY_DIAGRAM_BUTTONS: [&str; 3] = ["Copy Mermaid Code", "Copy SVG", "Copy PNG image"];
fn copy_diagram_click_signal(n: u32) -> String { format!("e2e_copy_diagram_click_{n}") }
fn copy_diagram_done_file(n: u32) -> String { format!("e2e_copy_diagram_click_{n}_done.txt") }

/// The Mermaid source of the fixture — what "Copy Mermaid Code" must put on the clipboard.
const COPY_DIAGRAM_SOURCE: &str = "graph TD; A-->B";

/// Loads the clipboard class of .NET, which ships with Windows PowerShell.
const CLIPBOARD_PRELUDE: &str =
    "Add-Type -AssemblyName System.Windows.Forms; [Console]::OutputEncoding = [Text.Encoding]::UTF8; ";

/// The longest one Windows PowerShell call may take ([`clipboard_powershell`]).
/// Pairs with the driver's `signalTimeoutMs` — see docs/60-test-strategy.md,
/// "One clock"; checked by `E2EProtocol.test.ts`.
const POWERSHELL_LIMIT: Duration = Duration::from_secs(90);
/// The most PowerShell calls between two click signals of [`copy_diagram_click`]:
/// read the clipboard the last click left (`read_clipboard`), clear it, click
/// (`os_click`). Click 1 has only the last two. Read only by `E2EProtocol.test.ts`.
#[allow(dead_code)]
const HARNESS_CALLS_PER_CLICK: u32 = 3;


//******************************************************************************
// clipboard_powershell
//******************************************************************************
/// Run `script` (after [`CLIPBOARD_PRELUDE`]) in Windows PowerShell, in a
/// single-threaded apartment as the clipboard class requires; its stdout.
/// Windows only, like the harness itself — elsewhere this fails with an error.
/// Killed, with an error, after [`POWERSHELL_LIMIT`]. Its output is read by two
/// threads while it runs, so a large clipboard text cannot fill a pipe and
/// stall it.
fn clipboard_powershell(script: &str) -> Result<String, String> {
    let mut child = Command::new("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-STA", "-Command", &format!("{CLIPBOARD_PRELUDE}{script}")])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("cannot run powershell.exe: {e}"))?;
    let read_all = |mut pipe: Box<dyn Read + Send>| thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = pipe.read_to_end(&mut bytes);
        String::from_utf8_lossy(&bytes).into_owned()
    });
    let stdout = child.stdout.take().map(|p| read_all(Box::new(p)));
    let stderr = child.stderr.take().map(|p| read_all(Box::new(p)));
    let deadline = Instant::now() + POWERSHELL_LIMIT;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) if Instant::now() < deadline => thread::sleep(Duration::from_millis(100)),
            Ok(None) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("powershell.exe did not finish within {} s", POWERSHELL_LIMIT.as_secs()));
            }
            Err(e) => return Err(format!("cannot wait for powershell.exe: {e}")),
        }
    };
    let joined = |h: Option<thread::JoinHandle<String>>| h.and_then(|h| h.join().ok()).unwrap_or_default();
    let (out, err) = (joined(stdout), joined(stderr));
    if !status.success() {
        return Err(format!("clipboard script failed: {}", err.trim()));
    }
    Ok(out)
}
// clipboard_powershell END ****************************************************


//******************************************************************************
// read_clipboard
//******************************************************************************
/// The system clipboard as an application pasting from it sees it: the size of
/// the image on it (`None` without one) and its text (empty without any).
fn read_clipboard() -> Result<(Option<(u32, u32)>, String), String> {
    let out = clipboard_powershell(
        "$i = [System.Windows.Forms.Clipboard]::GetImage(); \
         if ($i) { [Console]::Out.Write('image=' + $i.Width + 'x' + $i.Height + \"`n\") } \
         else { [Console]::Out.Write(\"image=none`n\") }; \
         [Console]::Out.Write([System.Windows.Forms.Clipboard]::GetText())",
    )?;
    let (first, text) = out.split_once('\n').ok_or_else(|| format!("unexpected clipboard report {out:?}"))?;
    let image = first.trim().strip_prefix("image=")
        .and_then(|s| s.split_once('x'))
        .and_then(|(w, h)| Some((w.parse().ok()?, h.parse().ok()?)));
    // The clipboard holds Windows line endings.
    Ok((image, text.replace("\r\n", "\n")))
}
// read_clipboard END **********************************************************


//******************************************************************************
// os_click
//******************************************************************************
/// Click the real mouse at physical client pixel `(x, y)` of the main window of
/// process `pid` — a genuine user gesture, which the WebView requires for a
/// copy and a script's `click()` is not. Windows' own `user32` functions, called
/// from Windows PowerShell: no new dependency.
///
/// Refuses (an error, no click) unless, checked immediately before the click,
/// the app window is in front, not minimised, and the window under the target
/// point is the app's own (`WindowFromPoint` → root ancestor) — so neither a
/// window that popped up, nor an always-on-top one, nor a target off-screen can
/// take the click on a developer's desktop. Moves the developer's mouse pointer.
///
/// Move, press and release go to Windows in **one** `SendInput` call, which
/// inserts them back to back: a user moving the mouse during the run cannot
/// slip a movement between "move there" and "press" (with `SetCursorPos`, a
/// pause, then `mouse_event`, a full-suite run did exactly that and missed).
///
/// Bringing the window to the front (`Front`) has to get past Windows' foreground
/// lock, which lets a process do it only in some situations: first after
/// moving the pointer to the target (a move, no button — the process then sent
/// the last input), then — if a Windows shell panel (class
/// `Windows.UI.Core.CoreWindow`, e.g. the search panel) is in front — by
/// closing it with Escape, then by attaching to the current front window's
/// input thread (`AttachThreadInput`), finally with an Alt key tap. The method
/// that worked is logged. On the `windows-11-arm` CI runner shell panels held
/// the front (WWAHost, then SearchHost; 2026-11-14); on `windows-latest` and a
/// desktop the first step works at once, so the later ones never run there.
///
/// The script runs per-monitor DPI aware (V2, like the WebView), so physical
/// coordinates also hold on a second monitor with a different scale; on a
/// Windows too old for that it falls back to system DPI awareness.
fn os_click(pid: u32, x: i32, y: i32) -> Result<(), String> {
    let script = format!(
        "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; \
         public struct E2EPoint {{ public int X; public int Y; }} \
         [StructLayout(LayoutKind.Sequential)] public struct E2EMouse {{ \
           public int dx; public int dy; public uint data; public uint flags; public uint time; public IntPtr extra; }} \
         [StructLayout(LayoutKind.Sequential)] public struct E2EInput {{ public uint type; public E2EMouse mi; }} \
         public static class E2EUser32 {{ \
           [DllImport(\"user32.dll\")] public static extern bool SetProcessDpiAwarenessContext(IntPtr c); \
           [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware(); \
           [DllImport(\"user32.dll\")] public static extern bool SetForegroundWindow(IntPtr h); \
           [DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow(); \
           [DllImport(\"user32.dll\")] public static extern bool IsIconic(IntPtr h); \
           [DllImport(\"user32.dll\")] public static extern IntPtr WindowFromPoint(E2EPoint p); \
           [DllImport(\"user32.dll\")] public static extern IntPtr GetAncestor(IntPtr h, uint flags); \
           [DllImport(\"user32.dll\")] public static extern bool ClientToScreen(IntPtr h, ref E2EPoint p); \
           [DllImport(\"user32.dll\")] public static extern int GetSystemMetrics(int i); \
           [DllImport(\"user32.dll\", SetLastError = true)] public static extern uint SendInput(uint n, E2EInput[] i, int size); \
           [DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr pid); \
           [DllImport(\"kernel32.dll\")] public static extern uint GetCurrentThreadId(); \
           [DllImport(\"user32.dll\")] public static extern bool AttachThreadInput(uint a, uint b, bool attach); \
           [DllImport(\"user32.dll\")] public static extern bool BringWindowToTop(IntPtr h); \
           [DllImport(\"user32.dll\")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra); \
           [DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid); \
           [DllImport(\"user32.dll\", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n); \
           [DllImport(\"user32.dll\", SetLastError = true)] public static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access); \
           [DllImport(\"user32.dll\")] public static extern bool CloseDesktop(IntPtr d); \
           public static string Describe(IntPtr h) {{ \
             if (h == IntPtr.Zero) return \"none\"; \
             System.Text.StringBuilder c = new System.Text.StringBuilder(256); GetClassName(h, c, 256); \
             uint pid; GetWindowThreadProcessId(h, out pid); \
             string name = \"?\"; try {{ name = System.Diagnostics.Process.GetProcessById((int)pid).ProcessName; }} catch {{ }} \
             return \"0x\" + h.ToString(\"X\") + \" class=\" + c + \" process=\" + name; }} \
           public static string Diagnose(IntPtr h) {{ \
             IntPtr d = OpenInputDesktop(0, false, 0x0100); \
             string desk = d == IntPtr.Zero ? \"not reachable (error \" + Marshal.GetLastWin32Error() + \")\" : \"reachable\"; \
             if (d != IntPtr.Zero) CloseDesktop(d); \
             return \"front window: \" + Describe(GetForegroundWindow()) + \"; app window: \" + Describe(h) \
               + \"; input desktop: \" + desk \
               + \"; session: \" + System.Diagnostics.Process.GetCurrentProcess().SessionId \
               + \"; interactive: \" + Environment.UserInteractive; }} \
           static bool IsShellPanel(IntPtr w) {{ \
             if (w == IntPtr.Zero) return false; \
             System.Text.StringBuilder c = new System.Text.StringBuilder(256); GetClassName(w, c, 256); \
             return c.ToString() == \"Windows.UI.Core.CoreWindow\"; }} \
           static bool InFront(IntPtr h) {{ \
             for (int i = 0; i < 10; i++) {{ if (GetForegroundWindow() == h) return true; System.Threading.Thread.Sleep(50); }} \
             return false; }} \
           public static string Front(IntPtr h) {{ \
             if (GetForegroundWindow() == h) return \"already in front\"; \
             SetForegroundWindow(h); \
             if (InFront(h)) return \"SetForegroundWindow\"; \
             if (IsShellPanel(GetForegroundWindow())) {{ \
               keybd_event(0x1B, 0, 0, UIntPtr.Zero); keybd_event(0x1B, 0, 2, UIntPtr.Zero); \
               System.Threading.Thread.Sleep(300); \
               SetForegroundWindow(h); \
               if (InFront(h)) return \"Escape closed a shell panel\"; }} \
             IntPtr fg = GetForegroundWindow(); \
             uint me = GetCurrentThreadId(); \
             uint other = fg == IntPtr.Zero ? 0 : GetWindowThreadProcessId(fg, IntPtr.Zero); \
             bool attached = other != 0 && other != me && AttachThreadInput(me, other, true); \
             try {{ BringWindowToTop(h); SetForegroundWindow(h); }} \
             finally {{ if (attached) AttachThreadInput(me, other, false); }} \
             if (InFront(h)) return \"AttachThreadInput\"; \
             keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); \
             SetForegroundWindow(h); \
             if (InFront(h)) return \"Alt tap\"; \
             return \"\"; }} \
           public static void DpiAware() {{ \
             try {{ if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; }} catch (EntryPointNotFoundException) {{ }} \
             SetProcessDPIAware(); }} \
           public static uint Send(E2EPoint p, uint[] actions) {{ \
             int left = GetSystemMetrics(76), top = GetSystemMetrics(77); \
             int width = GetSystemMetrics(78), height = GetSystemMetrics(79); \
             int nx = (int)(((long)(p.X - left) * 65535 + (width - 1) / 2) / (width - 1)); \
             int ny = (int)(((long)(p.Y - top) * 65535 + (height - 1) / 2) / (height - 1)); \
             E2EInput[] seq = new E2EInput[actions.Length]; \
             for (int i = 0; i < actions.Length; i++) {{ \
               seq[i].mi.dx = nx; seq[i].mi.dy = ny; seq[i].mi.flags = actions[i] | 0x4000 | 0x8000; }} \
             return SendInput((uint)seq.Length, seq, Marshal.SizeOf(typeof(E2EInput))); }} \
           public static string Click(IntPtr h, E2EPoint p) {{ \
             if (IsIconic(h)) return \"the app window is minimised\"; \
             if (GetForegroundWindow() != h) return \"the app window is not in front\"; \
             if (GetAncestor(WindowFromPoint(p), 2) != h) return \"another window, or no window, is at the target point\"; \
             uint sent = Send(p, new uint[] {{ 0x0001, 0x0002, 0x0004 }}); \
             return sent == 3 ? \"\" : \"SendInput sent \" + sent + \" of 3 mouse events\"; }} }}'; \
         [E2EUser32]::DpiAware(); \
         $h = (Get-Process -Id {pid}).MainWindowHandle; \
         if ($h -eq [IntPtr]::Zero) {{ throw 'the app has no main window' }}; \
         $p = New-Object E2EPoint; $p.X = {x}; $p.Y = {y}; \
         [E2EUser32]::ClientToScreen($h, [ref]$p) | Out-Null; \
         $moved = [E2EUser32]::Send($p, [uint32[]]@(1)); \
         $how = [E2EUser32]::Front($h); \
         if (-not $how) {{ throw ('no click: the app window could not be brought to the front (pointer move: ' + $moved + ' of 1 event accepted; ' + [E2EUser32]::Diagnose($h) + ')') }}; \
         Start-Sleep -Milliseconds 200; \
         $refused = [E2EUser32]::Click($h, $p); \
         if ($refused) {{ throw \"no click: $refused\" }}; \
         [Console]::Out.Write($how)"
    );
    let how = clipboard_powershell(&script)?;
    println!("\n  window to the front: {}", how.trim());
    Ok(())
}
// os_click END ****************************************************************


//******************************************************************************
// copy_diagram_click
//******************************************************************************
/// Clear the clipboard, click button `n` at `target` with the real mouse,
/// signal the click, wait for the driver's report and require
/// `state=copied`; then return the report and the clipboard content.
fn copy_diagram_click(
    root: &Path,
    n: u32,
    target: (i32, i32),
    child: Child,
) -> (Result<(String, Option<(u32, u32)>, String), String>, Child) {
    // Cleared first, so a copy from an earlier run can never pass for this one.
    // Retried: another process may hold the clipboard open for a moment
    // (CLIPBRD_E_CANT_OPEN), and Clear() itself does not retry.
    if let Err(e) = clipboard_powershell(
        "for ($i = 1; $i -le 10; $i++) { \
           try { [System.Windows.Forms.Clipboard]::Clear(); break } \
           catch { if ($i -eq 10) { throw }; Start-Sleep -Milliseconds 100 } }",
    ) {
        return (Err(e), child);
    }
    if let Err(e) = os_click(child.id(), target.0, target.1) {
        return (Err(format!("click {n}: {e}")), child);
    }
    if let Err(e) = fs::create_dir(root.join(copy_diagram_click_signal(n))) {
        return (Err(format!("cannot create click {n} signal: {e}")), child);
    }
    let done = root.join(copy_diagram_done_file(n));
    let (ok, child) = wait_for_signal(&done, child, Duration::from_secs(20));
    if !ok {
        return (Err(format!("no done file for click {n} within 20 s")), child);
    }
    thread::sleep(Duration::from_millis(200)); // content flushed after the file appears
    let report = fs::read_to_string(&done).unwrap_or_default().replace("\r\n", "\n");
    println!("\n  click {n}: {}", report.lines().collect::<Vec<_>>().join(" | "));
    // A click that missed its button is a harness problem (moved window,
    // stale position), not a copy defect — say so rather than "idle".
    let expected = COPY_DIAGRAM_BUTTONS[(n - 1) as usize];
    if let Some(pointer) = report.lines().find_map(|l| l.strip_prefix("pointer=")) {
        if !pointer.ends_with(&format!("on={expected}")) {
            return (Err(format!("click {n} did not reach \"{expected}\"; the page's last click was {pointer}")), child);
        }
    }
    if !report.starts_with("state=copied") {
        return (Err(format!("click {n}: the button reported {report:?}")), child);
    }
    match read_clipboard() {
        Ok((image, text)) => (Ok((report, image, text)), child),
        Err(e) => (Err(e), child),
    }
}
// copy_diagram_click END ******************************************************


//******************************************************************************
// check_copy_diagram_clicks
//******************************************************************************
/// The three clicks of [`scenario_copy_diagram`] and what each must leave on
/// the system clipboard.
fn check_copy_diagram_clicks(root: &Path, child: Child) -> (Result<(), String>, Child) {
    // The driver reports the buttons' positions once the diagram has its PNG
    // (up to 20 s for rendering and rasterising).
    let targets_file = root.join(COPY_DIAGRAM_E2E_TARGETS);
    let (ok, child) = wait_for_signal(&targets_file, child, Duration::from_secs(40));
    if !ok {
        return (Err("no button positions from the driver within 40 s".into()), child);
    }
    thread::sleep(Duration::from_millis(200)); // content flushed after the file appears
    let report = fs::read_to_string(&targets_file).unwrap_or_default();
    let targets: Vec<(i32, i32)> = report.lines()
        .filter_map(|l| l.trim().split_once(','))
        .filter_map(|(x, y)| Some((x.parse().ok()?, y.parse().ok()?)))
        .collect();
    println!("\n  button positions: {}", report.lines().collect::<Vec<_>>().join(" | "));
    if targets.len() != 3 {
        return (Err(format!("driver reported {report:?} instead of 3 button positions")), child);
    }

    // 1. "Copy Mermaid Code" — the Mermaid source, as plain text.
    let (r, child) = copy_diagram_click(root, 1, targets[0], child);
    match r {
        Ok((_, _, text)) if text == COPY_DIAGRAM_SOURCE => {}
        Ok((_, _, text)) => return (Err(format!("Copy Mermaid Code put {text:?} on the clipboard")), child),
        Err(e) => return (Err(e), child),
    }
    // 2. "Copy SVG" — a standalone SVG document, as plain text.
    let (r, child) = copy_diagram_click(root, 2, targets[1], child);
    match r {
        Ok((_, _, text)) if text.starts_with("<svg") && text.contains("xmlns=\"http://www.w3.org/2000/svg\"") => {}
        Ok((_, _, text)) => {
            let head: String = text.chars().take(80).collect();
            return (Err(format!("Copy SVG put {head:?}… on the clipboard")), child);
        }
        Err(e) => return (Err(e), child),
    }
    // 3. "Copy PNG image" — a picture of exactly the diagram's PNG size.
    let (r, child) = copy_diagram_click(root, 3, targets[2], child);
    let result = match r {
        Ok((report, image, _)) => {
            let png = report.lines().find_map(|l| l.strip_prefix("png=")).unwrap_or("unknown").to_string();
            match image {
                Some((w, h)) if format!("{w}x{h}") == png => Ok(()),
                Some((w, h)) => Err(format!("Copy PNG image put a {w}x{h} image on the clipboard, the PNG is {png}")),
                None => Err("Copy PNG image left no image on the clipboard".to_string()),
            }
        }
        Err(e) => Err(e),
    };
    (result, child)
}
// check_copy_diagram_clicks END ***********************************************


//******************************************************************************
// clear_copy_diagram_signals
//******************************************************************************
/// Remove every signal of the copy-diagram protocol from `root`.
fn clear_copy_diagram_signals(root: &Path) {
    let _ = fs::remove_dir(root.join(COPY_DIAGRAM_E2E_MARKER));
    let _ = fs::remove_file(root.join(COPY_DIAGRAM_E2E_TARGETS));
    for n in 1..=3 {
        let _ = fs::remove_dir(root.join(copy_diagram_click_signal(n)));
        let _ = fs::remove_file(root.join(copy_diagram_done_file(n)));
    }
}
// clear_copy_diagram_signals END **********************************************


//******************************************************************************
// scenario_copy_diagram
//******************************************************************************
/// Scenario 8: the copy buttons of a Mermaid diagram (STST for
/// REQ-LTTCE-PRV-00004 / 00006 / 00007). A document with one diagram opens in
/// Preview (the default with a document); the driver reports where its "Copy
/// Mermaid Code", "Copy SVG" and "Copy PNG image" buttons are, the harness clicks each
/// with the real mouse ([`os_click`]) and reads the system clipboard back
/// through Windows PowerShell — what a paste into another application gets.
///
/// Side effects on a developer machine: the mouse pointer moves, the app
/// window comes to the front, and the clipboard ends up holding the picture.
fn scenario_copy_diagram(bin: &PathBuf, root: &PathBuf) -> bool {
    println!("\n[SCENARIO] copy_diagram");
    // Clicking and the clipboard go through Windows PowerShell and user32; the
    // harness itself only runs on Windows (docs/60-test-strategy.md, step 1c).
    if !cfg!(target_os = "windows") {
        println!(" → SKIP (Windows only: real clicks and the clipboard use Windows PowerShell)");
        return true;
    }
    let vault = root.join("src-tauri").join("target").join("e2e-copy-diagram");
    let _ = fs::remove_dir_all(&vault);

    let steps = || -> Result<(), String> {
        fs::create_dir_all(vault.join(".lattice"))
            .and_then(|_| fs::write(vault.join(".lattice").join("settings.json"), "{}"))
            .and_then(|_| fs::write(
                vault.join("diagram.md"),
                format!("# Copy diagram E2E\n\n```mermaid\n{COPY_DIAGRAM_SOURCE}\n```\n"),
            ))
            .map_err(|e| format!("cannot create fixture: {e}"))?;
        let doc = vault.join("diagram.md").to_string_lossy().into_owned();

        clear_copy_diagram_signals(root);
        let _ = fs::remove_file(root.join("e2e_startup_ok.txt"));
        fs::create_dir(root.join(COPY_DIAGRAM_E2E_MARKER))
            .map_err(|e| format!("cannot create scenario marker: {e}"))?;

        let child = launch(bin, root, &[&doc], "copy_diagram");
        let (started, child) = wait_for_startup(root, child, Duration::from_secs(15));
        let (result, child) = if started {
            check_copy_diagram_clicks(root, child)
        } else {
            (Err("frontend did not signal startup within 15 s".into()), child)
        };
        shutdown(child, root);
        clear_copy_diagram_signals(root);
        result
    };

    match steps() {
        Ok(()) => {
            let _ = fs::remove_dir_all(&vault);
            println!(" → PASS");
            true
        }
        Err(e) => {
            println!("\n → FAIL ({e}); fixture kept at {}", vault.display());
            false
        }
    }
}
// scenario_copy_diagram END ***************************************************

// ─────────────────────────────────────────────────────────────────────────────
// Entry point
// ─────────────────────────────────────────────────────────────────────────────

fn main() {
    println!("══════════════════════════════════════════════════════");
    println!("  Lattice Desktop E2E Harness");
    println!("══════════════════════════════════════════════════════");

    let root = repo_root();
    let bin  = lattice_bin(&root);

    println!("[INFO] Repo root : {}", root.display());
    println!("[INFO] Binary    : {}", bin.display());

    if !bin.exists() {
        eprintln!("[ERROR] Binary not found at either:");
        eprintln!("  {}", bin.display());
        let name = if cfg!(target_os = "windows") { "lattice.exe" } else { "lattice" };
        eprintln!("  {}", root.join("src-tauri").join("target").join("llvm-cov").join("debug").join(name).display());
        eprintln!("Run: ./scripts/build-test.sh  (or build-test.ps1 on Windows)");
        std::process::exit(1);
    }

    // Prime the WebView runtime so the first timed scenario isn't penalised by
    // a cold WebView2 first-launch on fresh CI runners (see warm_up docs).
    warm_up(&bin, &root);

    let results = [
        ("cli_no_args",     scenario_cli_no_args(&bin, &root)),
        ("cli_single_path", scenario_cli_single_path(&bin, &root)),
        ("cli_multi_path",  scenario_cli_multi_path(&bin, &root)),
        ("conflict_detection", scenario_conflict(&bin, &root)),
        (DAILY_NOTE_VARIANTS[0].name, scenario_daily_note(&bin, &root, &DAILY_NOTE_VARIANTS[0])),
        (DAILY_NOTE_VARIANTS[1].name, scenario_daily_note(&bin, &root, &DAILY_NOTE_VARIANTS[1])),
        ("last_vault", scenario_last_vault(&bin, &root)),
        ("start_view", scenario_start_view(&bin, &root)),
        ("copy_diagram", scenario_copy_diagram(&bin, &root)),
    ];

    println!("\n══════════════════════════════════════════════════════");
    println!("  Results");
    println!("══════════════════════════════════════════════════════");
    let mut all_pass = true;
    for (name, ok) in &results {
        println!("  {:<22} {}", name, if *ok { "PASS" } else { "FAIL" });
        if !ok { all_pass = false; }
    }
    println!("══════════════════════════════════════════════════════");

    if all_pass {
        println!("[TEST RESULT] PASSED");
        std::process::exit(0);
    } else {
        println!("[TEST RESULT] FAILED");
        std::process::exit(1);
    }
}

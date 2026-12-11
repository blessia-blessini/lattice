# Trace Coverage — scripts/foss/ (foss.mjs and its modules)

Satellite file: records which implementation anchors cover which requirements and architecture sections.
Format: `IMPL-ID` **covers** `REQ-ID` / `ARCH-ID`

---

- IMPL-LTTCE-FOS-00004 **covers** REQ-LTTCE-FOS-00004  (`foss.mjs check [--block] [--legattice D]`:
  `commandCheck` runs Legattice's `gate --product` by path (`runLegattice`, spawned, with a time limit; exit 2
  when the clone is missing or the run did not finish). The gate is Legattice's and tested there (LGT-REQ-19,
  BL-12 step 2): it reads `foss/notices.json` — written by Legattice from every target of
  `foss/notices-config.json`, the npm production closure, `foss/extra-components.json` and the AppImage's
  Debian packages (`systemPackages`), against `foss/policy.json` — and fails on a component or package outside
  the policy, a notice addition that cannot be applied (with `--block` also an unused one), or a package list
  newer than the notices; its job-summary section names the commands of `regenerate` in
  `foss/notices-config.json`)
- IMPL-LTTCE-FOS-00004 **covers** ARCH-LTTCE-FOS-00004
- IMPL-LTTCE-FOS-00002 **covers** REQ-LTTCE-FOS-00002  (`foss.mjs notices [--check] [--legattice D]`:
  `commandNotices`: `runLegattice` runs
  Legattice's `notices --product` by path (spawned, with a time limit; exit 2 when the clone is missing or
  the run did not finish), which writes `THIRD-PARTY-NOTICES.md`, `foss/notices.json` and the export notices from
  `foss/notices-config.json` — text selection, "Licences by type", the source link of a copyleft component
  (`sourceArchive` in `foss/extra-components.json` for libfuse) are Legattice's and tested there; `foss.mjs sbom --out-dir D [--targets T] [--legattice D]`:
  `commandSbom` runs Legattice's `sbom --product --out-dir [--targets]` the same way, one CycloneDX file per
  target from `foss/notices.json` with the ledger's concluded licences (Legattice's, tested there); `foss.mjs release-files
  --out-dir D [--targets T] [--include F,…] [--legattice D]`: `commandReleaseFiles` runs Legattice's `release-files` the same way,
  `lattice_<version>_sbom.zip` (those SBOMs plus the included AppImage SBOMs) and a copy of the notices; on GitHub Actions Legattice's job summary explains a stale
  `notices --check`, with the regenerate commands (`regenerate` of `foss/notices-config.json`). `.github/workflows/foss-compliance.yml`
  checks Legattice out (step 101) and runs the notices check before the gate (138), then gate, unit tests and
  audit, on every pull request into dev, Dependabot's included, and
  on every push to dev; `buildAndTest.yml` job `release-gate` runs `release-files` on every build (963–966,
  Legattice at `v1`), step 903.1 attaches its two files to the release, step 905
  lists the archive as one row and never sends it to the virus scan)
- IMPL-LTTCE-FOS-00002 **covers** ARCH-LTTCE-FOS-00002
- IMPL-LTTCE-FOS-00001 **covers** REQ-LTTCE-FOS-00001  (`assert-bundled.sh`, the STST of step 390)
- IMPL-LTTCE-FOS-00001 **covers** ARCH-LTTCE-FOS-00001
- IMPL-LTTCE-FOS-00005 **covers** REQ-LTTCE-FOS-00005  (settings `embedded` of `foss/notices-config.json`:
  the packages the export copies by lock-file key, the KaTeX font topic, the text's first and last lines and the
  forbidden `*/` and `</style`; Legattice's `notices` (LGT-REQ-20, BL-12 step 3) matches them by name and locked
  version and writes `src/lib/export-notices.generated.txt` from the texts of `foss/notices.json`, run and
  drift-checked by `foss.mjs notices [--check]`; matching and rendering are tested in Legattice. The export side
  is in `src/lib/export-document.trace-cov.md`)
- IMPL-LTTCE-FOS-00005 **covers** ARCH-LTTCE-FOS-00005
- IMPL-LTTCE-FOS-00006 **covers** REQ-LTTCE-FOS-00006  (`appimage.mjs`: `loadAppImageList` /
  `validateAppImageList` of `foss/appimage-packages.json`; Legattice judges the list as `shared-library` and
  writes its section, with the written offer of `foss/notices-config.json` (settings `systemPackages`);
  `inventoryAppImage` over every file of an unpacked AppImage, with Legattice's result per package:
  `classifyShippedFile` (`loadAppImageFiles` globs, `bundlerParts` of `foss/extra-components.json`),
  `checkRuntime` with `readRuntimeCommit`, `dpkgOwners` → `resolveOwners` / `parseDpkgSearch` (architecture) /
  `followFileLinks`, `referencedLicenceTexts`, `dpkgVersions` via `runDpkgTool`; Legattice's gate (`foss.mjs check`) fails on a
  package outside the policy, `appimage` runs the build-machine check and writes the AppImage
  SBOM (the licence expression is the reviewed one of the list); `cyclonedx.mjs` `pkg:deb` purls. `scripts/appimage-exclude.sh`
  keeps the TIFF loader and the typelibs out; `scripts/appimage-stage-licences.sh` stages the copyright files of
  the owners of the loader, GIO-module and schema folders, and `/usr/share/common-licenses`)
- IMPL-LTTCE-FOS-00006 **covers** ARCH-LTTCE-FOS-00006
- IMPL-LTTCE-FOS-00007 **covers** REQ-LTTCE-FOS-00007  (`audit.mjs`: `AUDIT_TOOLS`, `runAuditTool` (a report
  printed with exit 1 kept; else the tool's error line), `writeAuditReports` into a temporary folder;
  `foss.mjs audit [--block] [--legattice D]` → `commandAudit` → `runLegattice` with Legattice's `audit
  --product --npm-report --cargo-report [--block]`, which parses both reports, validates
  `foss/advisory-exceptions.json` (settings `advisoryExceptions`) and sorts the findings against
  `foss/notices.json` (Legattice's, tested there); `.github/workflows/foss-compliance.yml` step 145 installs the
  pinned cargo-audit and passes `--block` on `v*` tags)
- IMPL-LTTCE-FOS-00007 **covers** ARCH-LTTCE-FOS-00007
- IMPL-LTTCE-FOS-00008 **covers** REQ-LTTCE-FOS-00008  (Legattice's `notices` applies `foss/notice-additions.json`
  — validation, component by ecosystem:name@version, SHA-1 per file, policy per added licence, quoting, the
  texts — and writes the outcome into `foss/notices.json`: additions per component, `problems`,
  `unusedAdditions`; tested there, as are the export topics (settings `embedded`, `topics`) and Legattice's
  gate, which `foss.mjs check` runs: it fails on problems and warns on unused additions, fails on them with
  `--block` (step 140 on `v*` tags), and its `compare-additions`, which `foss.mjs compare-additions` runs)
- IMPL-LTTCE-FOS-00008 **covers** ARCH-LTTCE-FOS-00008
- IMPL-LTTCE-FOS-00009 **covers** REQ-LTTCE-FOS-00009  (`release-plan.mjs`: `releaseKind`, `deepScanSetting`,
  `licenceCheckPlan`, `gateReasons`, `gateCheatSheet`; `foss.mjs` `commandCompareAdditions` runs Legattice's
  `compare-additions --product --scanned` by path (the comparison by content is Legattice's, tested there); `commandReleasePlan` (env
  `LEGATTICE_URL`, `USE_LEGATTICE`, `FORCE_DEEP_SCAN`; job outputs `kind`, `use_legattice`, `deep`; the bold
  tag note, the ignored-ForceDeepScan warning; exit 2 on a wrong `LEGATTICE_URL` or an empty one while Legattice is
  used), `commandReleaseGate` (exit 1 only for a blocked release) and `commandCompareAdditions` (job output
  `changed`); `buildAndTest.yml`: tag-only push trigger, inputs `use_legattice` / `force_deep_scan`, setup job,
  `foss-compliance` / `foss-scan` (12 shards, `block_at` low on a release and a candidate, `fresh`) / `foss-compliance-release`
  beside `build-and-test` (committed notices), job `release-gate` (steps 960-962), `publish-release-site` after
  it, steps 903.2a/b, job `notices-to-dev` (every kind; into dev for a tag, the built branch otherwise; branch
  `foss-notices-<commit>`; steps 950-954); `foss-compliance.yml` input `fresh_additions`, output `changed` (by
  content: `compare-additions`), steps 101 (Legattice checked out), 135a-d (135b: the committed notices up to date), 138a-b (regenerated before the gate, uploaded with `foss/notices.json`); Legattice `scan.yml` as a reusable workflow, input `fresh`;
  private ledger: `foss-scan` passes `repository_config`, `ledger` and the secrets `ledger_repository` /
  `ledger_key`, `SCAN_FIX` names the ledger repository and the one-step `drafts` command, `foss/notice-additions.json` without
  `rationale` / `decidedBy` — the stripping itself is Legattice's, tested there)
- IMPL-LTTCE-FOS-00009 **covers** ARCH-LTTCE-FOS-00009

## Tests

- Moved to Legattice with their code, and run there: the inventory (`cargo metadata` linkage, npm
  production closure), licence-text recognition and selection, notices rendering and the type summary, the
  notice-additions validation and quoting; since BL-12 step 1 also the SPDX expressions, the policy
  (validation, exceptions and expiry, clarifications, unused entries) and the AppImage packages' section
  (`spdx-expr.test.mjs` and `policy.test.mjs` were deleted with their code); since BL-12 step 2 the licence gate,
  since step 3 the export notices (`export-notices.mjs` deleted, its tests ported to Legattice's
  `embedded.test.mjs`; the committed export notices came out identical). Lattice's notices on the real tree were byte-identical before and
  after the move apart from the generated-by line and the new source links of copyleft components.
- ITST `foss.test.mjs` — the CLI over a synthetic repository in a temp dir: a hand-written `foss/notices.json`
  and an injected runner in place of Legattice. Targets from `foss/notices-config.json` and malformed ones
  refused; a missing or other-format `foss/notices.json` refused naming `npm run foss:notices`; `collect` maps
  the components (expression = declared licence); `check` runs Legattice's `gate` by path with `--product`, a
  time limit and `--block` passed on, its failure passed on (negative test); `notices` calls Legattice's
  `notices` the same way, `--check` passed on; Legattice missing (with the clone command) or not finishing
  exits 2; `sbom` calls Legattice's `sbom` the same way, `--targets` passed on as given, its failure passed on; `release-files` the same way, `--targets` and the `--include` list passed on, `--out-dir` required; a job summary is written only on Actions
  and a failure to write it only warns. Every test starts with `GITHUB_STEP_SUMMARY` cleared, so the fixtures' failing
  gate and stale notices never reach the real summary of the CI job they run in (step 144). Plus CycloneDX
  purls and serial number of `cyclonedx.mjs` (now only the AppImage SBOM's), and `escapeInline` (`markdown.mjs`).
- UTST `policy.test.mjs` — an admitted licence without a type fails validation.
- UTST `export-material.test.mjs` (REQ-LTTCE-FOS-00005) — validation, matching and rendering of the export
  notices are Legattice's tests (`embedded.test.mjs`). Here the cross-check parser (`packagesCopiedBy`): asset imports in
  both quote styles and template literals — any Vite query, every `new URL()` target, and package files
  with a non-code extension even without a query (`.woff2`, `.css`, `.json`) — in static `from`,
  side-effect `import '…'`, `import()` and `new URL()`, scoped packages, `/node_modules/` globs; Lattice's
  own files, bare packages and code files inside packages ignored. On the real tree: the packages of
  `embedded` in `foss/notices-config.json` equal the packages the parser finds in `export-document.ts`; that
  the committed `src/lib/export-notices.generated.txt` is what they render is `notices --check` (CI step 138).
- UTST `policy.test.mjs` (REQ-LTTCE-FOS-00006) — `sharedLibrary`: the LGPL passes with its obligation for a
  shared library and stays *review* for cargo / npm / build-time components; a whole `WITH` leaf is admitted
  for a shared library only; plain GPL stays denied; types by base id; version `*` for debian only. On the
  real policy: none of the LGPL family or MPL-1.1 passes for a crate or npm package.
- UTST/ITST `appimage.test.mjs` (REQ-LTTCE-FOS-00006) — list validation (7 malformed shapes, duplicates,
  platform default); the real list fits the policy and omits the TIFF path; notices section (written offer,
  rows, platforms); `parseDpkgSearch` (every path, architecture filter); `resolveOwners` credits the real file's
  owner over the -dev symlink's, finds usr/lib files by name in library directories only and other files at
  their exact path;
  `followFileLinks` (POSIX only: chains, directory links untouched, dangling); `inventoryAppImage` on a
  synthetic unpacked AppImage: pass with warning, platform-only warning, unreviewed package (the libjbig
  case), changed copyright file, wrong platform, denied licence, unowned file, owner without copyright folder
  (the typelib case), common-licenses text referenced but not carried, carried package unknown to dpkg-query,
  another runtime commit, the owner lookup asked for the AppImage's architecture, unknown target;
  `listShippedFiles`; `classifyShippedFile` (all five kinds); `globToRegExp` and `validateAppImageFiles`; the real
  globs take Lattice's files and the build's caches but leave typelibs, schemas, WebKit helpers to packages;
  `bundlerParts` (one runtime commit, malformed entries, the real file); `readRuntimeCommit` on a synthetic
  ELF64 (commit inside the runtime found, a decoy in the squashfs ignored, non-ELF refused); `checkRuntime`
  (short and full hash, another commit, none, absent bundler part);
  `referencedLicenceTexts` (sentence-ending dot, duplicates, none); `runDpkgTool` (stdout kept on exit 1, thrown on
  a missing tool or another status); the notices section keeps placeholders in code spans; the real list names the
  module-only packages; `commandAppImage` writes the SBOM with `pkg:deb` purls, warns about an absent bundler
  part, exits 1 on problems and on another runtime commit.
- UTST `policy.test.mjs` (REQ-LTTCE-FOS-00006) — `separateProgram`: its licences pass with its own note for a
  separate program only, each linkage keeps to its own section, the section is validated; on the real policy
  libfuse (LGPL-2.1-only) passes as a separate program and not as a crate.
- STST CI step 391 on both Linux legs: `foss.mjs appimage --appimage` on the AppImage just built, with the
  runner's dpkg — also the end-to-end check of steps 340 (no TIFF loader, no typelib) and 341 (staged files);
  step 392 uploads its SBOM, release-gate 964/965 and 903.1 publish it inside the release's SBOM archive.
- ITST on the real tree: CI job `foss-compliance` runs `notices --check` with Legattice over all 8 targets,
  then `check` — in every build, and on every pull request into dev; the full local `build-test` runs `check`.
- STST `assert-bundled.sh`, CI step 390 — locally verified only for MSIX (an old package fails, a package
  with the files passes next to a decoy LICENSE, no package fails); NSIS, deb, AppImage and dmg run on CI.
- UTST `audit.test.mjs` (REQ-LTTCE-FOS-00007) — the two command lines (npm through the shell as one constant
  line, cargo on `src-tauri/Cargo.lock`); a report printed with exit 1 kept; the error line of stderr (else its
  last line) when a tool cannot run, and "no output"; `writeAuditReports` writes each report and leaves a tool
  that could not report out, with its error. Parsing, exceptions, statuses and the summary moved to Legattice
  with their tests (its `test/notices/audit.test.mjs`, the review-cycle-1 cases F1, F2, F3, F5 included).
- ITST `foss.test.mjs` (REQ-LTTCE-FOS-00007) — `commandAudit` with injected tools and an injected runner in
  place of Legattice: calls Legattice's `audit` by path with `--product`, the npm report, `--block` passed on
  and a time limit; no report for a tool that could not run, its error warned; the temporary folder removed;
  Legattice's failure passed on (1); Legattice missing exits 2.
- ITST on the real tree: CI step 145 runs `foss.mjs audit` over the real lock files and advisory databases on
  every pull request into dev and in every build; on a `v*` tag with `--block` it is the release gate (STST of
  REQ-LTTCE-FOS-00007). Locally verified 2026-10-25 with cargo-audit 0.22.2: 0 blocking, 2 development
  (vitest), 6 informational.
- UTST/ITST (REQ-LTTCE-FOS-00008): the export topics and the gate's handling of additions (problems fail under
  their own heading, unused ones warn and fail with `--block`) are Legattice's tests (`embedded.test.mjs`,
  `gate.test.mjs`) since BL-12 steps 2 and 3.
- ITST on the real tree: `foss/notice-additions.json` from Legattice run 40730716667 (Lattice v0.3.50, 28
  additions for 20 packages) passes `check` on v0.3.51 and is rendered by `notices` (since v0.3.63 by
  Legattice); `notices --check` in CI keeps the committed files in step with it.
- Review cycle 2 nits (both tests failed against d22d710): `check --block` failing only on unused notice
  additions reports them under their own heading ("Notice additions cannot be applied", what to do: a new
  scan), not as components violating the policy, and the gate's job summary uses the injected `env`;
  the export notices list a text's licence ids sorted.
- UTST `release-plan.test.mjs` (REQ-LTTCE-FOS-00009) — `releaseKind` over 13 refs (exact `vX.Y.Z` = release;
  `a`/`b`/`-rc1` suffixes, a bare hyphen, a short or foreign tag name, trailing blank = candidate; branches, empty =
  build); `deepScanSetting`: unset/empty/blank = off, the URL with a trailing `/`, `.git`, other case or blanks =
  on, three wrong values refused naming the right one; `licenceCheckPlan`: every tag uses Legattice (tag note when
  the box was not ticked), a branch follows the boxes and only `"true"` ticks one, ForceDeepScan without
  Legattice is ignored, the URL needed only when Legattice is used, a wrong one refused always; `gateReasons`:
  nothing on success, each reason with its fix (legs, MSIX, lightweight check, scan, scan notices check, changed
  notices), MSIX ignored on a branch, missing results = not run;
  `release-plan` over 10 combinations of ref / `LEGATTICE_URL` / USE_LEGATTICE / ForceDeepScan (outputs
  `kind`, `use_legattice`, `deep`, the check in the summary, the bold note), the ignored ForceDeepScan warning,
  exit 2 with no outputs on an empty URL while Legattice is used (tag, candidate, branch with the box) and on a
  wrong one; `release-gate`: a release passes, is blocked (exit 1, errors, "Publication blocked"), a candidate or
  build only reports (exit 0, warnings), an unknown KIND is refused; `compare-additions` calls Legattice's command by path with
  `--product`, `--scanned` and a time limit, and exits 2 without the clone (the cases of run 43324816118 —
  only the ledger commit differs — and of key and list order are Legattice's tests now); argument
  parsing (the removed `--since` is refused); `gateCheatSheet`: the scan steps with the run's values in order
  (drafts, git add/commit/push, rerun), the notices pull request by commit, a failed job's log then the rerun,
  empty without reasons or with a missing or unsafe value, no guessed pull request without the commit;
  `release-gate` ends its summary with it on GitHub Actions and has none outside it (fails without it).
- ITST on the real tree: `release-plan` for `refs/tags/v0.3.52` = release, `v0.3.52a` = candidate, with and
  without `LEGATTICE_URL`;
  `compare-additions` against the committed file = unchanged (27 additions), against a copy with one less = `gone: …`, `changed=true`. The workflow graph (build and scan side by side,
  the gate, a stop and a re-run, the pull request into dev) is proven by a manual build with USE_LEGATTICE, a
  candidate tag and the first release after it (STST); not yet run.

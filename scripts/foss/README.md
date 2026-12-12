# FOSS compliance tooling — what it does, in plain words

Lattice is built from several hundred open-source packages written by other people (Rust crates
and npm packages). Their licences let us ship them, on conditions. Lattice's builds check those
conditions automatically, so nobody has to remember them.

The checks answer four questions:

1. **May we use this licence?** Every package Lattice ships must have a licence that fits *both*
   of Lattice's own licences (the AGPL and the commercial one). → the **licence check**
2. **Do we give credit?** Most licences ask that every copy of Lattice carries the package's
   copyright line and licence text. Those live in `THIRD-PARTY-NOTICES.md`, generated from the
   lock files. → the **notices check** (is the generated file still current?)
3. **Does a package we ship have a known security hole?** → the **vulnerability audit**
4. **Do the installers really contain the notices?** → checked on the finished installers

The rules themselves (which licences are allowed, accepted exceptions) are data, not code. They
live in the folder `foss/` at the repository root. The code that applies them is Legattice's (next
paragraph); this folder holds only the tests of Lattice's FOSS data and the installer check.

Reading the lock files, choosing each package's licence text and writing `THIRD-PARTY-NOTICES.md` is
done by **Legattice**, the stand-alone licence tool (github.com/blessia-blessini/legattice), which other
products use the same way. So are the licence check, the SBOMs, the vulnerability audit and the check of
the Linux AppImage. Lattice does not install it and keeps no code around it: the `npm run foss:…` scripts
and the CI steps call Legattice's command line directly, from a clone beside the Lattice clone
(`../legattice`) or, on CI, a checkout of it. Next to the notices it writes `foss/notices.json` — the
same content as data — and its other commands read that file. What stays here is Lattice's own: its
FOSS data tests and the check that the installers carry the notices. The release plan and release gate, which
decide whether a build may be published, are Lattice's release policy and live in `scripts/release/`.


## The commands

Run them from the repository root.

| Command | What it does |
| :--- | :--- |
| `npm run foss:check` | Licence check over the committed `foss/notices.json`, by Legattice's `gate` command. Fails if a shipped package has no licence, a forbidden one, or one the policy does not know yet, or if the notices are older than `foss/appimage-packages.json`. Needs the Legattice clone too. |
| `npm run foss:notices` | **Writes**, with Legattice, `THIRD-PARTY-NOTICES.md` and `foss/notices.json`, and with them the AppImage section and the short notices that go into exported HTML files. Run it after every dependency change and commit the result. |
| `npm run foss:notices -- --check` | Only *compares*: fails if the committed notices no longer match the lock files. |
| `npm run foss:audit` | Vulnerability audit: Legattice's `audit` command runs `npm audit` and `cargo audit` and sorts what they find. Only reports, never fails. Needs the network, the `cargo-audit` program and the Legattice clone. |

All three need the Legattice clone beside Lattice (once, in the Lattice clone:
`git clone https://github.com/blessia-blessini/legattice ../legattice`). `foss:notices` also needs the sources
of all packages on disk: `npm ci --ignore-scripts` and `cargo fetch --locked --manifest-path src-tauri/Cargo.toml`.
The AppImage check (Legattice's `appimage` command) only runs on CI, on the Linux machine that built the AppImage.


## When does it run, and what does a failure stop?

| Where | Licence check + notices check | Vulnerability audit |
| :--- | :--- | :--- |
| On your machine, full `build-test` | the licence check runs when Legattice is cloned beside Lattice (`../legattice`), skipped with a note without it (a failure fails the build-test); the notices check does not run — it also needs cargo and the npm packages | does not run |
| Pull request into `dev` | runs; a failure turns the check red | reports only |
| Push to `dev` | runs **right after** the push; a failure turns the commit's check red. It cannot undo the push — fix it in the next commit | reports only |
| A build by hand on a branch ("Run workflow") | runs | reports only |
| A release (`vX.Y.Z` tag) | runs; a failure **blocks publishing** (the build itself completes) | **blocks publishing** if a shipped package has a known vulnerability (unless excepted, see below) |

**Builds, the Legattice scan and publishing** (REQ-LTTCE-FOS-00009). A build starts only from a pushed tag
or by hand ("Run workflow"); pushing a branch starts nothing. A tag of exactly the form `vX.Y.Z` is a
**release** and may publish; **every other tag** (`v0.3.52a`, `v0.3.52-rc1`, …) is a dress rehearsal: it builds
and checks everything a release does, and publishes nothing. A build by hand on a branch never publishes.

Which licence check runs:

| Build | Check |
| :--- | :--- |
| Every tag | the **Legattice scan** of all package sources, always |
| By hand, box **USE_LEGATTICE** ticked | the Legattice scan |
| By hand, box not ticked (the default) | the lightweight check of this folder only |

The repository variable **`LEGATTICE_URL`** = `https://github.com/blessia-blessini/legattice` says where
Legattice is (GitHub: the repository → Settings → Secrets and variables → Actions → tab *Variables*). If the
scan is to run and the variable is empty, or names anything else, the build stops at once and says so.

The scan takes up the results of the previous scan and scans only what changed (new or updated packages,
Lattice's own code). Tick **ForceDeepScan** (by hand only) to have it ignore them and scan everything again.

The scan runs **beside** the build: the installers always carry the **committed** notices. After the builds,
the job **release-gate** says in its summary what is wrong, if anything, and what to correct. On a release it
**blocks publishing** — the build still completes and keeps its installers — when:

- a build leg, the MSIX bundle or a licence check failed;
- the scan found topics nobody has decided (low, medium or high). The run's summary lists them, and the scan's
  results artifact holds a draft for each. Decide them in the ledger — the `ledger/` folder of the private
  ledger repository; Legattice's one-step `drafts` command copies the drafts in with their earlier rationale — commit and
  push there; then, on the stopped run here, **Re-run failed jobs**. The end of the release gate's summary,
  "What to do now — cheat sheet", gives each of these commands with the run's values filled in. The scan reads your decisions, the build
  legs are not rebuilt, and the release publishes. The scan's outputs never carry why a topic was decided or
  who decided;
- the notices made from the scan differ **in content** from the committed ones (which ledger commit made
  them does not count). Then the build opens a pull request ("Bring the notices of the … scan to …") with the
  scan's files: merge it, and tag again.

On a candidate tag the scan stops on an undecided topic exactly as on a release, so a candidate shows what the
release would hit (it is still never published); different notices are only reported. On a build by hand on a
branch everything is only reported. The release gate's summary says step by step how to decide the topics. The
notices pull request is opened
for every build whose scan succeeded and whose notices differ: into `dev` for a tag, into the branch that was
built otherwise. A scan that failed opens no pull request; the summary says what to correct.

"Reports only" means: you see the findings in the job summary and as yellow warnings, but the
check stays green.

On GitHub all of this is the job **FOSS Compliance** (`.github/workflows/foss-compliance.yml`).


## Reading the job summary on GitHub

A run's summary page shows, in this order:

- **Licence gate failed** — only if the licence check failed: which package, which licence.
- **Third-party notices are out of date** — only if the notices check failed, with the exact
  commands that fix it.
- **Vitest Test Report** — the tests of *these scripts* (see below). They say whether the tool
  itself works, not whether Lattice's packages are fine.
- **Vulnerability audit** — always, as a table. Status:
  - `blocking` — a package we ship has a known vulnerability. Blocks a release.
  - `excepted` — the same, but someone recorded why it is acceptable, until a date.
  - `development` — only in development tools (tests, build helpers that never ship). Never blocks.
  - `informational` — a warning that is not a vulnerability (a package no longer maintained, a
    withdrawn version). Never blocks.

If the first two headings are absent, the licence and notices checks passed.


## The tests in this folder

The `*.test.mjs` files here check Lattice's own FOSS data: the AppImage package list and the
packages an HTML export embeds. The tests of the licence tool itself — with a made-up repository
holding a crate called `democrate` and an npm package called `leftpad` — moved to Legattice with
the tool. If you ever see `democrate` or `leftpad` in a Lattice report, it is Legattice's test data
leaking out, not a problem with Lattice's packages. (That once happened: tests wrote into GitHub's
real job summary. The tests in `scripts/release/` now pass their own environment to every function
that writes a summary, never the runner's.)

The checks on Lattice's *real* packages are separate steps of the same job (138, 140, 145). They
read the real lock files and are not affected by anything the tests do.


## What to do when…

**…the notices are out of date.** Someone changed a dependency (often Dependabot). In PowerShell 7 (any
terminal works), in the Lattice clone, on that branch:

```sh
git clone https://github.com/blessia-blessini/legattice ../legattice   # once
npm ci --ignore-scripts
cargo fetch --locked --manifest-path src-tauri/Cargo.toml
npm run foss:notices
```

and commit `THIRD-PARTY-NOTICES.md`, `foss/notices.json` and
`src/lib/export-notices.generated.txt` together with the lock file change.

**…the licence check fails.** Look at the package and its licence. Then either drop the package,
or record the outcome in `foss/policy.json`: a *clarification* (the package's metadata is wrong;
name the file that proves the real licence) or an *exception* (with a reason and an expiry date).
A forbidden licence (GPL, AGPL from a third party) cannot be excepted.

**…a release is blocked by the vulnerability audit.** Update the package to a fixed version if
there is one. If Lattice is not affected (for example the vulnerable function is never used), add
an entry to `foss/advisory-exceptions.json`: the package, the advisory id (an npm package needs its
`GHSA-…` id), *why* it is acceptable, and an expiry date. After that date the release blocks again,
so somebody has to look at it once more.

**…an "unused exception" warning appears.** The package was fixed or removed; delete the entry.

**…an "unused notice addition" warning appears.** A package was updated, so the decision about what
is inside its old version no longer applies, and its notices are missing until it is renewed. A release
(`v*` tag) fails on it. Run the Legattice scan on this tree, decide what it
reopens, and copy its `topics/notice-additions.json` (results artifact) over
`foss/notice-additions.json`; then `npm run foss:notices` and commit both.

**…"differs from the file the decision was made on".** The installed file is not the one the
decision was made about. Do not edit the SHA-1 by hand: run the Legattice scan again and copy its
`notice-additions.json`.


## Where things are

| Path | What |
| :--- | :--- |
| `foss/policy.json` | Which licences are allowed, denied, or need review; clarifications and exceptions |
| `foss/advisory-exceptions.json` | Accepted vulnerability advisories, each with a reason and an expiry date (named in `foss/notices-config.json` as `advisoryExceptions`) |
| `foss/extra-components.json` | Shipped parts no lock file lists (e.g. the Rust standard library) |
| `foss/appimage-packages.json` | The reviewed Ubuntu libraries inside the Linux AppImage, and which of its files are Lattice's own (`own`) or written by the build (`generated`) |
| `foss/notices-config.json` → `embedded` | Which packages an HTML export copies into the user's file; Legattice writes their notices into `src/lib/export-notices.generated.txt` |
| `foss/notice-additions.json` | Licences found *inside* packages by the Legattice scan and decided in its ledger; generated there, copied here (see below) |
| `foss/notices-config.json` | Legattice's settings for Lattice's notices: product, introduction, targets, inputs |
| `foss/notices.json` | Generated with the notices by Legattice: every shipped package, its evaluated licence and texts, as data |
| `scripts/foss/foss-data.test.mjs`, `export-material.test.mjs` | Checks of Lattice's own FOSS data: the AppImage package list, the export's packages against `embedded` |
| `scripts/release/release.mjs`, `release-plan.mjs` | Not FOSS: the release plan and the release gate — which kind of build, and whether it may be published (trace: `scripts/release/release.trace-cov.md`) |
| `scripts/release/markdown.mjs` | Markdown for those job summaries; `escapeInline` is a copy of Legattice's, kept identical by a test |
| `scripts/foss/assert-bundled.sh` | Unpacks each finished installer and checks the notices are inside |
| `scripts/foss/foss.trace-cov.md` | Which requirement each part covers, and which test proves it |

The full design — why it works this way and what was considered instead — is in
`docs/30-architecture.md`, section *Feature: Third-Party Licence Compliance*. The binding
requirements are REQ-LTTCE-FOS-00001 to 00009 in `docs/10-System-Requirements.md`.

These scripts use only what Node itself provides — no npm packages of their own — because a tool
that checks the dependencies should not add any. Legattice follows the same rule.

# Trace Coverage — scripts/foss/ (foss.mjs and its modules)

Satellite file: records which implementation anchors cover which requirements and architecture sections.
Format: `IMPL-ID` **covers** `REQ-ID` / `ARCH-ID`

Since BL-12 was completed on 2026-12-11, everything about licences, notices, SBOMs, the vulnerability audit and
the AppImage check is Legattice's code and tested there. Lattice calls its command line directly, by path —
`npm run foss:notices | foss:check | foss:audit` (`node ../legattice/src/scan/cli.mjs …`) locally, and on CI
the steps below with a checkout of Legattice at `v1` — and keeps no wrapper around it. What remains here is
Lattice's data (`foss/`), its release plan and gate (`foss.mjs`, `release-plan.mjs`) and the installer check.

---

- IMPL-LTTCE-FOS-00004 **covers** REQ-LTTCE-FOS-00004  (Legattice's `gate --product . [--block]`, LGT-REQ-19,
  tested there: it reads `foss/notices.json` — written by Legattice from every target of
  `foss/notices-config.json`, the npm production closure, `foss/extra-components.json` and the AppImage's
  Debian packages (`systemPackages`), against `foss/policy.json` — and fails on a component or package outside
  the policy, a notice addition that cannot be applied (with `--block` also an unused one), or a package list
  newer than the notices; its job-summary section names the commands of `regenerate` in
  `foss/notices-config.json`. Called by `foss-compliance.yml` step 140 (`--block` on `v*` tags), by
  `npm run foss:check`, and by the full local `build-test` (step 2c, skipped without `../legattice`))
- IMPL-LTTCE-FOS-00004 **covers** ARCH-LTTCE-FOS-00004
- IMPL-LTTCE-FOS-00002 **covers** REQ-LTTCE-FOS-00002  (Legattice's `notices --product . [--check]` writes
  `THIRD-PARTY-NOTICES.md`, `foss/notices.json` and the export notices from `foss/notices-config.json` — text
  selection, "Licences by type", the source link of a copyleft component (`sourceArchive` in
  `foss/extra-components.json` for libfuse) are Legattice's and tested there; on GitHub Actions its job summary
  explains a stale `notices --check`, with the regenerate commands. Legattice's `release-files --product .
  --out-dir D --targets T --include F,…` writes `lattice_<version>_sbom.zip` (one SBOM per target from
  `foss/notices.json` with the ledger's concluded licences, plus the AppImage SBOMs) and a copy of the notices.
  `.github/workflows/foss-compliance.yml` checks Legattice out (step 101) and runs the notices check before the
  gate (138), then gate, unit tests and audit, on every pull request into dev, Dependabot's included, and on every
  push to dev; `buildAndTest.yml` job `release-gate` runs `release-files` on every build (963–966, Legattice at
  `v1`), step 903.1 attaches its two files to the release, step 905 lists the archive as one row and never sends
  it to the virus scan)
- IMPL-LTTCE-FOS-00002 **covers** ARCH-LTTCE-FOS-00002
- IMPL-LTTCE-FOS-00001 **covers** REQ-LTTCE-FOS-00001  (`assert-bundled.sh`, the STST of step 390)
- IMPL-LTTCE-FOS-00001 **covers** ARCH-LTTCE-FOS-00001
- IMPL-LTTCE-FOS-00005 **covers** REQ-LTTCE-FOS-00005  (settings `embedded` of `foss/notices-config.json`:
  the packages the export copies by lock-file key, the KaTeX font topic, the text's first and last lines and the
  forbidden `*/` and `</style`; Legattice's `notices` (LGT-REQ-20, BL-12 step 3) matches them by name and locked
  version and writes `src/lib/export-notices.generated.txt` from the texts of `foss/notices.json`, run and
  drift-checked with the notices (`npm run foss:notices`, CI step 138); matching and rendering are tested in
  Legattice. The export side is in `src/lib/export-document.trace-cov.md`)
- IMPL-LTTCE-FOS-00005 **covers** ARCH-LTTCE-FOS-00005
- IMPL-LTTCE-FOS-00006 **covers** REQ-LTTCE-FOS-00006  (Lattice's data: `foss/appimage-packages.json` — per
  Ubuntu package its licence and copyright SHA-256, and the globs of Lattice's own files (`own`) and the build's
  (`generated`) — and the bundler parts in `foss/extra-components.json` (`appImage.files`,
  `appImage.runtimeCommit`); the written offer of `foss/notices-config.json` (settings `systemPackages`).
  Legattice judges the list as `shared-library` and writes its section; its `appimage` command (its
  `src/notices/appimage.mjs`, tested there) checks a built AppImage against the data on the Linux build machine
  and writes the AppImage SBOM with `pkg:deb` purls through its own SBOM writer. `buildAndTest.yml` step 391a
  checks Legattice out, step 391 runs it. `scripts/appimage-exclude.sh` keeps the TIFF loader and the typelibs
  out; `scripts/appimage-stage-licences.sh` stages the copyright files of the owners of the loader, GIO-module
  and schema folders, and `/usr/share/common-licenses`)
- IMPL-LTTCE-FOS-00006 **covers** ARCH-LTTCE-FOS-00006
- IMPL-LTTCE-FOS-00007 **covers** REQ-LTTCE-FOS-00007  (Legattice's `audit --product . [--block]` runs
  `npm audit` and `cargo audit` on the lock files of `foss/notices-config.json` (a 10-minute limit per tool),
  validates `foss/advisory-exceptions.json` (settings `advisoryExceptions`) and sorts the findings against
  `foss/notices.json`; tested there. `.github/workflows/foss-compliance.yml` step 145 installs the pinned
  cargo-audit, calls it and passes `--block` on `v*` tags; `npm run foss:audit` locally)
- IMPL-LTTCE-FOS-00007 **covers** ARCH-LTTCE-FOS-00007
- IMPL-LTTCE-FOS-00008 **covers** REQ-LTTCE-FOS-00008  (Legattice's `notices` applies `foss/notice-additions.json`
  — validation, component by ecosystem:name@version, SHA-1 per file, policy per added licence, quoting, the
  texts — and writes the outcome into `foss/notices.json`: additions per component, `problems`,
  `unusedAdditions`; tested there, as are the export topics (settings `embedded`, `topics`), Legattice's gate
  (step 140): it fails on problems and warns on unused additions, fails on them with `--block` on `v*` tags, and
  its `compare-additions` (step 135c))
- IMPL-LTTCE-FOS-00008 **covers** ARCH-LTTCE-FOS-00008
- IMPL-LTTCE-FOS-00009 **covers** REQ-LTTCE-FOS-00009  (`release-plan.mjs`: `releaseKind`, `deepScanSetting`,
  `licenceCheckPlan`, `gateReasons`, `gateCheatSheet`; `foss.mjs` `commandReleasePlan` (env
  `LEGATTICE_URL`, `USE_LEGATTICE`, `FORCE_DEEP_SCAN`; job outputs `kind`, `use_legattice`, `deep`; the bold
  tag note, the ignored-ForceDeepScan warning; exit 2 on a wrong `LEGATTICE_URL` or an empty one while Legattice is
  used) and `commandReleaseGate` (exit 1 only for a blocked release); `buildAndTest.yml`: tag-only push trigger,
  inputs `use_legattice` / `force_deep_scan`, setup job,
  `foss-compliance` / `foss-scan` (11 shards, `block_at` low on a release and a candidate, `fresh`) / `foss-compliance-release`
  beside `build-and-test` (committed notices), job `release-gate` (steps 960-966), `publish-release-site` after
  it, steps 903.2a/b, job `notices-to-dev` (every kind; into dev for a tag, the built branch otherwise; branch
  `foss-notices-<commit>`; steps 950-954); `foss-compliance.yml` input `fresh_additions`, output `changed` (by
  content: Legattice's `compare-additions --product . --scanned`, step 135c), steps 101 (Legattice checked out),
  135a-d (135b: the committed notices up to date), 138a-b (regenerated before the gate, uploaded with
  `foss/notices.json`); Legattice `scan.yml` as a reusable workflow, input `fresh`;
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
  On 2026-12-11 the rest followed: the AppImage check (`appimage.mjs`, `cyclonedx.mjs`, `appimage.test.mjs` →
  Legattice's `appimage.mjs` and `test/notices/appimage.test.mjs`, the SBOM through Legattice's own writer) and
  the running of the audit tools (`audit.mjs`, `audit.test.mjs` → Legattice's `audit-tools.mjs` and
  `test/notices/audit-tools.test.mjs`, the process-tree time-limit test included), and the wrappers of
  `foss.mjs` (`check`, `notices`, `sbom`, `release-files`, `audit`, `compare-additions`, `appimage`) with their
  tests in `foss.test.mjs`.
- UTST `foss.test.mjs` — the job summary is written only on Actions and a failure to write it only warns;
  `escapeInline` (`markdown.mjs`), and that it is the same function as Legattice's in
  `src/notices/render.mjs`, its one definition (DRY across repositories: Lattice may not import Legattice, so
  it keeps a guarded copy). The check runs against `LEGATTICE_DIR` when set — foss-compliance step 144 sets it
  to its Legattice checkout, which must then exist — else against `../legattice`, and is skipped without one
  (the build legs' full suites); `legatticeCopySource` is tested for both cases.
- UTST `foss-data.test.mjs` (REQ-LTTCE-FOS-00006) — Lattice's own FOSS data, JSON and Markdown only: every
  package of `foss/appimage-packages.json` has a passing result in the committed `foss/notices.json`, and only
  those; the list omits the TIFF path (libjbig0, libtiff6, liblerc4, libdeflate0) and names the module-only
  packages; it names Lattice's own files (`own`) and the build's (`generated`); `foss/extra-components.json`
  names AppRun, its hook and exactly one runtime commit; the `systemPackages` settings take the list, carry the
  written offer with the contact and the Ubuntu source archive, keep every placeholder in a code span, and say
  where the copyright files and licence texts are.
- UTST `export-material.test.mjs` (REQ-LTTCE-FOS-00005) — validation, matching and rendering of the export
  notices are Legattice's tests (`embedded.test.mjs`). Here the cross-check parser (`packagesCopiedBy`): asset imports in
  both quote styles and template literals — any Vite query, every `new URL()` target, and package files
  with a non-code extension even without a query (`.woff2`, `.css`, `.json`) — in static `from`,
  side-effect `import '…'`, `import()` and `new URL()`, scoped packages, `/node_modules/` globs; Lattice's
  own files, bare packages and code files inside packages ignored. On the real tree: the packages of
  `embedded` in `foss/notices-config.json` equal the packages the parser finds in `export-document.ts`; that
  the committed `src/lib/export-notices.generated.txt` is what they render is `notices --check` (CI step 138).
- STST CI step 391 on both Linux legs: Legattice's `appimage` on the AppImage just built, with the runner's
  dpkg — also the end-to-end check of steps 340 (no TIFF loader, no typelib) and 341 (staged files); step 392
  uploads its SBOM, release-gate 964/965 and 903.1 publish it inside the release's SBOM archive.
- ITST on the real tree: CI job `foss-compliance` runs `notices --check` with Legattice over all 8 targets,
  then the gate — in every build, and on every pull request into dev; the full local `build-test` runs the
  gate.
- STST `assert-bundled.sh`, CI step 390 — locally verified only for MSIX (an old package fails, a package
  with the files passes next to a decoy LICENSE, no package fails); NSIS, deb, AppImage and dmg run on CI.
- ITST on the real tree: CI step 145 runs Legattice's `audit` over the real lock files and advisory databases on
  every pull request into dev and in every build; on a `v*` tag with `--block` it is the release gate (STST of
  REQ-LTTCE-FOS-00007). Locally verified 2026-10-25 with cargo-audit 0.22.2: 0 blocking, 2 development
  (vitest), 6 informational; on 2026-12-11 with Legattice running the tools (no cargo-audit on that machine:
  cargo reported "not audited", npm 2 development).
- UTST/ITST (REQ-LTTCE-FOS-00008): the export topics and the gate's handling of additions (problems fail under
  their own heading, unused ones warn and fail with `--block`) are Legattice's tests (`embedded.test.mjs`,
  `gate.test.mjs`) since BL-12 steps 2 and 3.
- ITST on the real tree: `foss/notice-additions.json` from Legattice run 40730716667 (Lattice v0.3.50, 28
  additions for 20 packages) passes the gate on v0.3.51 and is rendered by `notices` (since v0.3.63 by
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
  build only reports (exit 0, warnings), an unknown KIND is refused; argument parsing (the removed `--since` and
  the removed wrapper commands are refused); `gateCheatSheet`: the scan steps with the run's values in order
  (drafts, git add/commit/push, rerun), the notices pull request by commit, a failed job's log then the rerun,
  empty without reasons or with a missing or unsafe value, no guessed pull request without the commit;
  `release-gate` ends its summary with it on GitHub Actions and has none outside it (fails without it).
- ITST on the real tree: `release-plan` for `refs/tags/v0.3.52` = release, `v0.3.52a` = candidate, with and
  without `LEGATTICE_URL`;
  `compare-additions` against the committed file = unchanged (27 additions), against a copy with one less = `gone: …`, `changed=true`. The workflow graph (build and scan side by side,
  the gate, a stop and a re-run, the pull request into dev) is proven by a manual build with USE_LEGATTICE, a
  candidate tag and the first release after it (STST); not yet run.

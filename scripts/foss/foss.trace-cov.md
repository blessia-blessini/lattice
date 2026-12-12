# Trace Coverage — scripts/foss/ (Lattice's FOSS data and the installer check)

Satellite file: records which implementation anchors cover which requirements and architecture sections.
Format: `IMPL-ID` **covers** `REQ-ID` / `ARCH-ID`

Since BL-12 was completed on 2026-12-11, everything about licences, notices, SBOMs, the vulnerability audit and
the AppImage check is Legattice's code and tested there. Lattice calls its command line directly, by path —
`npm run foss:notices | foss:check | foss:audit` (`node ../legattice/src/scan/cli.mjs …`) locally, and on CI
the steps below with a checkout of Legattice at `v1` — and keeps no wrapper around it. What remains here is
Lattice's data (`foss/`), its data tests and the installer check. The release plan and gate (REQ-LTTCE-FOS-00009)
moved to `scripts/release/` on 2026-12-12; their trace is `scripts/release/release.trace-cov.md`.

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
  `foss/notices.json`; tested there. `.github/workflows/foss-compliance.yml` step 145 runs it with
  `--install-tools` (Legattice installs its pinned cargo-audit) and passes `--block` on `v*` tags; `npm run foss:audit` locally)
- IMPL-LTTCE-FOS-00007 **covers** ARCH-LTTCE-FOS-00007
- IMPL-LTTCE-FOS-00008 **covers** REQ-LTTCE-FOS-00008  (Legattice's `notices` applies `foss/notice-additions.json`
  — validation, component by ecosystem:name@version, SHA-1 per file, policy per added licence, quoting, the
  texts — and writes the outcome into `foss/notices.json`: additions per component, `problems`,
  `unusedAdditions`; tested there, as are the export topics (settings `embedded`, `topics`), Legattice's gate
  (step 140): it fails on problems and warns on unused additions, fails on them with `--block` on `v*` tags, and
  its `compare-additions` (step 135c))
- IMPL-LTTCE-FOS-00008 **covers** ARCH-LTTCE-FOS-00008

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
  the former `foss.mjs` (`check`, `notices`, `sbom`, `release-files`, `audit`, `compare-additions`, `appimage`) with
  their tests. On 2026-12-12 `foss.mjs` (then only the release plan and gate), `release-plan.mjs`, `markdown.mjs` and
  their tests moved to `scripts/release/` (`foss.mjs` → `release.mjs`, `foss.test.mjs` → `release.test.mjs`).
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

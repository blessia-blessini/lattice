# Trace Coverage — scripts/foss/ (foss.mjs and its modules)

Satellite file: records which implementation anchors cover which requirements and architecture sections.
Format: `IMPL-ID` **covers** `REQ-ID` / `ARCH-ID`

---

- IMPL-LTTCE-FOS-00004 **covers** REQ-LTTCE-FOS-00004  (`foss.mjs check`: `collect` reads the evaluated
  inventory of `foss/notices.json` (`loadNoticesData`, format 1) — written by Legattice from every target of
  `foss/notices-config.json` (`loadTargets`), the npm production closure and `foss/extra-components.json`,
  against `foss/policy.json`, clarifications tied to a sha256, exceptions with expiry, MPL Exhibit B scan; the
  inventory and evaluation code is Legattice's and tested there. `policy.mjs` + `spdx-expr.mjs` here evaluate
  the AppImage's Debian packages and report unused policy entries)
- IMPL-LTTCE-FOS-00004 **covers** ARCH-LTTCE-FOS-00004
- IMPL-LTTCE-FOS-00002 **covers** REQ-LTTCE-FOS-00002  (`foss.mjs notices [--check] [--legattice D]`:
  `commandNotices` writes or compares `foss/appimage-notices.md`, then `runLegatticeNotices` runs
  Legattice's `notices --product` by path (spawned, with a time limit; exit 2 when the clone is missing or
  the run did not finish), which writes `THIRD-PARTY-NOTICES.md` and `foss/notices.json` from
  `foss/notices-config.json` — text selection, "Licences by type", the source link of a copyleft component
  (`sourceArchive` in `foss/extra-components.json` for libfuse) are Legattice's and tested there; `foss.mjs sbom`:
  `cyclonedx.mjs` over `foss/notices.json`; on GitHub Actions `writeStepSummary` explains a failing `check`
  or a stale `notices --check`, with the regenerate commands (`REGENERATE_STEPS`). `.github/workflows/foss-compliance.yml`
  checks Legattice out (step 101) and runs the notices check before the gate (138), then gate, unit tests and
  audit, on every pull request into dev, Dependabot's included, and
  on every push to dev, and is called by `buildAndTest.yml` with `sbom: true`, the only way that writes the SBOMs;
  `buildAndTest.yml` step 903.1 packs every SBOM into `lattice_<version>_sbom.zip` for the release, step 905
  lists it as one row and never sends it to the virus scan)
- IMPL-LTTCE-FOS-00002 **covers** ARCH-LTTCE-FOS-00002
- IMPL-LTTCE-FOS-00001 **covers** REQ-LTTCE-FOS-00001  (`assert-bundled.sh`, the STST of step 390)
- IMPL-LTTCE-FOS-00001 **covers** ARCH-LTTCE-FOS-00001
- IMPL-LTTCE-FOS-00005 **covers** REQ-LTTCE-FOS-00005  (`export-notices.mjs`: `loadEmbedded` of
  `foss/export-embedded.json`, `selectEmbedded` over `foss/notices.json` by name and locked version,
  `renderExportNotices` with the texts of `foss/notices.json` → `src/lib/export-notices.generated.txt`,
  written and drift-checked by `foss.mjs notices [--check]`. The export side is in `src/lib/export-document.trace-cov.md`)
- IMPL-LTTCE-FOS-00005 **covers** ARCH-LTTCE-FOS-00005
- IMPL-LTTCE-FOS-00006 **covers** REQ-LTTCE-FOS-00006  (`appimage.mjs`: `loadAppImageList` /
  `validateAppImageList` of `foss/appimage-packages.json`, `evaluateAppImageList` as `shared-library`,
  `renderAppImageSection` with the written offer, `inventoryAppImage` over every file of an unpacked AppImage:
  `classifyShippedFile` (`loadAppImageFiles` globs, `bundlerParts` of `foss/extra-components.json`),
  `checkRuntime` with `readRuntimeCommit`, `dpkgOwners` → `resolveOwners` / `parseDpkgSearch` (architecture) /
  `followFileLinks`, `referencedLicenceTexts`, `dpkgVersions` via `runDpkgTool`; `foss.mjs check` evaluates the
  list, `notices` renders the section into `foss/appimage-notices.md`, which Legattice appends to the notices
  (settings `extraSections`), `appimage` runs the build-machine check and writes the AppImage SBOM; `policy.mjs`
  `LINKAGE_SECTIONS`: `sharedLibrary` and `separateProgram` in `classifyLeaf`, version `*` for debian only; `cyclonedx.mjs` `pkg:deb` purls. `scripts/appimage-exclude.sh`
  keeps the TIFF loader and the typelibs out; `scripts/appimage-stage-licences.sh` stages the copyright files of
  the owners of the loader, GIO-module and schema folders, and `/usr/share/common-licenses`)
- IMPL-LTTCE-FOS-00006 **covers** ARCH-LTTCE-FOS-00006
- IMPL-LTTCE-FOS-00007 **covers** REQ-LTTCE-FOS-00007  (`audit.mjs`: `runNpmAudit` / `runCargoAudit` via
  `runJsonTool`, `parseNpmAudit` (copy versions from `package-lock.json`), `parseCargoAudit` (warnings as
  informational), `loadAdvisoryExceptions` / `validateAdvisoryExceptions` of `foss/advisory-exceptions.json`,
  `evaluateFindings` against the shipped inventory of `collect` (`foss/notices.json`), `renderAuditSummary`, `annotation`;
  `foss.mjs audit [--block]` → `commandAudit`; `.github/workflows/foss-compliance.yml` step 145 installs the
  pinned cargo-audit and passes `--block` on `v*` tags)
- IMPL-LTTCE-FOS-00007 **covers** ARCH-LTTCE-FOS-00007
- IMPL-LTTCE-FOS-00008 **covers** REQ-LTTCE-FOS-00008  (Legattice's `notices` applies `foss/notice-additions.json`
  — validation, component by ecosystem:name@version, SHA-1 per file, policy per added licence, quoting, the
  texts — and writes the outcome into `foss/notices.json`: additions per component, `problems`,
  `unusedAdditions`; tested there. Here: `foss.mjs` `collect` takes them and checks the export topics,
  `check` fails on problems and warns on unused additions (job summary, annotation), fails on them with
  `--block` (step 140 on `v*` tags); `readAdditionsFile` for `compare-additions`; `export-notices.mjs`
  `topics` in `loadEmbedded`, `selectEmbedded`, `renderExportNotices` (texts and excerpts by key))
- IMPL-LTTCE-FOS-00008 **covers** ARCH-LTTCE-FOS-00008
- IMPL-LTTCE-FOS-00009 **covers** REQ-LTTCE-FOS-00009  (`release-plan.mjs`: `releaseKind`, `deepScanSetting`,
  `licenceCheckPlan`, `gateReasons`, `gateCheatSheet`, `additionsDifference` (by `canonicalJson`: key order ignored); `foss.mjs` `commandReleasePlan` (env
  `LEGATTICE_URL`, `USE_LEGATTICE`, `FORCE_DEEP_SCAN`; job outputs `kind`, `use_legattice`, `deep`; the bold
  tag note, the ignored-ForceDeepScan warning; exit 2 on a wrong `LEGATTICE_URL` or an empty one while Legattice is
  used), `commandReleaseGate` (exit 1 only for a blocked release) and `commandCompareAdditions` (job output
  `changed`); `buildAndTest.yml`: tag-only push trigger, inputs `use_legattice` / `force_deep_scan`, setup job,
  `foss-compliance` / `foss-scan` (12 shards, `block_at` low on a release and a candidate, `fresh`) / `foss-compliance-release`
  beside `build-and-test` (committed notices), job `release-gate` (steps 960-962), `publish-release-site` after
  it, steps 903.2a/b, job `notices-to-dev` (every kind; into dev for a tag, the built branch otherwise; branch
  `foss-notices-<commit>`; steps 950-954); `foss-compliance.yml` input `fresh_additions`, output `changed` (by
  content: `compare-additions`), steps 101 (Legattice checked out), 135a-d (135b: the committed notices up to date), 138a-b (regenerated before the gate, uploaded with `foss/notices.json` and `foss/appimage-notices.md`); Legattice `scan.yml` as a reusable workflow, input `fresh`;
  private ledger: `foss-scan` passes `repository_config`, `ledger` and the secrets `ledger_repository` /
  `ledger_key`, `SCAN_FIX` names the ledger repository and the one-step `drafts` command, `foss/notice-additions.json` without
  `rationale` / `decidedBy` — the stripping itself is Legattice's, tested there)
- IMPL-LTTCE-FOS-00009 **covers** ARCH-LTTCE-FOS-00009

## Tests

- UTST `spdx-expr.test.mjs` — precedence, parentheses, flattening, legacy `/`, lower-case operators,
  `WITH`, 8 malformed expressions; OR/AND evaluation and the tie-break.
- UTST `policy.test.mjs` — policy validation, the real `foss/policy.json` loads and denies third-party
  GPL/AGPL, exceptions (`WITH`), allowed/obligation/denied/missing/unparsable licences, review → exception →
  expiry, shipped-text preference, clarification evidence matching / changed / missing / other version,
  unused policy entries.
- Moved to Legattice with their code, and run there: the inventory (`cargo metadata` linkage, npm
  production closure), licence-text recognition and selection, notices rendering and the type summary, the
  notice-additions validation and quoting. Lattice's notices on the real tree were byte-identical before and
  after the move apart from the generated-by line and the new source links of copyleft components.
- ITST `foss.test.mjs` — the CLI over a synthetic repository in a temp dir: a hand-written `foss/notices.json`
  and an injected runner in place of Legattice. Targets from `foss/notices-config.json` and malformed ones
  refused; a missing or other-format `foss/notices.json` refused naming `npm run foss:notices`; gate passes
  and maps the components (expression = declared licence); a denied component fails (negative test);
  `notices` calls Legattice by path with `--product` and a time limit, `--check` passed on, then writes the
  AppImage section and the export notices; CRLF checkout is not drift, an edited export file or AppImage
  section is; Legattice missing or not finishing exits 2; one SBOM per target with only that target's
  components; with `GITHUB_STEP_SUMMARY` set, stale notices write the regenerate commands (the Legattice
  clone included) and a failed gate lists its components, a passing run writes nothing, and nothing is
  written outside Actions. Every test starts with `GITHUB_STEP_SUMMARY` cleared, so the fixtures' failing
  gate and stale notices never reach the real summary of the CI job they run in (step 144). Plus CycloneDX
  purls and serial number, and `escapeInline` (`markdown.mjs`).
- UTST `policy.test.mjs` — an admitted licence without a type fails validation.
- UTST `export-notices.test.mjs` (REQ-LTTCE-FOS-00005) — `export-embedded.json` validation (5 malformed
  shapes); matching by name and the version the lock file gives picks the right one of two installed copies;
  a listed package that is not shipped or not locked fails; rendered text names material, licences used (joined
  with AND), copyright and source, prints a shared licence text once, refuses a text key `foss/notices.json`
  lacks, points at the exported-documents permission, refuses `*/` and `</style`, normalises CRLF, names a
  component once under a text it uses twice. The cross-check parser (`packagesCopiedBy`): asset imports in
  both quote styles and template literals — any Vite query, every `new URL()` target, and package files
  with a non-code extension even without a query (`.woff2`, `.css`, `.json`) — in static `from`,
  side-effect `import '…'`, `import()` and `new URL()`, scoped packages, `/node_modules/` globs; Lattice's
  own files, bare packages and code files inside packages ignored. On the real tree:
  `foss/export-embedded.json` equals the packages the parser finds in `export-document.ts`, and the committed
  `src/lib/export-notices.generated.txt` equals what the committed `foss/notices.json` renders.
- ITST `foss.test.mjs` (REQ-LTTCE-FOS-00005) — `notices` writes the export notices with only the embedded
  package; `--check` reports the stale export file alone; an export topic without an addition fails without
  writing it.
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
  step 392 uploads its SBOM, 901.8 / 903.1 publish it inside the release's SBOM archive.
- ITST on the real tree: CI job `foss-compliance` runs `notices --check` with Legattice over all 8 targets,
  then `check` — in every build, and on every pull request into dev; the full local `build-test` runs `check`.
- STST `assert-bundled.sh`, CI step 390 — locally verified only for MSIX (an old package fails, a package
  with the files passes next to a decoy LICENSE, no package fails); NSIS, deb, AppImage and dmg run on CI.
- UTST `audit.test.mjs` (REQ-LTTCE-FOS-00007) — npm report: one finding per installed copy and advisory with
  the lockfile version, a dependency-only entry skipped, an advisory without GHSA url, an advisory naming
  another package ignored, error report and unknown formats refused; cargo report: vulnerabilities, unsound and
  yanked (no advisory) as informational, clean report, unknown formats, a warnings entry that is not a list
  skipped; `runJsonTool` keeps a report printed with exit 1, names the error line of stderr (else its last line)
  when the tool cannot run, refuses non-JSON; exceptions file (the real one loads, GHSA / RUSTSEC / CVE ids, 7
  malformed entries, an npm exception only by GHSA id); `evaluateFindings`: shipped → blocking, development and
  informational never, exception by id or alias until its expiry day, an expired one blocks, ecosystem and
  package must match, an exception for a development package is unused, a copy without version counts as
  shipped; summary only says "release blocked" with `--block`, lists tools not audited and unused exceptions,
  escapes cells and keeps every row and list item on one line; annotation escaping. The four review-cycle-1
  tests (F1, F2, F3, F5) were run against the unfixed module and failed there.
- ITST `foss.test.mjs` (REQ-LTTCE-FOS-00007) — `commandAudit` over the synthetic repository with injected
  reports: report-only exits 0 with warnings, annotations (only on Actions) and the job summary; `--block`
  exits 1 on a vulnerable shipped component (negative test), 0 with valid exceptions and 1 again after their
  expiry, 2 when an audit could not run (0 without `--block`); unused exceptions warned; a malformed
  exceptions file refused; `parseArgs` for `audit` / `--block`.
- ITST on the real tree: CI step 145 runs `foss.mjs audit` over the real lock files and advisory databases on
  every pull request into dev and in every build; on a `v*` tag with `--block` it is the release gate (STST of
  REQ-LTTCE-FOS-00007). Locally verified 2026-10-25 with cargo-audit 0.22.2: 0 blocking, 2 development
  (vitest), 6 informational.
- UTST `export-notices.test.mjs` (REQ-LTTCE-FOS-00008) — `topics` read and refused when not topic ids;
  `selectEmbedded` picks the named additions and fails for a topic the package has none for;
  `renderExportNotices` prints the added licence, its copyright lines, its text and its excerpts by key.
- ITST `foss.test.mjs` (REQ-LTTCE-FOS-00008) — over the synthetic repository: a problem Legattice reports
  (a file that differs from the one decided on) fails `check`, under its own heading, not as a policy
  violation (negative test); an addition for another version warns (console, job summary, `::warning`) and
  passes, and fails with `--block`; an export topic without an addition fails `check` with exit 1, not a crash.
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
  notices), MSIX ignored on a branch, missing results = not run; additions compared ignoring `source`;
  `release-plan` over 10 combinations of ref / `LEGATTICE_URL` / USE_LEGATTICE / ForceDeepScan (outputs
  `kind`, `use_legattice`, `deep`, the check in the summary, the bold note), the ignored ForceDeepScan warning,
  exit 2 with no outputs on an empty URL while Legattice is used (tag, candidate, branch with the box) and on a
  wrong one; `release-gate`: a release passes, is blocked (exit 1, errors, "Publication blocked"), a candidate or
  build only reports (exit 0, warnings), an unknown KIND is refused; `compare-additions` writes `changed=false` on equal additions
  (also when only the Legattice ledger commit differs, which the notices text names — run 43324816118, and when
  only the key order differs, at any depth; a different list order is a change); `canonicalJson` sorts keys
  recursively and keeps arrays and scalars;
  `changed=true` with the topics (log and summary) on others and when no committed file exists; argument
  parsing (the removed `--since` is refused); `gateCheatSheet`: the scan steps with the run's values in order
  (drafts, git add/commit/push, rerun), the notices pull request by commit, a failed job's log then the rerun,
  empty without reasons or with a missing or unsafe value, no guessed pull request without the commit;
  `release-gate` ends its summary with it on GitHub Actions and has none outside it (fails without it).
- ITST on the real tree: `release-plan` for `refs/tags/v0.3.52` = release, `v0.3.52a` = candidate, with and
  without `LEGATTICE_URL`;
  `compare-additions` against the committed file = unchanged. The workflow graph (build and scan side by side,
  the gate, a stop and a re-run, the pull request into dev) is proven by a manual build with USE_LEGATTICE, a
  candidate tag and the first release after it (STST); not yet run.

# Trace Coverage — release.mjs (the release plan and gate) and its modules

Satellite file: records which requirement `release.mjs`, `release-plan.mjs` and `markdown.mjs` cover.
Format: `IMPL-ID` **covers** `REQ-ID` / `ARCH-ID`

Lattice's own release policy: which kind of build this is, and whether it may be published. It holds no licence
logic (that is Legattice's; Lattice's FOSS data and its trace are in `scripts/foss/`). Moved here from
`scripts/foss/` on 2026-12-12 (`foss.mjs` → `release.mjs`, `foss.test.mjs` → `release.test.mjs`).

---

- IMPL-LTTCE-FOS-00009 **covers** REQ-LTTCE-FOS-00009  (`release-plan.mjs`: `releaseKind`, `deepScanSetting`,
  `licenceCheckPlan`, `gateReasons`, `gateCheatSheet`; `release.mjs` `commandReleasePlan` (env
  `LEGATTICE_URL`, `USE_LEGATTICE`, `FORCE_DEEP_SCAN`; job outputs `kind`, `use_legattice`, `deep`; the bold
  tag note, the ignored-ForceDeepScan warning; exit 2 on a wrong `LEGATTICE_URL` or an empty one while Legattice is
  used) and `commandReleaseGate` (exit 1 only for a blocked release); `buildAndTest.yml`: tag-only push trigger,
  inputs `use_legattice` / `force_deep_scan`, setup job,
  `foss-compliance` / `foss-scan` (11 shards, `block_at` low on a release and a candidate, `fresh`) / `foss-compliance-release`
  beside `build-and-test` (committed notices), job `release-gate` (steps 960-966), `publish-release-site` after
  it, steps 903.2a/b, job `notices-to-dev` (every kind; into dev for a tag, the built branch otherwise; branch
  `foss-notices-<commit>`; steps 950-954, 954 = Legattice's `notices-pull-request`); `foss-compliance.yml` input `fresh_additions`, output `changed` (by
  content: Legattice's `compare-additions --product . --scanned`, step 135c), steps 101 (Legattice checked out),
  135a-d (135b: the committed notices up to date), 138a-b (regenerated before the gate, uploaded with
  `foss/notices.json`); Legattice `scan.yml` as a reusable workflow, input `fresh`;
  private ledger: `foss-scan` passes `repository_config`, `ledger` and the secrets `ledger_repository` /
  `ledger_key`, `SCAN_FIX` names the ledger repository and the one-step `drafts` command, `foss/notice-additions.json` without
  `rationale` / `decidedBy` — the stripping itself is Legattice's, tested there)
- IMPL-LTTCE-FOS-00009 **covers** ARCH-LTTCE-FOS-00009

## Tests

- UTST `release.test.mjs` — `main` refuses an unknown command and a release plan without `--ref` with exit 2
  and the `release:` prefix; the job summary is written only on Actions and a failure to write it only warns;
  `escapeInline` (`markdown.mjs`), and that it is the same function as Legattice's in
  `src/notices/render.mjs`, its one definition (DRY across repositories: Lattice may not import Legattice, so
  it keeps a guarded copy). The check runs against `LEGATTICE_DIR` when set — foss-compliance step 144 sets it
  to its Legattice checkout, which must then exist — else against `../legattice`, and is skipped without one
  (the build legs' full suites); `legatticeCopySource` is tested for both cases.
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

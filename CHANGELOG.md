# Changelog

All notable changes to Lattice are documented here.
Edit the section for your next version **before** pushing the release tag like vX.Y.Z.



## v0.3.70
### Changes
  <!-- INSERT BULLETS UNDER THIS LINE -->
- CHORE: Update zbus and zvariant (security advisories); third-party notices updated
- DOCS: Install the Store app from a terminal with winget
- CHORE: BUMPED version to 0.3.70
- Merged UPDATE for RELEASE v0.3.69
- Merged UPDATE of changelog
- CHORE: Update OPEN changelog for v0.3.70

---

## v0.3.69
### Changes
- RELEASE: v0.3.69
- FIX: Package the MSIX after the FOSS files are back in the checkout
- CHORE: Dependency update
---

- DOCS: Trace says what SCAN_FIX now points to
- FIX: Stale-notices commands start with the Legattice clone; gate texts point to the cheat sheet
- FIX: Release gate cheat sheet points to the stale-notices annotation, not only a re-run
- CHORE: Stale-notices cheat sheet - one chained command list, add and push included
- CHORE: Third-party notices updated
- CHORE: Update project dependencies
- DOCS: E2E comments say "file and folder paths they wait on", not "protocol names"
- TEST: E2E protocol names checked across harness and drivers; one timing text
- REFACTOR: E2E drivers share isSignal; start-view driver polls with waitUntil
- FIX: copy_diagram driver outwaits three harness PowerShell calls; E2E drivers share their file signals
- FIX: copy_diagram E2E has one clock - harness PowerShell calls limited, driver waits longer
- REFACTOR: Build matrix groups, build number and platform labels stated once
- REFACTOR: Build workflows name the Legattice checkout, Windows legs and product version once
- chore: bumped version to v0.3.69
- bumper version to 0.3.69
- FIX: Package the MSIX after the FOSS files are back in the checkout
- CHORE: MSIX package and bundle by Legattice's msix commands
- Release: v0.3.68
- CHORE: Update user changelog
- CHORE: version bump
- CHORE: Notices pull request and cargo-audit install by Legattice
- CHORE: Prep v0.3.67: sacurity fixes plus refactor


- CHORE: MSIX package and bundle by Legattice's msix commands
- Release: v0.3.68
- CHORE: Update user changelog
- CHORE: version bump
- CHORE: Notices pull request and cargo-audit install by Legattice
- CHORE: Prep v0.3.67: sacurity fixes plus refactor
---

## v0.3.68
### Changes
  <!-- repeats old -->
- CHORE: Update with cleaner Change-log
- CHORE: moved even more release logic from Lattice to Legattice
- CHORE: Set version to 0.3.66 (Legattice 1.1.1)
- REFACTOR: FINISH the move of logic from product (lattice) to reusable 
  workflow and GitHUB actions repo (legattice)
- CHORE: Update serde_json to 1.0.157 (RUSTSEC-2026-0649, RUSTSEC-2026-0650)
---

## v0.3.67
### Changes
  <!-- INSERT BULLETS UNDER THIS LINE -->
- CHORE: Update with cleaner Change-log
- CHORE: Set version to 0.3.66 (Legattice 1.1.1)
- REFACTOR: FINISH the move of logic from product (lattice) to reusable 
  workflow and GitHUB actions repo (legattice)
- CHORE: Update serde_json to 1.0.157 (RUSTSEC-2026-0649, RUSTSEC-2026-0650)
---

## v0.3.66
### Changes
  <!-- INSERT BULLETS UNDER THIS LINE -->
- CHORE: Update with cleaner Change-log
- CHORE: Set version to 0.3.66 (Legattice 1.1.1)
- REFACTOR: FINISH the move of logic from product (lattice) to reusable 
  workflow and GitHUB actions repo (legattice)
- CHORE: Update serde_json to 1.0.157 (RUSTSEC-2026-0649, RUSTSEC-2026-0650)
---

## v0.3.65
### Changes
- REFACTOR: Release plan and gate move from scripts/foss to scripts/release
- REFACTOR: Lattice calls Legattice 1.1.0 directly; AppImage check and audit runner move there (BL-12)
- FIX: Audit time limit also lets the process exit; review cycle 3 of b-v0.3.65
- FIX: Audit time limit holds with a process tree; review cycle 2 of b-v0.3.65
- FIX: Act on review cycle 1 of b-v0.3.65 (stale FOSS docs and traces, audit time limit, code of conduct)
- DOCS: Code of conduct names the maintainer instead of TheOwner
- DOCS: Publish the code of conduct for human and AI contributors
- fix: updated to v0.3.65
- REFACTOR: FOSS logic moves into Legattice (BL-12); Lattice calls Legattice v1 and its release-files
- CHORE: Update serde_json to 1.0.157 (RUSTSEC-2026-0649, RUSTSEC-2026-0650)
- FEAT: Third-party notices made by Legattice; Lattice's own copy of that code removed
- CHORE: bimped version and changelog
---

## v0.3.63
### Changes
- CHORE: Update serde_json to 1.0.157 (RUSTSEC-2026-0649, RUSTSEC-2026-0650)
- FEAT: Third-party notices made by Legattice; Lattice's own copy of that code removed
- FIX: Notices job summary also for an export package missing from foss/notices.json
- FIX: foss.mjs reads foss/notices-config.json only for sbom
- FEAT: Notices made by Legattice; Lattice's copy of the inventory and notices code removed
- CHORE: FOSS update after Dependency update
- DOCS: Trace names the drafts command in SCAN_FIX
- FIX: No cheat sheet heading without a step; drafts command named everywhere
- FEAT: Release gate ends its summary with a cheat sheet of exact commands
- CHORE: Keep npm Tauri packages on the Rust crates' minor (api 2.12, dialog 2.8, cli 2.12)
- CHORE: Update dependencies and 3dParty Notices
- CHORE: Update dependencies
---


## v0.3.62
### Changes
- CHORE: Update dependencies
- DOCS: Merge order covers secrets and every run; ledger commit in README
- FEAT: Read the FOSS ledger from a private repository; publish no rationale
---
- CHORE: Bumped version
- CHORE: CI matrix sets linux and publish on every leg; say test-only legs block a release
- CHORE: CI tests on Ubuntu 26.04 (x64 + ARM64); published Linux packages stay built on 24.04
- PREP Release 0.3.61
---

## v0.3.61
### Changes
- FEAT: Copy PNG image shows an hourglass and gives up after 20 s; 
  Linux E2E copies and pastes a diagram; no mentions in release notes
- FIX: Release notes put GitHub-style mentions in code, so no account is notified or listed
- TEST: Paste-image check - every wait has a limit
- FIX: Copy button never keeps its hourglass on a throwing copy; check's clipboard read cannot wedge GTK
- TEST: Linux end-to-end check also copies a diagram with "Copy PNG image" and pastes it back
- FEAT: Copy buttons show an hourglass while copying; picture copy waits up to 20 s
- FIX: Copy PNG image reports failure when the clipboard does not confirm within 5 s
- TEST: Paste image - Linux end-to-end check with a real Ctrl+V; review fixes
- FIX: Pasting a picture works on Linux - read the clipboard through GTK
- CHORE: Set version to 0.3.61
- FEAT: Candidate tags stop on undecided licence topics, with step-by-step fix
- FIX: NPM Install
- CHORE: Update npm and cargo dependencies and updated the legal notices
- FEAT: Copy PNG image button on Mermaid diagrams, E2E clipboard test, release guard
---

## v0.3.60
### Changes
- CHORE: Update npm and cargo dependencies and updated the legal notices
- RELEASEcd : Copy PNG image button on Mermaid diagrams, E2E clipboard test, release guard
- TEST: Diagram copy buttons - outcome on a button whose tooltip differs
- FEAT: Diagram copy buttons - short screen-reader names, full tooltips
- DOCS: Diagram copy buttons - use the new names everywhere
- FEAT: Diagram copy buttons - clearer tooltips
- TEST: E2E copy_diagram - close a Windows shell panel holding the front
- CHORE: CI - free the foreground for the E2E clicks on Windows runners
- TEST: E2E copy_diagram - diagnose a window that will not come to the front
- TEST: E2E copy_diagram - get past the foreground lock; portable sabotage test
- TEST: E2E copy_diagram - pass on the Windows ARM runner
- FIX: Release guard - import it with its file extension
- TEST: E2E copy_diagram - check the target right before clicking, DPI V2
- TEST: E2E copy_diagram - click with one SendInput, name a missed click
- TEST: Release guard - a production build fails if E2E test code is in it
- TEST: E2E copy_diagram - real clicks on the copy buttons, clipboard read back
- FIX: Copy image - scope the HTML copy listener to its textarea
- FEAT: Copy image button on Mermaid diagrams in the preview
- CHORE: Set version to 0.3.60
- - bump version to v0.3.60
- CHORE: Change Log corrections
---

- CHORE: Ledger - signed REASON-011 decisions replace the old ones
- CHORE: Prefer Apache-2.0 over MIT in the FOSS licence policy

## v0.3.59
### Changes
- DOCS: Correct the code-block margin comment on CSS specificity
- FIX: Copy buttons - copy inside the click, restart feedback, keep margins
- FEAT: Copy SVG button on Mermaid diagrams in the preview
- FEAT: Copy button on Mermaid blocks too, copying their source
- FEAT: Copy button on preview code blocks
- CHORE: Merged back dev
- FEAT: Start view (REQ-LTTCE-WIN-00003, ARCH-LTTCE-WIN-00003, IMPL-LTTCE-WIN-00003..00006)
- TEST: Stop the trace_log mocks recursing (cause of the App.coverage timeouts)
- FIX: Start view defaults also when a failed session restore finds no vault
- FEAT: Start view settings: the view a window opens in, with and without a file
- DOCS: Record the first CI pass of the Windows command-line install check
- TEST: Check on CI that the Linux .deb puts lattice on the command line
- FIX: Give the Windows PATH script tests time for PowerShell start-up
---
- Make version 0.3.58
- FEAT: Added path in installer for Windows and Linux
- FEAT: Added path in staller for Windows and Linux
- FEAT: `lattice` on the command line after installing on Windows
- DOCS: Trace canonicalJson in the FOSS coverage file
- FIX: Review cycle 1 of the release gate: README, key order, input merge order
- DOCS: Bring the CI pipeline graph up to date
- FIX: Compare the scan's notices by content; notices pull request for every build
- FEAT: Licence check by parameters, beside the build; gate before publishing
- DOCS: No notices pull request after a failed scan, only the report
- DOCS: Rewrite the build's licence check and release gate as decided
- FEAT: Add a "force deep scan" box to the manual build
- FEAT: MAKE FOSSscan result be stored in last build artifacts

---
## v0.3.58
### Changes
- CHORE: REDESIGN CLEAR CI BUILD CONCURRENCY LOGIC
- FEAT: CONCURENT RUN of Licence scan and product builds
- FEAT: Licence check by parameters, beside the build; gate before publishing
- DOCS: No notices pull request after a failed scan, only the report
- DOCS: Rewrite the build's licence check and release gate as decided
- FEAT: Add a "force deep scan" box to the manual build
- FEAT: MAKE FOSSscan result be stored in last build artifacts
- FIX: Grant the deep scan actions: read for its store of earlier results
- FIX: Release scrip generated page enhancemen
- FIX: Generate the release page with the v0.3.57 hand-made layout
- RELEASE v0.3.57
---

## v0.3.57
### Changes
- FIX: Generate the release page in the layout TheOwner corrected by hand
- FIX: State the limits of an apt key replacement, act on review cycle 2
- DOCS: Say which apt repository steps only a full release can test
- FIX: Replace the apt signing key in one release, act on review cycle 1
- CHORE: Set version to 0.3.57
- RELEASE v0.3.56: Linux apt install test
---

## v0.3.56
### Changes
  <!-- INSERT BULLETS UNDER THIS LINE -->
- FEAT: Install and update Lattice with apt from the release site
- CHORE: Version update
- FIX: mail data to be removed from Third-party note
---
- RELEASE v0.3.55 with MERGE
- RELEASE v0.3.55
---

- Correction of comments for Licence only
- 
## v0.3.55
### Changes
- FIX: mail data to be removed from THIRD-PARTY-NOTICES.md
- DOCS: Resolve the leftover merge conflict in Preview Copy Fidelity
- CHORE: Remove two stray blank lines in capture_linux.rs window_pid
- DOCS: Apply the menu-width review nits; complete the subsystem codes table
- FEAT: Show each Open Recent path in full, wrapped instead of cut
- FEAT: Open the menu three quarters of the window wide, never under 250 px
- FIX: Stop the notices pull request that brought back only the scan's provenance
---
- offline fix or PR#15
- CHORE: Merge Preparation
- Cleanup personal info
- resolved old merge issue in document file
- FIX: Act on review cycle 1 of the command-line usage check
- FEAT: Print usage on unknown command-line options and on --help
- Bumped version to 0.3.55
- FIX: Tests of licence tests
- CHORE: merged DEV
- CHORE: regenerate Foss notices
- FIX: Licence Texts, Published SBOM, MRU File Menu
- CHORE: Update dependencies (NPM, Cargo)
- FIX: MRU Recent Files, SWBOM structure in release
- FIX: Open Recent asks before removing an entry that is not found - review cycle 1
- FIX: Open Recent drops entries whose file is gone, and tests no longer write into the real recent-files list
- Dependabot fixes and foss-scan resulted notices integration
- FEAT: Release ships the SBOMs as one zip - lattice_<version>_sbom.zip instead of nine JSON downloads
- CHORE: Set version to 0.3.53
- REL: Release Version 0.3.52
---

## v0.3.52
### Changes
- CHORE: Set version to 0.3.52
- FEAT: Notices PR step explains a missing repository setting - error with where to switch it on
- DOCS: Release gate review nits - notices only from a deep scan, job 5 header, gate comment
- FEAT: One tag rule and an optional Legattice - exactly vX.Y.Z publishes, every other tag rehearses, LEGATTICE_URL switches the deep scan
- CHORE: Cleaned CHANGELOG
- Fix: review findings
- DOCS: Record calling the Legattice scan at @main as an accepted risk
- FIX: Release gate review cycle 1 - notices PR re-run safe after merge or close, stale changelog line
- FEAT: Release gate simplified - scan first on every tag, block on any undecided topic, PR brings released notices to dev
---
- v0.3.51 Release
- CHORE:Prep v0.3.51 Release
--- 

## v0.3.51
### Changes
- FIX: Notice additions - review cycle 2 nits: own heading for blocked additions, sorted export ids
- FIX: Notice additions - review cycle 1: block a release on unused ones, tighter paths and quotes
- FEAT: Carry the notices the Legattice ledger adds - code inside packages under its own licence
- FIX: FIX FOSS compliance tooling scripts, tests, and documentation for false positives
- FEAT: add FOSS compliance workflow, test documentation, and system requirements specification
- CHORE: update dev dependencies and their licence notes
---

## v0.3.51 - unchanged
### Changes
- FIX: Notice additions - review cycle 2 nits: own heading for blocked additions, sorted export ids
- FIX: Notice additions - review cycle 1: block a release on unused ones, tighter paths and quotes
- FEAT: Carry the notices the Legattice ledger adds - code inside packages under its own licence
- CHORE: Set version to 0.3.51
- FIX: FIX FOSS compliance tooling scripts, tests, and documentation for false positives
- feat: add FOSS compliance workflow, test documentation, and system requirements specification
- v0.3.50
- v0.3.50 RELEASE PREP
- CHORE: update dev dependencies and their licence notes
--- 

## v0.3.50
### Changes
- CHORE: update dev dependencies and their licence notes
- FIX: Act on the five review nits of the vulnerability audit (FU-9)
- docs: Correct (A)SPICE reference
- docs: add foundational traceability requirements, system constraints, and coverage documentation
- chore: update of changelog
- Update dependecies with licences and version bump
- integrated Dependabot PR
---

## v0.3.39
### Changes
- Update dependecies with licences and version bump
- CHORE: Set version to 0.3.39
- FIX: Admit only a year after an unspaced "(c)" in copyright lines
- FIX: Keep (c) list prose out of the notices and never fail on the job summary
- FEAT: Check licences and notices on every pull request into dev
- FEAT: FOSS follow-ups: dual licence, CLA, notices in exports and the AppImage
---

## v0.3.38
### Changes
- FIX: Address the four nits of the APPROVED FU-1 review cycle 2
- FIX: Account for every file in the Linux AppImage, its runtime and AppRun included
- FIX: Show the source URL template and survive unknown packages in the AppImage gate
- FIX: Carry every copyright file and licence text inside the Linux AppImage
- FEAT: Review and gate the system libraries inside the Linux AppImage
- FIX: Keep the GPL-only TIFF image path out of the Linux AppImage
- TEST: Check the github-markdown-css version in the export notices too
- DOCS: List the notices check in the CLI export check table
- TEST: Catch asset imports without a query in the export cross-check
- DOCS: Trace the cycle-1 test additions for the export notices
- FIX: Act on review cycle 1 of the export notices
- FIX: Carry the third-party notices inside exported HTML documents
- DOCS: Add a contributor licence agreement and contribution guide
- DOCS: Restate Lattice's licensing as a coherent dual licence
- FIX: updated 3rd party notices with new KaTeX version
- FIX: updated 3rd party notices
- FEAT: Add FOSS licence gate and generated third-party notices
---
## v0.3.37
### Changes
- FIX: updated 3rd party notices with new KaTeX version
- CHORE: Build every CI leg without the FOSS tooling to prove the product does not need it
- FIX: Act on review cycle 1 of the licence-type summary
- FEAT: Summarise the licences by type in the third-party notices
- CHORE: version 0.3.37
- FEAT: implement isolated vault path resolution module and unit tests
- FIX: Act on review cycle 2 of the FOSS compliance line
- FIX: Act on review cycle 1 of the FOSS compliance line
- DOCS: Add chapter FOS - third-party licence compliance - and its trace
- FIX: Keep the release-site script under the CI expression limit
- FEAT: Add the FOSS compliance line to CI
- FEAT: Bundle the licence notices and show them read-only in the app
- FEAT: Add FOSS licence gate and generated third-party notices
- CHORE: RELEASE v0.3.36 Doc
---

## v0.3.36
### Changes
- FEAT: Open desktop editor windows 50 pixels wider (850 x 600)
- FIX: Harden the last-vault memory after review cycle 1
- FIX: Tell the user when the daily notes folder is not known
- FEAT: Open the last vault when the app starts without a file
- FIX: Resolve a vault for a window opened without a file
- CHORE: Version to v0.3.36
- SUB-RELEASE v0.3.35: ADD DAILY NOTE QUICK BTN, FIXES: 
  - CHORE: Update dependencies of server-side components
  - FIX: Capture the Windows app screenshot with PrintWindow, not a screen copy
  - TEST: Screenshot the running app on every desktop CI leg and publish it
  - TEST: Click the daily-note button end to end in the E2E harness
  - FIX: Report a folder named like the daily note as "not a file" on Windows
  - FEAT: Open today's daily note from the menu or a toolbar button
  - DOCS: update changelog entries for recent releases
---

## v0.3.35
### Changes
- CHORE: Update dependencies of server-side components
- FIX: Capture the Windows app screenshot with PrintWindow, not a screen copy
- TEST: Screenshot the running app on every desktop CI leg and publish it
- TEST: Click the daily-note button end to end in the E2E harness
- FIX: Report a folder named like the daily note as "not a file" on Windows
- FEAT: Open today's daily note from the menu or a toolbar button
---
- CHORE: Bump lattice version to 0.3.35
- CHORE: Update CHangelog for v0.3.33
---
## v0.3.33
### Changes
- feat: initialize Tauri backend and bump application version to 0.3.33
- feat: add build-test orchestration scripts for bash and powershell environments
- DOCS: Give preview-copy.ts its own trace satellite; trace ARCH-LTTCE-PRV-*
- FIX: Serialise the HTML export in the same turn the preview settled
- FIX: Give HTML exports the preview's look, syntax highlighting included
- DOCS: Record ARCH-LTTCE-XPT-00004 in the architecture trace satellite
- FIX: Record the HTML export's trace links beside App.tsx and export-document.ts
- FIX: Export HTML as a self-contained document so KaTeX math renders in a browser
--- 
- FEAT: PRECISE PDF MARGINS 
- FIX: the actual macOS fix. WebKit fires beforeprint when its   print run starts, and the handler used to overwrite the export margins   with 2 cm. The export now keeps its margins in a ref, and the handler   passes them on. The macOS log from CI confirms it: after printing, the   print settings hold our 28/28/28/57 pt. 
- TEST: the automated check. Every exported PDF is rendered with   hayro and each side is compared with the margins the build asked for,   within 3 pt. It's a new dev-only dependency: 27 crates, never in the   shipped app. 
- CHORE: the temporary macOS logging is removed. Only CI's macOS   legs compile that code, and they're green.

---

## v0.3.32
### Changes
- FEAT: PRECISE PDF MARGINS
- FIX: the actual macOS fix. WebKit fires beforeprint when its print run starts, and the handler used to overwrite the export margins with 2 cm. The export now keeps its margins in a ref, and the handler passes them on. The macOS log from CI confirms it: after printing, the print settings hold our 28/28/28/57 pt.
- TEST: the automated check. Every exported PDF is rendered with hayro and each side is compared with the margins the build asked for, within 3 pt. It's a new dev-only dependency: 27 crates, never in the shipped app.
- CHORE: the temporary macOS logging is removed. Only CI's macOS legs compile that code, and they're green.
- CHORE: Remove the temporary macOS print-geometry logging
- TEST: Fail the CLI export check when a PDF's printed margins are wrong
- FIX: Keep the export's page margins when macOS fires beforeprint
- FIX: Repeat the PDF page margins in the @page rule, so macOS honours them for 1cm

---
## v0.3.31
### Changes
- FIX: Repeat the PDF page margins in the @page rule, so macOS honours them for 1cm
---

## v0.3.31a
### Changes
- FIX: Declare the PDF page margin only once, so macOS stops printing 2 cm
- FIX: Repeat the PDF page margins in the @page rule, so macOS honours them
- FIX: Act on the cycle-1 review of the PDF margins change
- FEAT: 1 cm PDF margins where no header/footer is printed; demo exported on every paper
- CHORE: bumped version  to 0.3.31
- CHORE: Set version to 0.3.30
- RELEASE v0.3.30

---

## v0.3.30
### Changes
- FIX: PDF export on non-windows platforms
- CHORE: update dependecies and bumped version
- FEAT: MAKE A BUILD for LINUX ARM64
---

## v0.3.29
### Changes

- FIX: Keep the published demo PDF in the CLI export check
- FIX: Act on the cycle-2 review of the PDF page geometry
- FIX: Act on the cycle-1 review of the PDF page geometry
- FEAT: Same PDF page on every host, with --paper a4|a3|letter
- CHORE: Update dependencies
- CHORE: Set version to 0.3.29
- FIX: Install xdg-utils so the AppImage bundles on the ARM64 runner
- FIX: Init Android only on the CI leg that installs the Android SDK
- FEAT: Build Linux ARM64 natively in CI
- CHORE: merged dev branch to avoid future remerges on squash
- FIX: Timing issue of macOS on Intel/AMD64 Build
- FIX: Stop headless export depending on timers in a hidden window
- CHORE: Note the upstream coverage bug on Windows ARM64
- RELEASE v0.3.28: CLI for HTML and PDF export

---

## v0.3.28
### Changes
- FEAT:  HTML and PDF Export with CLI 
- FIX:   New Stability and Compatability on 
  - MacOS(Intel/AMD64- **and** Apple-Silicon)
  - Linux(Intel/Amd64)
- CHORE: New Automated tests on all Desktop platforms
---

## v0.3.27
### Changes
- TEST: Count diagrams, not PNGs, in the CLI export check; derive the expected count from demo.md
- FIX: Fail an export whose diagrams have not rendered; derive the diagram wait from the render budget
- FIX: Link the generated demo HTML through the site, not raw.githubusercontent
- FIX: Give the first export a cold-start render budget; stop testing debug builds
- FIX: Make the export check's directory scans deterministic
- FIX: Act on the cycle-1 review of the CI export fixes
- copy paste now works in terminal
- FIX: Make the CLI export check find the macOS build and PDF export work without a printer
- TEST: Add CLI export check and publish per-platform demo documents
- CHORE: Bump lattice version to 0.3.27
- CHORE: Merge Squash on main branch to prep v0.3.26
- CHORE: Prep v0.3.26
---

## v0.3.26

### Changes
- FEAT: Add --export-pdf headless CLI export
- FIX: race conditions in last FEAT update
---


## v0.3.25
cd sr 
### Changes
 
- TEST: Prove headless export drives the live DOM under StrictMode
- FEAT: Add --export-pdf headless CLI export
- fix: android build
- FIX: Locate the freshest E2E binary instead of a fixed path priority
- FEAT: HTML Export with CLI
- CHORE: UPDATED DEPENDENCIES and bumped verstion
- FEAT: CLI HTML export
---
## v0.3.23

### Changes

- mend
- FEAT: CLI HTML export
- CHORE: bumped version to v0.3.23
- CHORE: Publish the Windows MSIX bundle in the release table

---


## v0.3.22

### Changes
- FIX: Win Bundle build had wrong versioning
- Merged Local and Remote Branches
- fixed a typo on release page
- FIX: Put the Microsoft Store URL on its own line
- FIX: Skip Android project init outright on windows-11-arm
- FIX: Don't abort winget bootstrap on a harmless VCLibs version conflict
- CHORE: install winget on windows arm to be equivelent
- FEAT: Build and test windows-arm-desktop natively on windows-11-arm
- FIX: make sure arm for windows is built
- FEAT: Added Windws arm build
- CHORE: Extract MSIX packaging into shared script, build it in CI
- CHORE: bumped version to v0.3.22

---

## v0.3.21

### Changes
- FEAT: Add windows build batch in build page
- CHORE: Added MS Store badge to README
- Update CHANGELOG.md
- FEAT: Build an unsigned MSIX in build-release.ps1

---

## v0.3.20

### Changes
- FEAT: Build an unsigned MSIX in build-release.ps1
- FEAT: First submit to Windows/MS store
- FIX: Derive the window caption from productName instead of a literal
- FEAT: Add MSIX packaging manifest for the Microsoft Store
- CHORE: update dependencies
---

## v0.3.19

### Changes
  
- FEAT: Build an unsigned MSIX in build-release.ps1
- FEAT: First submit to Windows/MS store
- FIX: Derive the window caption from productName instead of a literal
- FEAT: Add MSIX packaging manifest for the Microsoft Store
- CHORE: update dependencies
- FEAT: Mirror Windows installers to the release site under bin-hex/
- bump version to 0.3.19
- CHORE: Publish the checksum manifest as SHA256SUMS.txt
- update dependencies
- FIX: Scan the release BINARY, not the URL, in AntivirusOnUrl
- Release 0.3.17
---

## v0.3.18

### Changes
- FIX: Scan the release BINARY, not the URL, in AntivirusOnUrl
- FIX: commit the binary for check
- FIX: Make the settings panel scroll and keep "Close Settings" reachable
  - beautified Settings Page/Window
  - make the settings scrollable
- REFACTOR: Extract vault path resolution into vault_path.rs with mobile policy
- FIX: Harden vault settings path resolution (false alert + lost rejections) 
  and thus:
  - FIX: permanent error-message on first "settings open".
- CHORE: update dependencies and bump package version
---

## v0.3.17

### Changes
- FIX: Make the settings panel scroll and keep "Close Settings" reachable
  - beautified Settings Page/Window
  - make the settings scrollable
- REFACTOR: Extract vault path resolution into vault_path.rs with mobile policy
- FIX: Harden vault settings path resolution (false alert + lost rejections) 
  and thus:
  - FIX: permanent error-message on first "settings open".
- CHORE: update dependencies and bump package version
---

## v0.3.16 - Intermediate/cancelled release

### Changes

- FIX: Make the settings panel scroll and keep "Close Settings" reachable
- CHORE: Add file extension to vite.config import in the E2E config
- REFACTOR: Extract vault path resolution into vault_path.rs with mobile policy
- FIX: Harden vault settings path resolution (false alert + lost rejections)
- CHORE: update dependencies and bump package version
- bump version to 0.3.15
- Release 0.3.15
- bump version to 3.12

---


## v0.3.15

### Changes
- CHORE: UPDATE dependencies
- FIX: Scope Ctrl/Cmd+A to the focused pane instead of the whole window
- FEAT: Additional blank-char LINTing added for TODO lists

---

## v0.3.12

### Changes
- FIX: Scope Ctrl/Cmd+A to the focused pane instead of the whole window
- FEAT: Additional blank-char LINTing added for TODO lists

---

- RELEASE: Security ans stability fixes

## v0.3.11

### Changes

- CHORE: Update NPM dependencies 2
- Bump Version to 3.11
- CHORE: Bump jsdom to ^29.1.1
- FIX: future compatability | npm "Unknown cli config --pool" warning in coverage runs
- FIX: handle future compatability | npm "Unknown cli config --pool" warning in coverage runs
- CHORE: UPDATED NPM and CARGO dependencies 16-AUG-2026
- SEC: prevent reinterpreting arbitrary DOM text as HTML-bearing URL content

---

- RELEASE v0.3.10

---

## v0.3.10

### Changes
- CHORE: Update dependencies
- FEAT: Setting — copy Mermaid diagrams on a light background
- FEAT: Copy Mermaid diagrams from the preview as pictures
- FIX: Stop the file watcher from resetting the editor mid-typing

---
- bumped to version 3.10
- Chore: Release Prep
- Update version

---

## v0.3.9

### Changes
- FEAT: Paste spreadsheet clipboard as a Markdown table

---

## v0.3.8

### Changes

- CHORE: UPDATED NPM and CARGO dependencies
- FEAT: Preview Copy Fidelity

---

- RELEASE: SETTINGS ROBUSTNESS, TAB-/IDENT-Size, Whitespaces
- CHORE: npm and cargo update #2 from 07-13

---

## v0.3.7

### Changes
- CHORE: npm and cargo update 2026-07-13
- FIX: Settings robustness - lenient parse and save-side gates
- CHORE: DRY and settings robustness
- FEAT: (Un)Tabify and default indentSize (tab-size)
- FEAT: Usy TAB keyboard as \t instead of navigating out of CM6
- FIX: Manual Adjustment of showWhitespaceTheme
- CHORE: DRY Follow-up - (re)factor-out a toggle setting
- FEAT: Whitespace visualisation
- FIX: npm and cargo update with vulnerabilities fix
---

### Changes
- CHORE: npm and cargo update #2 from 07-13
- FIX: Settings robustness - lenient parse and save-side gates
- CHORE: DRY and settings robustness
- FEAT: (Un)Tabify and default indentSize (tab-size)
- FEAT: Usy TAB keyboard as \t instead of navigating out of CM6
- FIX: Manual Adjustment of showWhitespaceTheme
- CHORE: DRY Follow-up - (re)factor-out a toggle setting
- FEAT: Whitespace visualisation
- CHORE: npm and cargo update #07-13
- Fix: npm and cargo update with vulnerabilities fix


## v0.3.6

### Changes
- CHORE: #2: npm and cargo update with vulnerabilities fix
---

- build and pass by skipping one test
- CHORE: npm and cargo update with vulnerabilities fix
- npm and cargo update with vulnerabilities fix
- update of npm update
- bumped version to v0.3.5
- FEAT: Whitelist of HTML Tags
- FIX: Syntax Highlight in print mode (not only edit)
- publish script typo errors fixed
- merge back dev branch

## v0.3.5

### Changes
- CHORE: refactor E2E tests to pass faster on windows
  - prep macOS and Linux  
- CHORE: npm and cargo update with vulnerabilities fix
- FEAT: Whitelist of HTML Tags
- FIX: Syntax Highlight in print mode (not only edit)
- publish script typo errors fixed

---

### Changes
- build and pass by skipping one test
- CHORE: npm and cargo update with vulnerabilities fix
- npm and cargo update with vulnerabilities fix
- update of npm update
- bumped version to v0.3.5
- FEAT: Whitelist of HTML Tags
- FIX: Syntax Highlight in print mode (not only edit)
- publish script typo errors fixed
- merge back dev branch

---

## v0.3.3
### Changes
- FIX: Katex blocks doo not flash the cursor

---

## v0.3.3
### Changes
  
- FIX: Katex blocks doo not flash the cursor

---

## v0.3.2
### Changes
- FEAT: Dual-View Cursor Flash
- DOC: Update docs links, changelog, and workflow
- DOC: Add blank line between demo links
- Chore: Update project dependencies

---

- merged trunk into WIP (only version bump)
- Update asset URLs to new domain lattice-md.app
- bump version to 0.3.2
- Update docs links, changelog, and workflow
- Add blank line between demo links
- Update documentation links in README
- Demo Docs, fast test mode, init traceability
- Bump version to 0.3.1
- CHANGELOG: END v0.3.1 entry Prep v0.3.2 entry
  
---

## v0.3.1
### Changes
- FIX: Linux scroll drifting. 
- FAST test mode and scroll-sync guard tests.
   - Add fast mode to run tests only on changed crates
- Document artefacts  linking in traceability
  
---

RAW: 
- FIX: Linux scroll drifting. FAST test mode and scroll-sync guard tests.
- Add fast mode to run tests only on changed crates
- Document artefact linking in traceability
- Clean up demo docs and remove deprecated files
- Clarify vitest test discovery in build-test script
- Add link routing tests and implement bare www handling
- Update release notes header and demo references
- Prep Update CHANGELOG for v0.3.1 entries

## v0.3.0
### Changes
- Update Print related experience
  - Fix Marked Highlight in Print View
  - Plain text printed when using edit only mode, in all other modes only the preview pane prints
- added GFM (GitHub Flavoured Markdown) linter visuals
- improved link handling (before some links would still be opened in the current window, now it is only for document internal links, other links are redirected to system browser or blocked (e.g. `http:` (with no `s` links are blocked)) )
- Included demo-docs (documents that show how to use md-files and System and Science Engineering) in release artifacts
- Improve release workflow and UI styling

---
- Add link-utils path resolver and tests
- feat: add multi-platform build and test GitHub Actions workflow with dynamic matrix configuration
- Update buildAndTest.yml
- Embed PDF via iframe viewer and add licenses file
- Update demo docs to inline assets and PDF support
- Route docs URLs to alpha or main branches
- Use _src/docs/demo for demos after sparse checkout
- Fix divider drag in reversed dual layouts
- npm and cargo update
- Exclude shim files from coverage and add test
- Add tests for App shortcuts, auto-save and Mermaid
- Add Preview Link Routing feature+tests
- Improve link handling in App.tsx
- Add GFM linter and (demo) docs
- Add GFM linter and demo docs
- enable GFM (GitHub Flavoured Markdown) lint visuals
- Add data-view-mode attribute and print-safe styles
- Include demo docs in release artifacts
- Improve release workflow and UI styling
- Add data-view-mode to main content
- Fix Marked Highlight in Print View
- fix marked highlight in print view.
- Bump version to 0.3.0
- fix: sparce checkout gets also the icon
- Update CI release logo copy and fix changelog
---

## v0.2.39
### Changes

 - Beautification of release site
 - Mermaid theme, hardcoded to be lighter and look more modern, it still can be overridden on per picture bases
 - Set Mermaid `securityLevel` to `strict` 
---

- Copy app logo to release folder
- Update platform icons in CI workflow
- Route release-site updates to alpha or main Route release-site updates to alpha or main
- Bump lattice version to 0.2.39
- Set Mermaid securityLevel to strict
- Hard-coded Mermaid default theme, which can be overwritten inside the code
- Add Mermaid theme blocks to architecture docs
- open v0.2.39 changelog entries; finalized v0.2.38

---

## v0.2.38
### Changes

 - enhance scroll-sync on UI:
   - Add scroll-sync pause mechanism and docs
   - Prevent macOS elastic bounce from affecting scroll
 - improved release table (add platform column for user's clarity)
 - Update PRIVACY.md with release attestation

---
- merge wip: enhance scroll-sync on UI, release table improved
- Skip E2E conflict repro and extend timeout
- Add platform column and derive platform labels
- Capture Rust test results for GitHub Actions
- Add tests for scroll-sync fixes triggered by macOS platform
- Bump version to 0.2.38 across the repo
- Run cargo llvm-cov clean in src-tauri
- Add scroll-sync pause mechanism and docs
- Prevent macOS elastic bounce from affecting scroll
- Update PRIVACY.md with release attestation
- Finalize ChangeLog for v0.2.37 and opening v0.2.38 placeholder


---


## v0.2.37
### Changes
  
 - Bump to 0.2.37 and add platform implementations and tests
   "platform" is: Windows, macOS, Linux, iOS and Android
 - Add Privacy statement
 - file registration on macOS and Linux improvement
 - made visible file path use `~` on Posix and `%USERPROFILE$` on Windows  
 - bug fixes

---
  
- squash in the prep v0.2.37 branch
- Add privacy statement for Lattice
- show ~/home directory in caption
- Short Path visibility
- Update build-test.ps1
- Refactor file test helpers into shared module
- Refactor platform-specific tests into separate files
- Hide horizontal scrollbars in preview pane + test sample doc
- Hide horizontal scrollbars in preview pane
- Add file opening tests and fix mimeType config
- Add MIME types to Markdown file association
- Refactor CLI desktop to use shared per-path opener
- Update dependencies in Cargo.lock
- Add Info.plist for macOS file associations
- Update project dependencies
- macOS build split into ARM64 and x64, file assicition at install time
- Fix upload paths syntax in workflowgit Enable macOS DMG packaging
- Swap DMG upload paths in workflow
- Refactor macOS release packaging
- Add desktop window cascade positioning and tests
- Clean Rust coverage data before running tests
- Chore: Update project dependencies
- Clean up build scripts and source code
- Bump version to 0.2.37
- Refactor platform CLI handling to shared helpers
- Refactor platform selection to build.rs
- Refactor platform integration modules
- Implement platform-specific file association to fix open on macOS
- Update CHANGELOG for v0.2.37

---

## v0.2.36
### Changes
  
- fix: Privacy (external images are now not fetched by default)
- fix: commandline file(s) were not open
- Dependencies update (cargo and npm update)
- Documentaion improved
- Attestation 

---
- merged remote 0.2.36 | Block external image fetches by default
- fix: prevent double-initialization in React StrictMode and update build scripts to support argument forwarding
- chore: remove obsolete test samples and add gitignore for the test samples directory
- refactor: update build scripts to use fork pool for coverage testing and enforce explicit exit codes on failure
- fix: propagate frontend test failures in build scripts and replace JSDOM storage mocks to support Node.js 25+
- Block external image fetches by default
- Rename docs/README.md to docs/00-Docs-ReadMe.md
- Improve README documentation
- Refactor and expand project documentation
- dependencies: npm and cargo update
- Update CHANGELOG for v0.2.35 release
- Bump tauri dependencies to v2.11.2
- Fix: Add blank line before Test-Conflict source
- Fix: Ensure popd is called correctly
- WorkAround: E2E Conflict Reproducer test
- Add irrelevant file to .gitignore
- Fix E2E conflict reproducer script
- Add conflict reproduction test documentation
- Refactor build scripts and setup environment
- Bump version to 0.2.35
- docs: update architecture documentation and vault settings configuration file
- Re-enabled Android test execution
- Update attest-build-provenance to v4
- Add build provenance attestation
- Fix: Remove trailing newline from notes header
- Finalized v0.2.33, prep v.0.2.35

---
## v0.2.35
### Changes
- Improved documentation of tests
- Tauri dependencies updated
- Robustness of Collision-Detection tests
- Fix: Remove trailing newline from notes header

---
## v0.2.33
### Changes
- Bump dependencies to latest versions (back- and front- end)
- Fix broken links and release notes formatting
- Fix build workflow DOCS artifact link on the only build 
  that builds it automatically (the linux-desktop build)
- Fix AntivirusOnUrl workflow dispatch URL

---
## v0.2.32
### Changes
- npm update and cargo update
- Add read permissions for AntivirusOnUrl workflow
- Update GitHub token in build workflow
- WIP: Initial Trigger antivirus scan for download links
- WIP: Add AntivirusOnUrl workflow to GitHub Actions
- Fix: Release script fixed

---
## v0.2.31
### Changes
- Add comprehensive testing strategy document
- Increased auto test quality and coverage
- Refactor file state tests with helpers
- Refactor tests into separate/dedicated modules
- Fix: Add tests for file state, table formatting, and TOC

---
## v0.2.30
### Changes
- Bump **tauri** from 2.11.0 to 2.11.1 in /src-tauri in the cargo group across 1 directory
- feat: Add highlight mark setting and operation for ==highlighted test==
- Add tests for file state and settings module
- Fixed warnings in the unittest run
- Fixed vulnerability GHSA-w5hq-g745-h8pq
- Add App coverage tests

---
## v0.2.29
### Changes
  - Add App coverage tests
  - Updated ChangeLog; Bump version to 0.2.29
---
## v0.2.28
### Changes
  - Add Dignose trace to Fix awk command for CHANGELOG extraction
  - Refactor CHANGELOG extraction to use sparse-checkout
---
## v0.2.27
### Changes
  - Add frontend/backend coverage link to workflow
---
## v0.2.26
### Changes
  - Test Release
---
## v0.2.25
### Changes
  - Add backend code coverage reporting and publishing
  - resolved CI Build warnings for OLD node engine
  - updated npm dependencies
  - corrected typos in error messages 
---
## v0.2.24
### Changes
  - Refactor changelog update to use Rust binary
  - Update post-commit
---
## v0.2.23
### Changes
  - updated with clear links on release site
  
---
## v0.2.22
### Changes
  - Made tests run faster by avoiding repetative runs
  - Published changes Release `index.md`
  - Various Minor Fixes
---
## v0.2.21
### Changed
  - The zoom-in/out with mouse `CTRL + Mouse-Scroll` (macOS: `⌘ + Mouse-Scroll`) works now.
  - Update dependencies and version numbers, thus fixed #15
  - Automated Changelog and Release Notes
### Fixed
  - Issue #15:[Revisit Dependabot Alert #16: glib VariantStrIter unsoundness (May 2026)](https://github.com/blessia-blessini/lattice/issues/15)
---
## v0.2.20
---
## vSEED
---
<!-- older versions below -->


## vCurrent
### Changed  <!-- Automatically added comment messages comments -->

- v0.2.31
- Remove unnecessary header from release notes
- Remove outdated action plan from docs
- Add vault settings file tests
- Add comprehensive testing strategy document
- Increased auto test quality and coverage
- Update test_fs_helpers to use icacls on Windows
- Refactor file state tests with helpers
- Refactor tests into separate/dedicated modules
- Fix: Add tests for file state, table formatting, and TOC
- Bump version to 0.2.31
- Bump dependencies in /src-tauri
- ammended Changelog
- v0.2.30
- Refactor CHANGELOG extraction to use sparse-checkout
- Bump version to 0.2.28
- feat: Improve release notes generation
- Add Dignose trace to Fix awk command for CHANGELOG extraction
- Fix CHANGELOG for version to v0.2.27
- Add frontend/backend coverage link to workflow
- Add debugging logs for coverage directory
- Fix: Mock mermaid.render with diagramType
- Add backend code coverage reporting and publishing
- Update dependencies, fix CI bld warning and message fix typos.
- Fix: Update catch logic
- Adjust waiting logic in env setup
- Refactor changelog update logic
- docs: update v0.2.24 changelog and correct typo in v0.2.23 entry
- Refactor changelog update to use Rust binary
- Update post-commit
- Update changelog for v0.2.22
- Bump version to 0.2.22
- Add release notes to index.md
- Tests are executed ONLY with coverage.
- Fix typo in build scripts
- Refactor changelog parsing and test execution
- Bump version to 0.2.21
- Move changelog update to post-commit hook Refactor changelog update to post-commit hook

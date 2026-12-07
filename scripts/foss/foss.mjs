// LEGAL NOTE:
// LATTICE (tm) - The Portable and standard Markdown Editor
// Copyright (C) 2026 Owner of blessini.com (a.k.a Blessia)
// email: blessia AT blessini.com
//
// GNU AFFERO GENERAL PUBLIC LICENSE V3 NOTICE:
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as
// published by the Free Software Foundation, either version 3 of the
// License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU Affero General Public License for more details.
//
// You should have received a copy of the GNU Affero General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
//
// See LICENCE file in GitHUB root folder of the repository.
// END OF NOTE
////////////////////////////////////////////////////////////////////////////////
/// FOSS compliance line — command line (foss.mjs)
///
/// IMPL-LTTCE-FOS-00004 (gate) and IMPL-LTTCE-FOS-00002 (notices, SBOM).
///
/// The inventory -- every shipped component, its licence as the policy
/// evaluates it, its notice additions -- is foss/notices.json, which Legattice
/// writes beside THIRD-PARTY-NOTICES.md (Legattice's docs/notices.md). Lattice
/// keeps no copy of that logic; it calls Legattice by path (`notices`).
///
///   node scripts/foss/foss.mjs check [--block]  licence gate over foss/notices.json and the
///                                               AppImage list (REQ-LTTCE-FOS-00004); --block
///                                               (a release) also fails on notice additions for
///                                               versions no longer shipped (REQ-LTTCE-FOS-00008)
///   node scripts/foss/foss.mjs notices [--legattice D]
///                                               write foss/appimage-notices.md, then
///                                               THIRD-PARTY-NOTICES.md and foss/notices.json with
///                                               Legattice (the clone at D, default ../legattice;
///                                               REQ-LTTCE-FOS-00002), then the export notices
///                                               (REQ-LTTCE-FOS-00005)
///   node scripts/foss/foss.mjs notices --check  the same, comparing: fail if a committed file is stale
///   node scripts/foss/foss.mjs sbom --out-dir D one CycloneDX SBOM per target
///   node scripts/foss/foss.mjs appimage --appimage F --root R --target linux-x64|linux-arm64 --out-dir D
///                                               check a built AppImage F, unpacked at R, on its
///                                               Linux build machine; writes its SBOM (REQ-LTTCE-FOS-00006)
///   node scripts/foss/foss.mjs release-plan --ref <ref>
///                                               build kind (release, candidate, build) and the licence
///                                               check (env LEGATTICE_URL, USE_LEGATTICE, FORCE_DEEP_SCAN;
///                                               job outputs kind, use_legattice, deep; REQ-LTTCE-FOS-00009)
///   node scripts/foss/foss.mjs release-gate     after the builds: what blocks publishing (env KIND,
///                                               USE_LEGATTICE, *_RESULT, NOTICES_CHANGED); exit 1 when
///                                               a release is blocked (REQ-LTTCE-FOS-00009)
///   node scripts/foss/foss.mjs compare-additions --fresh <file>
///                                               whether a scan's notice additions differ from
///                                               foss/notice-additions.json (job output changed; REQ-LTTCE-FOS-00009)
///   node scripts/foss/foss.mjs audit [--block]  npm audit + cargo audit against the shipped components
///                                               (REQ-LTTCE-FOS-00007); reports only, unless --block
///
/// Option for sbom: --targets <triple,...> limits the SBOMs to those targets
/// (the default is every target of foss/notices-config.json).
///
/// notices needs what Legattice reads: cargo on PATH and the installed npm
/// packages (`npm ci --ignore-scripts`); audit also needs cargo-audit on PATH
/// and network access; appimage needs dpkg and the packages the AppImage was
/// built from. check, sbom and audit read the committed foss/notices.json.
/// No npm dependencies of its own.
///
/// Exit codes: 0 ok, 1 policy failure, stale notices or (with --block) a vulnerable
/// shipped component, 2 usage or environment error (with --block: a tool that
/// could not audit).

import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
    APPIMAGE_LIST_FILE, APPIMAGE_TARGETS, bundlerParts, evaluateAppImageList, inventoryAppImage, loadAppImageFiles, loadAppImageList,
    readRuntimeCommit, renderAppImageSection,
} from './appimage.mjs';
import {
    annotation, evaluateFindings, findingLabel, loadAdvisoryExceptions, parseCargoAudit, parseNpmAudit, renderAuditSummary,
    runCargoAudit, runNpmAudit,
} from './audit.mjs';
import { buildSbom } from './cyclonedx.mjs';
import { EXPORT_NOTICES_FILE, loadEmbedded, renderExportNotices, selectEmbedded } from './export-notices.mjs';
import { escapeInline } from './markdown.mjs';
import { loadPolicy, unusedPolicyEntries } from './policy.mjs';
import { additionsDifference, gateCheatSheet, gateReasons, KINDS, licenceCheckPlan, releaseKind } from './release-plan.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const NOTICES_FILE = 'THIRD-PARTY-NOTICES.md';
/** Written by Legattice beside NOTICES_FILE: the inventory every command here reads. */
export const NOTICES_DATA_FILE = 'foss/notices.json';
/** Legattice's settings for Lattice's notices; its cargo targets are the targets here too. */
export const NOTICES_CONFIG_FILE = 'foss/notices-config.json';
/** The AppImage section of the notices, written here and appended by Legattice (settings "extraSections"). */
export const APPIMAGE_NOTICES_FILE = 'foss/appimage-notices.md';
export const ADDITIONS_FILE = 'foss/notice-additions.json';
export const PRODUCT_LICENSE = 'AGPL-3.0-or-later';
const NOTICES_DATA_FORMAT = 1;
const ADDITIONS_FORMAT = 1;
const EXTRA_COMPONENTS_FILE = 'foss/extra-components.json';
/** Where `notices` looks for the Legattice clone without --legattice: beside this repository. */
const DEFAULT_LEGATTICE = path.join('..', 'legattice');
const LEGATTICE_CLI = path.join('src', 'scan', 'cli.mjs');
/** Legattice runs `cargo metadata` once per target; on a cold cache that downloads every crate. */
const LEGATTICE_TIMEOUT_MS = 20 * 60 * 1000;
/** An inventory without notice additions (tests that build one by hand). */
const NO_ADDITIONS = Object.freeze({ source: null, problems: [], unused: [] });
/** What `notices` needs before it can regenerate, in the Lattice clone, Legattice cloned beside it. */
const REGENERATE_STEPS = Object.freeze([
    'git clone https://github.com/blessia-blessini/legattice ../legattice   # once',
    'npm ci --ignore-scripts',
    'cargo fetch --locked --manifest-path src-tauri/Cargo.toml',
    'npm run foss:notices',
]);
const GENERATED_FILES = Object.freeze([APPIMAGE_NOTICES_FILE, NOTICES_FILE, NOTICES_DATA_FILE, EXPORT_NOTICES_FILE]);


//**************************************************************
// readJson
//**************************************************************
/** Reads a JSON file relative to the repository root. */
function readJson(root, rel) {
    return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}
// readJson END ************************************************


//**************************************************************
// loadTargets
//**************************************************************
/**
 * The targets Lattice ships for: `cargo.targets` of foss/notices-config.json.
 * @param {string} root repository root
 * @returns {{triple: string, label: string}[]}
 * @throws {Error} when the settings list none, or a malformed one
 */
export function loadTargets(root) {
    const targets = readJson(root, NOTICES_CONFIG_FILE).cargo?.targets;
    const ok = Array.isArray(targets) && targets.length
        && targets.every((t) => typeof t?.triple === 'string' && t.triple && typeof t.label === 'string' && t.label);
    if (!ok) throw new Error(`${NOTICES_CONFIG_FILE}: "cargo.targets" must list { "triple", "label" }`);
    return targets.map(({ triple, label }) => ({ triple, label }));
}
// loadTargets END *********************************************


//**************************************************************
// loadNoticesData
//**************************************************************
/**
 * foss/notices.json, as Legattice wrote it (format 1, Legattice's
 * docs/notices.md).
 * @param {string} root repository root
 * @returns {object}
 * @throws {Error} when it is missing or not that format
 */
export function loadNoticesData(root) {
    const file = path.join(root, NOTICES_DATA_FILE);
    if (!fs.existsSync(file)) throw new Error(`${NOTICES_DATA_FILE} not found: run "npm run foss:notices"`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data?.format !== NOTICES_DATA_FORMAT || !Array.isArray(data.components) || typeof data.texts !== 'object' || data.texts === null) {
        throw new Error(`${NOTICES_DATA_FILE}: not format ${NOTICES_DATA_FORMAT} with "components" and "texts"; run "npm run foss:notices"`);
    }
    return data;
}
// loadNoticesData END *****************************************


//**************************************************************
// collect
//**************************************************************
/**
 * The evaluated inventory, from foss/notices.json and the AppImage list.
 * Each entry: `component` (ecosystem, name, version, linkage, repository),
 * `evaluation` (pass, category, clarified, problems, expression: the
 * declared licence), `platforms`, `additions`.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.today YYYY-MM-DD (the AppImage packages' exceptions)
 * @returns {{policy: object, entries: object[], appImage: object[], notices: object, additions: {source: object|null, problems: string[], unused: string[]}}}
 */
export function collect({ root, today }) {
    const policy = loadPolicy(path.join(root, 'foss', 'policy.json'));
    const notices = loadNoticesData(root);
    const entries = notices.components.map((c) => ({
        component: { ecosystem: c.ecosystem, name: c.name, version: c.version, linkage: c.linkage, repository: c.repository },
        evaluation: { ...c.evaluation, expression: c.declared },
        platforms: c.platforms,
        additions: c.additions ?? [],
    }));
    const appImage = fs.existsSync(path.join(root, APPIMAGE_LIST_FILE))
        ? evaluateAppImageList(loadAppImageList(root), policy, today)
        : [];
    const problems = [...(notices.problems ?? [])];
    // The export topics name additions: one that is missing fails the gate
    // here, cleanly, instead of only when the export notices are written.
    try {
        selectEmbedded(notices.components, loadEmbedded(root), readJson(root, 'package-lock.json'));
    } catch (e) {
        problems.push(e.message);
    }
    return { policy, entries, appImage, notices, additions: { source: notices.additionsSource ?? null, problems, unused: notices.unusedAdditions ?? [] } };
}
// collect END *************************************************


//**************************************************************
// commandCheck
//**************************************************************
/**
 * The licence gate. Prints every failing component with its reasons.
 * Notice additions for versions no longer shipped are warnings -- in the job
 * summary and as annotations on GitHub Actions -- and with `block` (a
 * release) failures: the notices would lack what the ledger decided.
 * @param {object} inventory from `collect`
 * @param {{log: Function, warn: Function, error: Function}} [log]
 * @param {{block?: boolean, env?: Record<string, string|undefined>}} [options]
 * @returns {number} exit code
 */
export function commandCheck({ policy, entries, appImage = [], additions = NO_ADDITIONS }, log = console, { block = false, env = process.env } = {}) {
    const failures = entries.filter((e) => !e.evaluation.pass);
    const byEco = (eco) => entries.filter((e) => e.component.ecosystem === eco).length;
    log.log(`foss check: ${entries.length} components (${byEco('cargo')} cargo, ${byEco('npm')} npm, ${byEco('other')} other) from ${NOTICES_DATA_FILE}`);
    const components = [...entries.map((e) => e.component), ...appImage.map((a) => ({ ecosystem: 'debian', name: a.item.package, version: '*' }))];
    for (const warning of unusedPolicyEntries(policy, components)) {
        log.warn(`  [WARN] unused policy entry ${warning}`);
    }
    if (!block) {
        for (const line of additions.unused) {
            log.warn(`  [WARN] ${line}`);
            if (env.GITHUB_ACTIONS === 'true') log.log(annotation('warning', 'Notice addition not applied', line));
        }
        if (additions.unused.length) {
            writeStepSummary(['### Notice additions not applied', '', ...additions.unused.map((l) => `- ${escapeInline(l)}`), '',
                'A release (`foss.mjs check --block`) fails on these.'], env, log);
        }
    }
    const failed = failures.map((f) => {
        const c = f.component;
        return `${c.ecosystem}:${c.name}@${c.version} (${c.linkage}): ${f.evaluation.problems.join('; ')}`;
    });
    for (const line of failed) log.error(`  [FAIL] ${line}`);
    // REQ-LTTCE-FOS-00006: the reviewed AppImage packages are held to the policy
    // on every run, so a policy change that rejects one fails here, not on a Linux leg.
    log.log(`foss check: ${appImage.length} Linux AppImage system packages (${APPIMAGE_LIST_FILE})`);
    for (const a of appImage.filter((x) => !x.evaluation.pass)) {
        const line = `debian:${a.item.package} (shared-library): ${a.evaluation.problems.join('; ')}`;
        log.error(`  [FAIL] ${line}`);
        failed.push(line);
    }
    // REQ-LTTCE-FOS-00008: a decision made on other file content, one that adds a
    // licence the policy does not admit, or (on a release) one for a version no
    // longer shipped fails the gate too -- reported apart: it is not a component
    // outside the policy, and it is fixed by a new scan, not in foss/policy.json.
    const noticeFailed = [...additions.problems, ...(block ? additions.unused : [])];
    for (const line of noticeFailed) log.error(`  [FAIL] ${line}`);
    const asItems = (lines) => lines.map((line) => `- \`${line.replace(/`/g, "'")}\``);
    if (failed.length) {
        log.error(`foss check: ${failed.length} component(s) violate foss/policy.json`);
        writeStepSummary([
            '### Licence gate failed',
            '',
            `${failed.length} component(s) do not fit AGPL-3.0-or-later and the commercial licence:`,
            '',
            ...asItems(failed),
            '',
            'Review each licence; then record the outcome in `foss/policy.json` (a clarification with evidence, or a dated exception), or drop the dependency.',
        ], env, log);
    }
    if (noticeFailed.length) {
        log.error(`foss check: ${noticeFailed.length} notice addition(s) cannot be applied (${ADDITIONS_FILE})`);
        writeStepSummary([
            '### Notice additions cannot be applied',
            '',
            `${noticeFailed.length} decision(s) of ${ADDITIONS_FILE} do not match what is shipped:`,
            '',
            ...asItems(noticeFailed),
            '',
            `Run the Legattice scan on this tree, decide what it reopens, and copy its notice-additions.json over ${ADDITIONS_FILE}.`,
        ], env, log);
    }
    if (failed.length || noticeFailed.length) return 1;
    log.log('foss check: all components fit AGPL-3.0-or-later and the commercial licence');
    return 0;
}
// commandCheck END ********************************************


//**************************************************************
// runLegatticeNotices
//**************************************************************
/**
 * Legattice's `notices` command on this repository, called by path: Lattice
 * neither installs nor imports Legattice. Output goes to this process's.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {boolean} options.check compare instead of writing
 * @param {Function} [options.run] spawnSync, injectable for tests
 * @returns {number} Legattice's exit code; 2 when it could not run
 */
export function runLegatticeNotices({ root, legattice, check, run = spawnSync }, log = console) {
    const cli = path.join(legattice, LEGATTICE_CLI);
    if (!fs.existsSync(cli)) {
        log.error(`foss notices: Legattice not found at ${legattice}: clone it there (${REGENERATE_STEPS[0]}), or give --legattice <folder of the clone>`);
        return 2;
    }
    const args = [cli, 'notices', '--product', root, ...(check ? ['--check'] : [])];
    const result = run(process.execPath, args, { stdio: 'inherit', timeout: LEGATTICE_TIMEOUT_MS });
    if (result.error || result.status === null) {
        log.error(`foss notices: Legattice did not finish: ${result.error?.message ?? `stopped by ${result.signal}`}`);
        return 2;
    }
    return result.status;
}
// runLegatticeNotices END *************************************


//**************************************************************
// writeOrCompare
//**************************************************************
/**
 * Writes `text` to `rel`, or with `check` compares it with the committed
 * file (CRLF checkouts count as equal).
 * @returns {boolean} true when written or up to date
 */
function writeOrCompare(root, rel, text, check, log) {
    const file = path.join(root, rel);
    if (!check) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, text);
        log.log(`foss notices: wrote ${rel} (${Buffer.byteLength(text)} bytes)`);
        return true;
    }
    const committed = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
    if (committed === text) {
        log.log(`foss notices: ${rel} is up to date`);
        return true;
    }
    log.error(`foss notices: ${rel} is ${committed === null ? 'missing' : 'out of date'}; run "npm run foss:notices" and commit ${GENERATED_FILES.join(', ')}`);
    return false;
}
// writeOrCompare END ******************************************


//**************************************************************
// commandNotices
//**************************************************************
/**
 * Writes, or with `check` compares, in this order: the AppImage section
 * (an input of Legattice's notices), THIRD-PARTY-NOTICES.md and
 * foss/notices.json (by Legattice), and the export notices (from
 * foss/notices.json). Every step runs, so one run reports every stale file.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.today YYYY-MM-DD
 * @param {string} options.legattice folder of the Legattice clone
 * @param {boolean} options.check
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @param {Record<string, string|undefined>} [options.env]
 * @returns {number} exit code
 */
export function commandNotices({ root, today, legattice, check, run, env = process.env }, log = console) {
    const policy = loadPolicy(path.join(root, 'foss', 'policy.json'));
    const appImage = evaluateAppImageList(loadAppImageList(root), policy, today);
    let ok = writeOrCompare(root, APPIMAGE_NOTICES_FILE, renderAppImageSection(appImage).join('\n') + '\n', check, log);

    const legatticeExit = runLegatticeNotices({ root, legattice, check, run }, log);
    if (legatticeExit === 2) return 2;
    ok = legatticeExit === 0 && ok;

    // The export notices cannot be made from a foss/notices.json that lacks a
    // package the export copies (a new one, not yet regenerated): reported like
    // a stale file, with the same instructions, and nothing is written.
    let exportProblem = null;
    try {
        const data = loadNoticesData(root);
        const exportText = renderExportNotices(selectEmbedded(data.components, loadEmbedded(root), readJson(root, 'package-lock.json')), data.texts);
        ok = writeOrCompare(root, EXPORT_NOTICES_FILE, exportText, check, log) && ok;
    } catch (e) {
        exportProblem = `${EXPORT_NOTICES_FILE}: ${e.message}`;
        log.error(`foss notices: ${exportProblem}`);
        ok = false;
    }
    if (ok) return 0;
    // A dependency update (Dependabot's included) changes what must be noticed;
    // the run page says how to bring the generated files up to date.
    writeStepSummary([
        '### Third-party notices are out of date',
        '',
        ...(exportProblem ? [`${escapeInline(exportProblem)}`, ''] : []),
        'A dependency change alters what Lattice must ship as notices. In PowerShell 7 (any terminal works), in your Lattice clone, on this branch:',
        '',
        '```sh',
        ...REGENERATE_STEPS,
        '```',
        '',
        `and commit ${GENERATED_FILES.map((rel) => `\`${rel}\``).join(', ')}.`,
    ], env, log);
    return 1;
}
// commandNotices END ******************************************


//**************************************************************
// writeStepSummary
//**************************************************************
/**
 * Appends Markdown to the GitHub Actions job summary, so a failing gate says
 * on the run page what to do. Does nothing outside Actions (no
 * GITHUB_STEP_SUMMARY). The summary only explains: failing to write it is a
 * warning and never changes the outcome of the check that called it.
 * @param {string[]} lines Markdown
 * @param {Record<string, string|undefined>} [env]
 * @param {{warn: Function}} [log]
 */
export function writeStepSummary(lines, env = process.env, log = console) {
    if (!env.GITHUB_STEP_SUMMARY) return;
    try {
        fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n\n`);
    } catch (e) {
        log.warn(`  [WARN] cannot write the job summary: ${e.message}`);
    }
}
// writeStepSummary END ****************************************


//**************************************************************
// commandSbom
//**************************************************************
/**
 * Writes lattice-<label>.cdx.json per target into outDir.
 * @returns {number} exit code
 */
export function commandSbom({ entries }, { root, targets, outDir }, log = console) {
    const pkg = readJson(root, 'package.json');
    fs.mkdirSync(outDir, { recursive: true });
    for (const target of targets) {
        const onTarget = entries.filter((e) => e.platforms.includes(target.label));
        const bom = buildSbom({ product: { name: 'lattice', version: pkg.version, license: PRODUCT_LICENSE }, target, entries: onTarget });
        const file = path.join(outDir, `lattice-${target.label}.cdx.json`);
        fs.writeFileSync(file, JSON.stringify(bom, null, 2) + '\n');
        log.log(`foss sbom: ${path.basename(file)} (${onTarget.length} components)`);
    }
    return 0;
}
// commandSbom END *********************************************


//**************************************************************
// commandAppImage
//**************************************************************
/**
 * REQ-LTTCE-FOS-00006 — checks a built AppImage on the Linux machine that
 * built it against foss/appimage-packages.json and the AppImage parts of
 * foss/extra-components.json, and writes lattice-<label>-appimage.cdx.json
 * (the exact package versions) into outDir.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.appImage the AppImage file (its runtime is checked)
 * @param {string} options.appRoot the same AppImage, unpacked (squashfs-root)
 * @param {string} options.label target label (linux-x64 | linux-arm64)
 * @param {string} options.outDir
 * @param {string} options.today YYYY-MM-DD
 * @param {object} [options.probes] {owners, versions} injectable for tests
 * @returns {number} exit code
 */
export function commandAppImage({ root, appImage, appRoot, label, outDir, today, probes = {} }, log = console) {
    const policy = loadPolicy(path.join(root, 'foss', 'policy.json'));
    const list = loadAppImageList(root);
    const globs = loadAppImageFiles(root);
    const bundler = bundlerParts(readJson(root, EXTRA_COMPONENTS_FILE).components);
    const runtimeCommit = readRuntimeCommit(appImage);
    const { problems, warnings, entries } = inventoryAppImage({ root: appRoot, label, list, globs, bundler, runtimeCommit, policy, today, ...probes });
    const files = entries.reduce((n, e) => n + e.component.files.length, 0);
    log.log(`foss appimage: ${entries.length} packages, ${files} of their files in the ${label} AppImage; runtime type2-runtime ${runtimeCommit ?? 'unknown'}`);
    for (const w of warnings) log.warn(`  [WARN] ${w}`);
    for (const p of problems) log.error(`  [FAIL] ${p}`);

    const pkg = readJson(root, 'package.json');
    const target = loadTargets(root).find((t) => t.label === label);
    const bom = buildSbom({ product: { name: 'lattice', version: pkg.version, license: PRODUCT_LICENSE }, target, entries });
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, `lattice-${label}-appimage.cdx.json`);
    fs.writeFileSync(file, JSON.stringify(bom, null, 2) + '\n');
    log.log(`foss appimage: wrote ${path.basename(file)}`);

    if (problems.length) {
        log.error(`foss appimage: ${problems.length} problem(s); fix ${APPIMAGE_LIST_FILE} or the build`);
        return 1;
    }
    return 0;
}
// commandAppImage END *****************************************


//**************************************************************
// commandAudit
//**************************************************************
/**
 * REQ-LTTCE-FOS-00007 — `npm audit` and `cargo audit` against the shipped
 * components of the inventory and foss/advisory-exceptions.json. Without
 * `block` it only reports (job summary, and annotations on GitHub Actions);
 * with `block` (a release) a vulnerable shipped component without a valid
 * exception fails, and so does a tool that could not audit.
 * @param {{entries: object[]}} inventory from `collect`, every target
 * @param {object} options
 * @param {string} options.root repository root
 * @param {boolean} options.block release mode
 * @param {string} options.today YYYY-MM-DD
 * @param {Record<string, string|undefined>} [options.env]
 * @param {{npm: Function, cargo: Function}} [options.runners] injectable for tests
 * @returns {Promise<number>} exit code
 */
export async function commandAudit({ entries }, { root, block, today, env = process.env, runners = { npm: runNpmAudit, cargo: runCargoAudit } }, log = console) {
    const exceptions = loadAdvisoryExceptions(root);
    const lock = readJson(root, 'package-lock.json');
    const findings = [];
    const errors = [];
    const sources = [
        async () => parseNpmAudit(await runners.npm(root), lock),
        async () => parseCargoAudit(await runners.cargo(root)),
    ];
    for (const source of sources) {
        try {
            findings.push(...await source());
        } catch (e) {
            errors.push(e.message);
        }
    }
    const { findings: evaluated, unused } = evaluateFindings({ findings, shipped: entries.map((e) => e.component), exceptions, today });
    const of = (status) => evaluated.filter((f) => f.status === status);
    const blocking = of('blocking');
    log.log(`foss audit: ${blocking.length} blocking, ${of('excepted').length} excepted, ${of('development').length} development only, `
        + `${of('informational').length} informational${block ? '' : ' (report only, no --block)'}`);

    // A finding that would block a release is an error on a release and a
    // warning anywhere else; on Actions it is also annotated, so a green pull
    // request check still shows it.
    const [level, tag, write] = block ? ['error', 'FAIL', log.error] : ['warning', 'WARN', log.warn];
    const actions = env.GITHUB_ACTIONS === 'true';
    for (const f of blocking) {
        write(`  [${tag}] ${findingLabel(f)}${f.note ? ` — ${f.note}` : ''}`);
        if (actions) log.log(annotation(level, 'Vulnerable shipped component', findingLabel(f)));
    }
    for (const e of errors) {
        write(`  [${tag}] not audited: ${e}`);
        if (actions) log.log(annotation(level, 'Vulnerability audit incomplete', e));
    }
    for (const f of evaluated.filter((x) => x.status !== 'blocking')) log.log(`  [${f.status.toUpperCase()}] ${findingLabel(f)}`);
    for (const e of unused) log.warn(`  [WARN] unused advisory exception ${e.ecosystem}:${e.package} ${e.advisory}`);

    const summary = renderAuditSummary({ findings: evaluated, unused, errors, block });
    if (summary.length) writeStepSummary(summary, env, log);
    if (!block) return 0;
    if (blocking.length) {
        log.error(`foss audit: ${blocking.length} vulnerable shipped component(s); a release is blocked`);
        return 1;
    }
    return errors.length ? 2 : 0;
}
// commandAudit END ********************************************


//**************************************************************
// writeOutputs
//**************************************************************
/** Appends key=value lines to GITHUB_OUTPUT (job outputs); nothing outside Actions. */
function writeOutputs(values, env) {
    if (!env.GITHUB_OUTPUT) return;
    fs.appendFileSync(env.GITHUB_OUTPUT, Object.entries(values).map(([k, v]) => `${k}=${v}\n`).join(''));
}
// writeOutputs END ********************************************


//**************************************************************
// commandReleasePlan
//**************************************************************
/**
 * REQ-LTTCE-FOS-00009 — what kind of build this is (release, candidate or
 * build) and which licence check it runs (licenceCheckPlan): the repository
 * variable LEGATTICE_URL and the form's USE_LEGATTICE and ForceDeepScan,
 * passed in as env.LEGATTICE_URL, env.USE_LEGATTICE, env.FORCE_DEEP_SCAN.
 * Writes the job outputs `kind`, `use_legattice` and `deep`, and the job
 * summary -- in bold when a tag switched Legattice on.
 * @param {object} options
 * @param {string} options.ref the build's git ref (github.ref)
 * @param {Record<string, string|undefined>} [options.env]
 * @returns {number} exit code: 0, or 2 (no outputs) when LEGATTICE_URL is
 *   wrong, or empty while Legattice is to be used
 */
export function commandReleasePlan({ ref, env = process.env }, log = console) {
    const kind = releaseKind(ref);
    const plan = licenceCheckPlan({ kind, url: env.LEGATTICE_URL, useLegattice: env.USE_LEGATTICE, forceDeepScan: env.FORCE_DEEP_SCAN });
    if (plan.error) {
        log.error(`foss release-plan: ${plan.error}`);
        writeStepSummary(['### Release plan', '', `**Stopped**: ${escapeInline(plan.error)}.`], env, log);
        return 2;
    }
    let check = 'lightweight (no Legattice)';
    if (plan.useLegattice) check = plan.deep ? 'Legattice, deep: everything scanned again' : 'Legattice, optimal: earlier scan results used';
    const publish = {
        release: 'published only if the release gate passes after the builds',
        candidate: 'never published',
        build: 'never published',
    }[kind];
    const lines = ['### Release plan', '', `Kind: **${kind}** (${escapeInline(ref)}), ${publish}. Licence check: **${check}**.`];
    if (plan.tagOverride) lines.push('', `**Legattice is used because this is a tag build (${escapeInline(ref)}); USE_LEGATTICE was not ticked.**`);
    if (plan.forceIgnored) {
        log.log('::warning title=ForceDeepScan ignored::ForceDeepScan was ticked, but USE_LEGATTICE was not: the lightweight check runs');
        lines.push('', 'ForceDeepScan was ticked but is ignored: USE_LEGATTICE was not.');
    }
    log.log(`foss release-plan: kind ${kind}, use_legattice ${plan.useLegattice}, deep ${plan.deep}`);
    writeOutputs({ kind, use_legattice: String(plan.useLegattice), deep: String(plan.deep) }, env);
    writeStepSummary(lines, env, log);
    return 0;
}
// commandReleasePlan END **************************************


//**************************************************************
// commandReleaseGate
//**************************************************************
/**
 * REQ-LTTCE-FOS-00009 — after the builds and the licence check: may this
 * build be published? Reads the job results from the environment (KIND,
 * USE_LEGATTICE, BUILD_RESULT, MSIX_RESULT, LIGHT_RESULT, SCAN_RESULT,
 * NOTICES_RESULT, NOTICES_CHANGED) and writes every reason, with what to
 * correct, into the job summary (gateReasons).
 * @param {{env?: Record<string, string|undefined>}} options
 * @returns {number} exit code: 1 when a release is blocked; else 0 (a
 *   candidate or a build only reports)
 */
export function commandReleaseGate({ env = process.env } = {}, log = console) {
    const kind = KINDS.includes(env.KIND) ? env.KIND : null;
    if (kind === null) throw new Error(`KIND must be one of ${KINDS.join(', ')}, not "${env.KIND ?? ''}"`);
    const reasons = gateReasons({
        kind,
        useLegattice: env.USE_LEGATTICE === 'true',
        results: {
            build: env.BUILD_RESULT, msix: env.MSIX_RESULT, light: env.LIGHT_RESULT, scan: env.SCAN_RESULT, notices: env.NOTICES_RESULT,
        },
        changed: env.NOTICES_CHANGED,
    });
    const blocked = kind === 'release' && reasons.length > 0;
    const lines = ['### Release gate', ''];
    if (reasons.length === 0) {
        lines.push(kind === 'release' ? 'Nothing blocks the publication.' : `Nothing to report (a ${kind} is never published).`);
    } else {
        lines.push(blocked
            ? '**Publication blocked.** The build itself is complete; its installers are kept as artifacts. To correct:'
            : `Reported only (a ${kind} is never published):`, '');
        for (const r of reasons) lines.push(`- ${escapeInline(r.what)} — ${escapeInline(r.fix)}`);
        // The end of the build's summary: what to run, where, with this run's values.
        const sheet = gateCheatSheet({ reasons, run: env.GITHUB_RUN_ID, repository: env.GITHUB_REPOSITORY, sha: env.GITHUB_SHA });
        if (sheet.length) lines.push('', ...sheet);
    }
    for (const r of reasons) {
        const level = blocked ? 'error' : 'warning';
        log.log(`::${level} title=${blocked ? 'Publication blocked' : 'Release gate'}::${r.what} -- ${r.fix}`);
    }
    log.log(`foss release-gate: kind ${kind}, ${reasons.length} reason(s), ${blocked ? 'publication blocked' : 'not blocked'}`);
    writeStepSummary(lines, env, log);
    return blocked ? 1 : 0;
}
// commandReleaseGate END **************************************


//**************************************************************
// readAdditionsFile
//**************************************************************
/**
 * A notice-additions.json (Legattice's format 1). Only its shape is checked:
 * it is compared here, and Legattice checks its content when it writes the
 * notices.
 * @param {string} file
 * @returns {{additions: object[]}|null} null when there is no file
 * @throws {Error} when it is not that format
 */
export function readAdditionsFile(file) {
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data?.format !== ADDITIONS_FORMAT || !Array.isArray(data.additions) || !data.additions.every((a) => typeof a?.topic === 'string')) {
        throw new Error(`${file}: not a notice-additions.json of format ${ADDITIONS_FORMAT} (a list "additions", each with its "topic")`);
    }
    return data;
}
// readAdditionsFile END ***************************************


//**************************************************************
// commandCompareAdditions
//**************************************************************
/**
 * REQ-LTTCE-FOS-00009 — does the Legattice scan's notice-additions file say
 * something else than the committed foss/notice-additions.json (ignoring
 * `source`)? Writes the job output `changed` (true/false) and lists the
 * differing topics; the release gate then blocks a release, and the build
 * opens a pull request into dev with the scan's files.
 * @param {{root: string, fresh: string, env?: Record<string, string|undefined>}} options
 * @returns {number} exit code: 0 (the answer is in the output)
 */
export function commandCompareAdditions({ root, fresh, env = process.env }, log = console) {
    const committed = readAdditionsFile(path.join(root, ADDITIONS_FILE)) ?? { additions: [] };
    const scanned = readAdditionsFile(fresh);
    if (!scanned) throw new Error(`${fresh} not found`);
    const diff = additionsDifference(committed, scanned);
    writeOutputs({ changed: String(!diff.equal) }, env);
    if (diff.equal) {
        log.log(`foss compare-additions: the scan adds what ${ADDITIONS_FILE} says (${committed.additions.length} additions)`);
        return 0;
    }
    const lines = [
        ...diff.added.map((t) => `new: ${t}`),
        ...diff.removed.map((t) => `gone: ${t}`),
        ...diff.changed.map((t) => `changed: ${t}`),
    ];
    for (const l of lines) log.log(`  ${l}`);
    log.log(`foss compare-additions: the scan's notice additions differ from ${ADDITIONS_FILE}`);
    writeStepSummary([
        '### Notice additions changed',
        '',
        `This scan adds other notices than the committed ${ADDITIONS_FILE}:`,
        '',
        ...lines.map((l) => `- ${escapeInline(l)}`),
    ], env, log);
    return 0;
}
// commandCompareAdditions END *********************************


//**************************************************************
// parseArgs
//**************************************************************
/**
 * @param {string[]} argv arguments after the script name
 * @param {{triple: string, label: string}[]} [targets] every target (loadTargets); only sbom uses them
 * @returns {{command: string, check: boolean, block: boolean, outDir: string|null, legattice: string|null, targets: object[]}}
 * @throws {Error} on unknown commands, options or targets
 */
export function parseArgs(argv, targets = []) {
    const [command, ...rest] = argv;
    if (!['check', 'notices', 'sbom', 'appimage', 'audit', 'release-plan', 'release-gate', 'compare-additions'].includes(command)) {
        throw new Error(`unknown command "${command ?? ''}" (check [--block] | notices [--check] [--legattice <dir>] | sbom --out-dir <dir> [--targets <triple,...>] | appimage --appimage <file> --root <dir> --target <label> --out-dir <dir> | audit [--block] | release-plan --ref <ref> | release-gate | compare-additions --fresh <file>)`);
    }
    const opts = { command, check: false, block: false, outDir: null, appImage: null, appRoot: null, label: null, ref: null, fresh: null, legattice: null, targets: [...targets] };
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '--check' && command === 'notices') opts.check = true;
        else if (a === '--legattice' && command === 'notices' && rest[i + 1]) opts.legattice = rest[++i];
        else if (a === '--block' && (command === 'audit' || command === 'check')) opts.block = true;
        else if (a === '--out-dir' && (command === 'sbom' || command === 'appimage') && rest[i + 1]) opts.outDir = rest[++i];
        else if (a === '--appimage' && command === 'appimage' && rest[i + 1]) opts.appImage = rest[++i];
        else if (a === '--root' && command === 'appimage' && rest[i + 1]) opts.appRoot = rest[++i];
        else if (a === '--target' && command === 'appimage' && rest[i + 1]) opts.label = rest[++i];
        else if (a === '--ref' && command === 'release-plan' && rest[i + 1] !== undefined) opts.ref = rest[++i];
        else if (a === '--fresh' && command === 'compare-additions' && rest[i + 1]) opts.fresh = rest[++i];
        // Only the SBOMs are per target; everything else covers every target
        // (a partial audit would call a component shipped elsewhere "development only").
        else if (a === '--targets' && command === 'sbom' && rest[i + 1]) {
            const wanted = rest[++i].split(',');
            const unknown = wanted.filter((w) => !targets.some((t) => t.triple === w));
            if (unknown.length) throw new Error(`unknown target(s): ${unknown.join(', ')}`);
            opts.targets = targets.filter((t) => wanted.includes(t.triple));
        } else throw new Error(`unexpected argument "${a}"`);
    }
    if (command === 'sbom' && !opts.outDir) throw new Error('sbom needs --out-dir <dir>');
    if (command === 'release-plan' && opts.ref === null) throw new Error('release-plan needs --ref <ref> (the github.ref of the build)');
    if (command === 'compare-additions' && !opts.fresh) throw new Error('compare-additions needs --fresh <notice-additions.json>');
    if (command === 'appimage') {
        if (!opts.appImage || !opts.appRoot || !opts.outDir || !opts.label) throw new Error('appimage needs --appimage <file> --root <dir> --target <label> --out-dir <dir>');
        if (!Object.hasOwn(APPIMAGE_TARGETS, opts.label)) throw new Error(`no AppImage for target "${opts.label}" (known: ${Object.keys(APPIMAGE_TARGETS).join(', ')})`);
    }
    return opts;
}
// parseArgs END ***********************************************


//**************************************************************
// main
//**************************************************************
/** Runs one command; returns the exit code. */
export async function main(argv, { root = ROOT, today = new Date().toISOString().slice(0, 10) } = {}) {
    let opts;
    try {
        // Only sbom is per target. The other commands must not read foss/: the
        // release plan and the release gate run in jobs that check out scripts/foss/ alone.
        opts = parseArgs(argv, argv[0] === 'sbom' ? loadTargets(root) : []);
    } catch (e) {
        console.error(`foss: ${e.message}`);
        return 2;
    }
    // The release plan, the release gate and the additions comparison need no
    // inventory either: they run in the build's setup job, after the builds and
    // after the scan (REQ-LTTCE-FOS-00009).
    try {
        if (opts.command === 'release-plan') return commandReleasePlan({ ref: opts.ref });
        if (opts.command === 'release-gate') return commandReleaseGate();
        if (opts.command === 'compare-additions') return commandCompareAdditions({ root, fresh: path.resolve(opts.fresh) });
        // The AppImage check needs no inventory: it runs on a Linux build leg
        // after the bundle exists, against the reviewed list alone.
        if (opts.command === 'appimage') {
            return commandAppImage({ root, appImage: path.resolve(opts.appImage), appRoot: path.resolve(opts.appRoot), label: opts.label, outDir: path.resolve(opts.outDir), today });
        }
        // notices makes the inventory the other commands read.
        if (opts.command === 'notices') {
            // --legattice is relative to where the command runs, like every path argument here.
            const legattice = opts.legattice ? path.resolve(opts.legattice) : path.resolve(root, DEFAULT_LEGATTICE);
            return commandNotices({ root, today, legattice, check: opts.check });
        }
    } catch (e) {
        console.error(`foss ${opts.command}: ${e.message}`);
        return 2;
    }
    let inventory;
    try {
        inventory = collect({ root, today });
    } catch (e) {
        console.error(`foss: cannot read the inventory: ${e.message}`);
        return 2;
    }
    if (opts.command === 'check') return commandCheck(inventory, console, { block: opts.block });
    try {
        if (opts.command === 'audit') return await commandAudit(inventory, { root, block: opts.block, today });
        return commandSbom(inventory, { root, targets: opts.targets, outDir: path.resolve(opts.outDir) });
    } catch (e) {
        console.error(`foss ${opts.command}: ${e.message}`);
        return 2;
    }
}
// main END ****************************************************


if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}

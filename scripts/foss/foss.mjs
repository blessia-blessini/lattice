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
/// keeps no copy of that logic; it calls Legattice by path (`notices`, `gate`, `sbom`, `release-files`,
/// `audit`, `compare-additions`).
///
///   node scripts/foss/foss.mjs check [--block] [--legattice D]
///                                               Legattice's licence gate over foss/notices.json and
///                                               the AppImage list (REQ-LTTCE-FOS-00004); --block
///                                               (a release) also fails on notice additions for
///                                               versions no longer shipped (REQ-LTTCE-FOS-00008)
///   node scripts/foss/foss.mjs notices [--legattice D]
///                                               write THIRD-PARTY-NOTICES.md and foss/notices.json with
///                                               Legattice (the clone at D, default ../legattice;
///                                               REQ-LTTCE-FOS-00002), and the export notices
///                                               (settings "embedded", REQ-LTTCE-FOS-00005)
///   node scripts/foss/foss.mjs notices --check  the same, comparing: fail if a committed file is stale
///   node scripts/foss/foss.mjs sbom --out-dir D [--targets T,...] [--legattice D]
///                                               one CycloneDX SBOM per target, by Legattice, with the
///                                               ledger's decisions (REQ-LTTCE-FOS-00002)
///   node scripts/foss/foss.mjs release-files --out-dir D [--targets T,...] [--include F,...] [--legattice D]
///                                               what a release attaches, by Legattice: lattice_<version>_sbom.zip
///                                               (every target's SBOM plus the CycloneDX files --include names,
///                                               the AppImage SBOMs) and a copy of THIRD-PARTY-NOTICES.md
///                                               (REQ-LTTCE-FOS-00002)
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
///   node scripts/foss/foss.mjs compare-additions --fresh <file> [--legattice D]
///                                               whether a scan's notice additions differ from
///                                               foss/notice-additions.json, by Legattice (job output
///                                               changed; REQ-LTTCE-FOS-00009)
///   node scripts/foss/foss.mjs audit [--block] [--legattice D]
///                                               runs npm audit + cargo audit; Legattice sorts their
///                                               findings against the shipped components and
///                                               foss/advisory-exceptions.json (REQ-LTTCE-FOS-00007);
///                                               reports only, unless --block
///
/// Option for sbom and release-files: --targets <triple,...> limits the SBOMs to those targets
/// (the default is every target of foss/notices-config.json).
///
/// notices needs what Legattice reads: cargo on PATH and the installed npm
/// packages (`npm ci --ignore-scripts`); audit also needs cargo-audit on PATH
/// and network access; appimage needs dpkg and the packages the AppImage was
/// built from. check, sbom, release-files and audit (with the Legattice clone) read the committed foss/notices.json.
/// No npm dependencies of its own.
///
/// Exit codes: 0 ok, 1 policy failure, stale notices or (with --block) a vulnerable
/// shipped component or a tool that could not audit, 2 usage or environment error
/// (Legattice missing or not finishing).

import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
    APPIMAGE_LIST_FILE, APPIMAGE_TARGETS, bundlerParts, inventoryAppImage, loadAppImageFiles, loadAppImageList, readRuntimeCommit,
} from './appimage.mjs';
import { writeAuditReports } from './audit.mjs';
import { buildSbom } from './cyclonedx.mjs';
import { escapeInline } from './markdown.mjs';
import { gateCheatSheet, gateReasons, KINDS, licenceCheckPlan, releaseKind } from './release-plan.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const NOTICES_FILE = 'THIRD-PARTY-NOTICES.md';
/** Written by Legattice beside NOTICES_FILE: the inventory every command here reads. */
export const NOTICES_DATA_FILE = 'foss/notices.json';
/** Legattice's settings for Lattice's notices; its cargo targets are the targets here too. */
export const NOTICES_CONFIG_FILE = 'foss/notices-config.json';
export const PRODUCT_LICENSE = 'AGPL-3.0-or-later';
const NOTICES_DATA_FORMAT = 1;
const EXTRA_COMPONENTS_FILE = 'foss/extra-components.json';
/** Where `notices` looks for the Legattice clone without --legattice: beside this repository. */
const DEFAULT_LEGATTICE = path.join('..', 'legattice');
const LEGATTICE_CLI = path.join('src', 'scan', 'cli.mjs');
const LEGATTICE_REPOSITORY = 'https://github.com/blessia-blessini/legattice';
/** Legattice runs `cargo metadata` once per target; on a cold cache that downloads every crate. */
const LEGATTICE_TIMEOUT_MS = 20 * 60 * 1000;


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
// systemEvaluations
//**************************************************************
/**
 * Legattice's policy result for each AppImage system package, by package
 * name (`systemPackages` of foss/notices.json; empty when it has none).
 * @param {object} notices foss/notices.json
 * @returns {Map<string, object>}
 */
export function systemEvaluations(notices) {
    return new Map((notices.systemPackages ?? []).map((p) => [p.name, p.evaluation]));
}
// systemEvaluations END ***************************************


//**************************************************************
// commandCheck
//**************************************************************
/**
 * The licence gate: Legattice's `gate` command on this repository
 * (REQ-LTTCE-FOS-00004, -00006, -00008; Legattice LGT-REQ-19). It reads
 * foss/notices.json and the AppImage list, writes the run page's summary,
 * and with `block` (a release) also fails on notice additions for versions
 * no longer shipped.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {boolean} [options.block]
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {number} exit code: 0 passed, 1 failed, 2 Legattice could not run
 */
export function commandCheck({ root, legattice, block = false, run }, log = console) {
    return runLegattice({ root, legattice, args: ['gate', '--product', root, ...(block ? ['--block'] : [])], run }, log);
}
// commandCheck END ********************************************


//**************************************************************
// runLegattice
//**************************************************************
/**
 * One Legattice command (`notices`, `gate`, `sbom`, `release-files`, `audit`, `compare-additions`) on this repository, called by
 * path: Lattice neither installs nor imports Legattice. Output goes to this
 * process's.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {string[]} options.args the command and its options
 * @param {Function} [options.run] spawnSync, injectable for tests
 * @returns {number} Legattice's exit code; 2 when it could not run
 */
export function runLegattice({ root, legattice, args, run = spawnSync }, log = console) {
    const cli = path.join(legattice, LEGATTICE_CLI);
    if (!fs.existsSync(cli)) {
        log.error(`foss ${args[0]}: Legattice not found at ${legattice}: clone it there (git clone ${LEGATTICE_REPOSITORY} ${path.relative(root, legattice) || '.'}), or give --legattice <folder of the clone>`);
        return 2;
    }
    const result = run(process.execPath, [cli, ...args], { stdio: 'inherit', timeout: LEGATTICE_TIMEOUT_MS });
    if (result.error || result.status === null) {
        log.error(`foss ${args[0]}: Legattice did not finish: ${result.error?.message ?? `stopped by ${result.signal}`}`);
        return 2;
    }
    return result.status;
}
// runLegattice END ********************************************


//**************************************************************
// commandNotices
//**************************************************************
/**
 * Writes, or with `check` compares, everything Legattice makes from
 * foss/notices-config.json (REQ-LTTCE-FOS-00002, -00005): THIRD-PARTY-NOTICES.md,
 * foss/notices.json (with the AppImage section, settings "systemPackages") and
 * the export notices (settings "embedded"). Legattice's job summary says, for
 * stale files, which commands remake them (settings "regenerate").
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {boolean} options.check
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {number} exit code: 0 done, 1 failed or out of date, 2 Legattice could not run
 */
export function commandNotices({ root, legattice, check, run }, log = console) {
    return runLegattice({ root, legattice, args: ['notices', '--product', root, ...(check ? ['--check'] : [])], run }, log);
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
 * REQ-LTTCE-FOS-00002 — lattice-<label>.cdx.json per target into outDir,
 * written by Legattice's `sbom` from foss/notices.json, with the ledger's
 * decisions (Legattice's docs/notices.md, 6).
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {string} options.outDir
 * @param {string|null} options.targets comma-separated triples, or null for every target
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {number} exit code: 0 done, 1 failed, 2 Legattice could not run
 */
export function commandSbom({ root, legattice, outDir, targets, run }, log = console) {
    const args = ['sbom', '--product', root, '--out-dir', outDir, ...(targets ? ['--targets', targets] : [])];
    return runLegattice({ root, legattice, args, run }, log);
}
// commandSbom END *********************************************


//**************************************************************
// commandReleaseFiles
//**************************************************************
/**
 * REQ-LTTCE-FOS-00002 — what a release attaches, into outDir, written by
 * Legattice's `release-files` (Legattice's docs/notices.md, 6.1):
 * lattice_<version>_sbom.zip with one SBOM per target plus the CycloneDX
 * files `include` names (the AppImage SBOMs), and a copy of
 * THIRD-PARTY-NOTICES.md. The version is package.json's.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {string} options.outDir
 * @param {string|null} options.targets comma-separated triples, or null for every target
 * @param {string[]} options.include absolute paths of CycloneDX files to add; may be empty
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {number} exit code: 0 done, 1 failed, 2 Legattice could not run or refused the input
 */
export function commandReleaseFiles({ root, legattice, outDir, targets, include, run }, log = console) {
    const args = ['release-files', '--product', root, '--out-dir', outDir,
        ...(targets ? ['--targets', targets] : []),
        ...(include.length ? ['--include', include.join(',')] : [])];
    return runLegattice({ root, legattice, args, run }, log);
}
// commandReleaseFiles END *************************************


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
 * @param {object} [options.probes] {owners, versions} injectable for tests
 * @returns {number} exit code
 */
export function commandAppImage({ root, appImage, appRoot, label, outDir, probes = {} }, log = console) {
    const evaluations = systemEvaluations(loadNoticesData(root));
    const list = loadAppImageList(root);
    const globs = loadAppImageFiles(root);
    const bundler = bundlerParts(readJson(root, EXTRA_COMPONENTS_FILE).components);
    const runtimeCommit = readRuntimeCommit(appImage);
    const { problems, warnings, entries } = inventoryAppImage({ root: appRoot, label, list, globs, bundler, runtimeCommit, evaluations, ...probes });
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
 * REQ-LTTCE-FOS-00007 — runs `npm audit` and `cargo audit`, then Legattice's
 * `audit` over their reports, foss/notices.json and the exceptions the
 * settings name (foss/advisory-exceptions.json). Without `block` it only
 * reports (job summary, annotations); with `block` (a release) a vulnerable
 * shipped component without a valid exception fails, and so does a tool
 * that could not report.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {boolean} options.block release mode
 * @param {Function} [options.exec] execFile for the tools, injectable for tests
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {Promise<number>} exit code: 0 done, 1 failed, 2 Legattice could not run
 */
export async function commandAudit({ root, legattice, block, exec, run }, log = console) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lattice-audit-'));
    try {
        const { args, errors } = await writeAuditReports({ root, dir, exec });
        for (const e of errors) log.warn(`  [WARN] ${e}`);
        return runLegattice({ root, legattice, args: ['audit', '--product', root, ...args, ...(block ? ['--block'] : [])], run }, log);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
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
// commandCompareAdditions
//**************************************************************
/**
 * REQ-LTTCE-FOS-00009 — does the Legattice scan's notice-additions file say
 * something else than the committed foss/notice-additions.json? Legattice's
 * `compare-additions` answers by content (its docs/notices.md, 4.4): the job
 * output `changed` (true/false), the differing topics and a summary section.
 * The release gate then blocks a release, and the build opens a pull request
 * into dev with the scan's files.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.legattice folder of the Legattice clone
 * @param {string} options.fresh the scan's notice-additions.json
 * @param {Function} [options.run] spawnSync for Legattice, injectable for tests
 * @returns {number} exit code: 0 (the answer is in the output), 1 a bad file, 2 Legattice could not run
 */
export function commandCompareAdditions({ root, legattice, fresh, run }, log = console) {
    return runLegattice({ root, legattice, args: ['compare-additions', '--product', root, '--scanned', fresh], run }, log);
}
// commandCompareAdditions END *********************************


//**************************************************************
// parseArgs
//**************************************************************
/**
 * @param {string[]} argv arguments after the script name
 * @returns {{command: string, check: boolean, block: boolean, outDir: string|null, legattice: string|null, targets: string|null, include: string[]}}
 * @throws {Error} on unknown commands or options
 */
export function parseArgs(argv) {
    const [command, ...rest] = argv;
    if (!['check', 'notices', 'sbom', 'release-files', 'appimage', 'audit', 'release-plan', 'release-gate', 'compare-additions'].includes(command)) {
        throw new Error(`unknown command "${command ?? ''}" (check [--block] [--legattice <dir>] | notices [--check] [--legattice <dir>] | sbom --out-dir <dir> [--targets <triple,...>] [--legattice <dir>] | release-files --out-dir <dir> [--targets <triple,...>] [--include <file,...>] [--legattice <dir>] | appimage --appimage <file> --root <dir> --target <label> --out-dir <dir> | audit [--block] [--legattice <dir>] | release-plan --ref <ref> | release-gate | compare-additions --fresh <file> [--legattice <dir>])`);
    }
    const opts = { command, check: false, block: false, outDir: null, appImage: null, appRoot: null, label: null, ref: null, fresh: null, legattice: null, targets: null, include: [] };
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '--check' && command === 'notices') opts.check = true;
        else if (a === '--legattice' && ['notices', 'check', 'sbom', 'release-files', 'audit', 'compare-additions'].includes(command) && rest[i + 1]) opts.legattice = rest[++i];
        else if (a === '--block' && (command === 'audit' || command === 'check')) opts.block = true;
        else if (a === '--out-dir' && ['sbom', 'release-files', 'appimage'].includes(command) && rest[i + 1]) opts.outDir = rest[++i];
        else if (a === '--appimage' && command === 'appimage' && rest[i + 1]) opts.appImage = rest[++i];
        else if (a === '--root' && command === 'appimage' && rest[i + 1]) opts.appRoot = rest[++i];
        else if (a === '--target' && command === 'appimage' && rest[i + 1]) opts.label = rest[++i];
        else if (a === '--ref' && command === 'release-plan' && rest[i + 1] !== undefined) opts.ref = rest[++i];
        else if (a === '--fresh' && command === 'compare-additions' && rest[i + 1]) opts.fresh = rest[++i];
        // Only the SBOMs are per target; everything else covers every target
        // (a partial audit would call a component shipped elsewhere "development only").
        // Legattice checks the triples against the settings.
        else if (a === '--targets' && (command === 'sbom' || command === 'release-files') && rest[i + 1]) opts.targets = rest[++i];
        // SBOMs Lattice made itself (the AppImage ones); Legattice checks each is CycloneDX.
        else if (a === '--include' && command === 'release-files' && rest[i + 1]) opts.include = rest[++i].split(',').map((f) => f.trim()).filter(Boolean);
        else throw new Error(`unexpected argument "${a}"`);
    }
    if ((command === 'sbom' || command === 'release-files') && !opts.outDir) throw new Error(`${command} needs --out-dir <dir>`);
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
export async function main(argv, { root = ROOT } = {}) {
    let opts;
    try {
        opts = parseArgs(argv);
    } catch (e) {
        console.error(`foss: ${e.message}`);
        return 2;
    }
    // The release plan and the release gate read no foss/ file: they run in the
    // build's setup job and after the builds (REQ-LTTCE-FOS-00009).
    try {
        if (opts.command === 'release-plan') return commandReleasePlan({ ref: opts.ref });
        if (opts.command === 'release-gate') return commandReleaseGate();
        // The AppImage check needs no inventory: it runs on a Linux build leg
        // after the bundle exists, against the reviewed list alone.
        if (opts.command === 'appimage') {
            return commandAppImage({ root, appImage: path.resolve(opts.appImage), appRoot: path.resolve(opts.appRoot), label: opts.label, outDir: path.resolve(opts.outDir) });
        }
        // Legattice's commands: notices makes foss/notices.json; check (the gate), sbom, release-files and audit read it.
        // --legattice is relative to where the command runs, like every path argument here.
        const legattice = opts.legattice ? path.resolve(opts.legattice) : path.resolve(root, DEFAULT_LEGATTICE);
        if (opts.command === 'notices') return commandNotices({ root, legattice, check: opts.check });
        if (opts.command === 'check') return commandCheck({ root, legattice, block: opts.block });
        if (opts.command === 'sbom') return commandSbom({ root, legattice, outDir: path.resolve(opts.outDir), targets: opts.targets });
        if (opts.command === 'release-files') {
            return commandReleaseFiles({ root, legattice, outDir: path.resolve(opts.outDir), targets: opts.targets, include: opts.include.map((f) => path.resolve(f)) });
        }
        if (opts.command === 'audit') return await commandAudit({ root, legattice, block: opts.block });
        if (opts.command === 'compare-additions') return commandCompareAdditions({ root, legattice, fresh: path.resolve(opts.fresh) });
    } catch (e) {
        console.error(`foss ${opts.command}: ${e.message}`);
        return 2;
    }
    console.error(`foss: no handler for "${opts.command}"`);
    return 2;
}
// main END ****************************************************


if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}

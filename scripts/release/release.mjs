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
/// Release plan and release gate (release.mjs)
///
/// IMPL-LTTCE-FOS-00009. Lattice's own release policy: which kind of build
/// this is, and whether it may be published. It holds no licence logic
/// (it lives in scripts/release/, separate from scripts/foss/). Everything about licences,
/// notices, SBOMs, the vulnerability audit and the AppImage check is
/// Legattice's; the workflows and package.json call it directly, by path
/// (Legattice's README, "Commands").
///
///   node scripts/release/release.mjs release-plan --ref <ref>
///                                               build kind (release, candidate, build) and the licence
///                                               check (env LEGATTICE_URL, USE_LEGATTICE, FORCE_DEEP_SCAN;
///                                               job outputs kind, use_legattice, deep)
///   node scripts/release/release.mjs release-gate     after the builds: what blocks publishing (env KIND,
///                                               USE_LEGATTICE, *_RESULT, NOTICES_CHANGED); exit 1 when
///                                               a release is blocked
///
/// Neither reads a foss/ file. No npm dependencies of its own.
///
/// Exit codes: 0 ok, 1 a release is blocked, 2 usage error or a wrong LEGATTICE_URL.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeInline } from './markdown.mjs';
import { gateCheatSheet, gateReasons, KINDS, licenceCheckPlan, releaseKind } from './release-plan.mjs';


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
        log.error(`release-plan: ${plan.error}`);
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
    log.log(`release-plan: kind ${kind}, use_legattice ${plan.useLegattice}, deep ${plan.deep}`);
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
    log.log(`release-gate: kind ${kind}, ${reasons.length} reason(s), ${blocked ? 'publication blocked' : 'not blocked'}`);
    writeStepSummary(lines, env, log);
    return blocked ? 1 : 0;
}
// commandReleaseGate END **************************************


//**************************************************************
// parseArgs
//**************************************************************
/**
 * @param {string[]} argv arguments after the script name
 * @returns {{command: string, ref: string|null}}
 * @throws {Error} on unknown commands or options
 */
export function parseArgs(argv) {
    const [command, ...rest] = argv;
    if (!['release-plan', 'release-gate'].includes(command)) {
        throw new Error(`unknown command "${command ?? ''}" (release-plan --ref <ref> | release-gate)`);
    }
    const opts = { command, ref: null };
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '--ref' && command === 'release-plan' && rest[i + 1] !== undefined) opts.ref = rest[++i];
        else throw new Error(`unexpected argument "${a}"`);
    }
    if (command === 'release-plan' && opts.ref === null) throw new Error('release-plan needs --ref <ref> (the github.ref of the build)');
    return opts;
}
// parseArgs END ***********************************************


//**************************************************************
// main
//**************************************************************
/** Runs one command; returns the exit code. */
export async function main(argv) {
    let opts;
    try {
        opts = parseArgs(argv);
    } catch (e) {
        console.error(`release: ${e.message}`);
        return 2;
    }
    try {
        if (opts.command === 'release-plan') return commandReleasePlan({ ref: opts.ref });
        return commandReleaseGate();
    } catch (e) {
        console.error(`${opts.command}: ${e.message}`);
        return 2;
    }
}
// main END ****************************************************


if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    process.exitCode = await main(process.argv.slice(2));
}

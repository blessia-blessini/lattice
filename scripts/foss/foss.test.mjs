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


// UTST for REQ-LTTCE-FOS-00002 / 00004 / 00005 / 00007 / 00008 — the CLI end to
// end over a synthetic repository: gate, notices (Legattice called by path,
// then the export notices), SBOMs and the vulnerability audit.
// Hermetic: a temp-dir repository, a hand-written foss/notices.json, and an
// injected runner in place of Legattice -- Legattice's own tests cover what it
// writes.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSbom, purlFor } from './cyclonedx.mjs';
import { EXPORT_NOTICES_FILE } from './export-notices.mjs';
import {
    APPIMAGE_NOTICES_FILE, collect, commandAudit, commandCheck, commandNotices, commandSbom, loadNoticesData, loadTargets, main, NOTICES_DATA_FILE,
    parseArgs, runLegatticeNotices, writeStepSummary,
} from './foss.mjs';
import { escapeInline } from './markdown.mjs';

const REAL_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TODAY = '2026-10-20';
const TARGETS = [{ triple: 'x86_64-pc-windows-msvc', label: 'win-x64' }, { triple: 'x86_64-unknown-linux-gnu', label: 'linux-x64' }];
const WIN = TARGETS.slice(0, 1);
const quiet = { log: () => {}, warn: () => {}, error: () => {} };

// Hermetic job summary: on CI these tests run inside the foss-compliance job,
// where GITHUB_STEP_SUMMARY is that job's real summary. A fixture's failing
// gate or stale notices must never land there — they did, as a "Licence gate
// failed: democrate GPL-3.0-only" on a green run. Tests of the summary point it
// at a temp file themselves.
beforeEach(() => vi.stubEnv('GITHUB_STEP_SUMMARY', ''));
afterEach(() => vi.unstubAllEnvs());


//**************************************************************
// component (fixture builder)
//**************************************************************
/** A component of foss/notices.json (Legattice's format 1). */
function component({ ecosystem, name, version, declared = 'MIT', pass = true, problems = [], platforms = ['win-x64', 'linux-x64'], linkage = 'linked', additions = [] }) {
    return {
        ecosystem, name, version, declared, used: [declared], linkage, platforms,
        repository: `https://example.org/${name}`, sourceOffer: null,
        copyrights: [`Copyright 2020 ${name} authors`],
        texts: [{ id: declared, source: 'package', file: 'LICENSE', key: `text-${name}` }],
        noticeFiles: [], additions, obligation: null,
        evaluation: { pass, category: pass ? 'allowed' : 'denied', clarified: false, problems },
    };
}
// component END ***********************************************


//**************************************************************
// makeRepo (fixture builder)
//**************************************************************
/**
 * A minimal repository: the real policy, AppImage list and settings, two
 * targets, a foss/notices.json with one crate and two npm packages (one of
 * them development-only, so absent), and the export list naming leftpad.
 * @returns {(change?: object) => void} rewrites foss/notices.json
 */
function makeRepo(root, { democrate = {} } = {}) {
    const write = (rel, value) => {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), typeof value === 'string' ? value : JSON.stringify(value));
    };
    fs.cpSync(path.join(REAL_ROOT, 'foss'), path.join(root, 'foss'), { recursive: true });
    const config = JSON.parse(fs.readFileSync(path.join(root, 'foss', 'notices-config.json'), 'utf8'));
    write('foss/notices-config.json', { ...config, cargo: { ...config.cargo, targets: TARGETS } });
    write('foss/export-embedded.json', { components: [{ lockKey: 'node_modules/leftpad', material: 'padding' }] });
    write('package.json', { name: 'lattice', version: '9.9.9', dependencies: { leftpad: '^1' }, devDependencies: { vitest: '*' } });
    write('package-lock.json', {
        lockfileVersion: 3,
        packages: { '': {}, 'node_modules/leftpad': { version: '1.2.0', license: 'ISC' }, 'node_modules/vitest': { version: '4.0.0', license: 'MIT', dev: true } },
    });
    const notices = (change = {}) => write(NOTICES_DATA_FILE, {
        format: 1,
        product: { name: 'Lattice', licence: 'AGPL-3.0-or-later' },
        additionsSource: null,
        components: [
            component({ ecosystem: 'cargo', name: 'democrate', version: '0.1.0', platforms: ['win-x64'], ...democrate }),
            component({ ecosystem: 'npm', name: 'leftpad', version: '1.2.0', declared: 'ISC' }),
            component({ ecosystem: 'other', name: 'Rust standard library (std, core, alloc)', version: '1.90.0', declared: 'MIT OR Apache-2.0' }),
        ],
        texts: { 'text-democrate': 'MIT text of democrate', 'text-leftpad': 'ISC text of leftpad', 'text-Rust standard library (std, core, alloc)': 'std' },
        problems: [],
        unusedAdditions: [],
        ...change,
    });
    notices();
    return notices;
}
// makeRepo END ************************************************


//**************************************************************
// fakeLegattice (fixture builder)
//**************************************************************
/**
 * A Legattice clone with a CLI that is never run, and the spawnSync stand-in
 * that records each call and answers with `status`: an exit code, or the
 * whole spawnSync result.
 */
function fakeLegattice(dir, status = 0) {
    fs.mkdirSync(path.join(dir, 'src', 'scan'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'scan', 'cli.mjs'), '');
    const calls = [];
    const run = (exe, args, options) => {
        calls.push({ exe, args, options });
        return typeof status === 'number' ? { status, signal: null } : status;
    };
    return { calls, run };
}
// fakeLegattice END *******************************************


describe('parseArgs', () => {
    it('gives sbom every target, or those of --targets', () => {
        expect(parseArgs(['sbom', '--out-dir', 'x'], TARGETS).targets).toEqual(TARGETS);
        expect(parseArgs(['sbom', '--out-dir', 'x', '--targets', 'x86_64-pc-windows-msvc'], TARGETS).targets).toEqual(WIN);
    });

    it('reports only by default and blocks with --block (audit, check)', () => {
        expect(parseArgs(['audit'])).toMatchObject({ command: 'audit', block: false });
        expect(parseArgs(['audit', '--block'])).toMatchObject({ command: 'audit', block: true });
        expect(parseArgs(['check', '--block'])).toMatchObject({ command: 'check', block: true });
    });

    it('takes the Legattice clone for notices', () => {
        expect(parseArgs(['notices', '--check', '--legattice', '../tool'])).toMatchObject({ command: 'notices', check: true, legattice: '../tool' });
        expect(parseArgs(['notices'])).toMatchObject({ check: false, legattice: null });
    });

    // CI run 47921485479: the setup and release-gate jobs check out scripts/foss/ only, without foss/.
    it('runs release-plan without foss/ — only sbom reads the targets', async () => {
        const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'foss-bare-'));
        try {
            vi.stubEnv('LEGATTICE_URL', '');
            vi.stubEnv('GITHUB_OUTPUT', '');
            const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
            expect(await main(['release-plan', '--ref', 'refs/heads/b-v1.2.3'], { root: bare })).toBe(0);
            spy.mockRestore();
        } finally {
            fs.rmSync(bare, { recursive: true, force: true });
        }
    });

    it.each([
        [[], /unknown command/],
        [['notices', '--out-dir', 'x'], /unexpected/],
        [['notices', '--legattice'], /unexpected/],
        [['check', '--legattice', 'x'], /unexpected/],
        [['sbom'], /out-dir/],
        [['sbom', '--out-dir', 'x', '--targets', 'riscv64gc-unknown-linux-gnu'], /unknown target/],
        [['check', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
        [['notices', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
        [['audit', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
    ])('rejects %j', (argv, message) => {
        expect(() => parseArgs(argv, TARGETS)).toThrow(message);
    });
});

describe('the CLI over a synthetic repository', () => {
    let root;
    let notices;
    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), 'foss-cli-'));
        notices = makeRepo(root);
    });
    afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

    it('reads the targets from foss/notices-config.json, and refuses settings without them', () => {
        expect(loadTargets(root)).toEqual(TARGETS);
        fs.writeFileSync(path.join(root, 'foss', 'notices-config.json'), JSON.stringify({ cargo: { targets: [{ triple: 'x' }] } }));
        expect(() => loadTargets(root)).toThrow(/"cargo\.targets" must list/);
    });

    it('refuses a missing foss/notices.json, or one of another format, saying how to make it', () => {
        notices({ format: 2 });
        expect(() => loadNoticesData(root)).toThrow(/not format 1.*npm run foss:notices/);
        fs.rmSync(path.join(root, NOTICES_DATA_FILE));
        expect(() => collect({ root, today: TODAY })).toThrow(/not found: run "npm run foss:notices"/);
    });

    it('passes the gate and lists crate, npm package and the Rust standard library', () => {
        const inv = collect({ root, today: TODAY });
        expect(inv.entries.map((e) => e.component.name).sort()).toEqual(['Rust standard library (std, core, alloc)', 'democrate', 'leftpad']);
        expect(inv.entries.find((e) => e.component.name === 'leftpad')).toMatchObject({
            component: { ecosystem: 'npm', version: '1.2.0', linkage: 'linked', repository: 'https://example.org/leftpad' },
            evaluation: { pass: true, expression: 'ISC' },
            platforms: ['win-x64', 'linux-x64'],
        });
        const logged = [];
        expect(commandCheck(inv, { ...quiet, log: (m) => logged.push(m) })).toBe(0);
        expect(logged[0]).toBe(`foss check: 3 components (1 cargo, 1 npm, 1 other) from ${NOTICES_DATA_FILE}`);
    });

    it('fails the gate for a component the policy denies', () => {
        makeRepo(root, { democrate: { declared: 'GPL-3.0-only', pass: false, problems: ['GPL-3.0-only is denied'] } });
        const errors = [];
        expect(commandCheck(collect({ root, today: TODAY }), { ...quiet, error: (m) => errors.push(m) })).toBe(1);
        expect(errors.join('\n')).toMatch(/cargo:democrate@0\.1\.0 \(linked\): GPL-3\.0-only is denied/);
    });

    it('fails the gate on a notice addition Legattice could not apply, reported apart from the policy (REQ-LTTCE-FOS-00008)', () => {
        notices({ problems: ['notice addition LT-2c62835b1c: src/ewma.rs differs from the file the decision was made on'] });
        const errors = [];
        expect(commandCheck(collect({ root, today: TODAY }), { ...quiet, error: (m) => errors.push(m) })).toBe(1);
        expect(errors.join('\n')).toMatch(/src\/ewma\.rs differs from the file the decision was made on/);
        expect(errors.join('\n')).toMatch(/1 notice addition\(s\) cannot be applied/);
        expect(errors.join('\n')).not.toMatch(/violate foss\/policy\.json/);
    });

    it('warns about a notice addition for a version that is not shipped, in the job summary too, and fails a release (--block)', () => {
        notices({ unusedAdditions: ['unused notice addition LT-2c62835b1c (cargo:democrate@0.0.9)'] });
        const inv = collect({ root, today: TODAY });
        const warnings = [];
        const logged = [];
        const summary = path.join(root, 'summary.md');
        const env = { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary };
        expect(commandCheck(inv, { ...quiet, warn: (m) => warnings.push(m), log: (m) => logged.push(m) }, { env })).toBe(0);
        expect(warnings.join('\n')).toMatch(/unused notice addition LT-2c62835b1c \(cargo:democrate@0\.0\.9\)/);
        expect(logged.join('\n')).toMatch(/^::warning title=Notice addition not applied::unused notice addition LT-2c62835b1c/m);
        expect(fs.readFileSync(summary, 'utf8')).toMatch(/### Notice additions not applied[\s\S]*LT-2c62835b1c/);

        const errors = [];
        const blocked = path.join(root, 'blocked.md');
        expect(commandCheck(inv, { ...quiet, error: (m) => errors.push(m) }, { block: true, env: { GITHUB_STEP_SUMMARY: blocked } })).toBe(1);
        expect(errors.join('\n')).toMatch(/\[FAIL\] unused notice addition LT-2c62835b1c/);
        // Reported as what it is, not as a component outside the licence policy (review cycle 2).
        expect(errors.join('\n')).toMatch(/1 notice addition\(s\) cannot be applied \(foss\/notice-additions\.json\)/);
        expect(errors.join('\n')).not.toMatch(/violate foss\/policy\.json/);
        const text = fs.readFileSync(blocked, 'utf8');
        expect(text).toMatch(/### Notice additions cannot be applied[\s\S]*LT-2c62835b1c[\s\S]*Run the Legattice scan/);
        expect(text).not.toMatch(/Licence gate failed/);
    });

    it('fails the gate cleanly when an export topic has no notice addition (exit 1, not a crash)', () => {
        fs.writeFileSync(path.join(root, 'foss', 'export-embedded.json'),
            JSON.stringify({ components: [{ lockKey: 'node_modules/leftpad', material: 'padding', topics: ['LT-cb1928bbb9'] }] }));
        const errors = [];
        expect(commandCheck(collect({ root, today: TODAY }), { ...quiet, error: (m) => errors.push(m) })).toBe(1);
        expect(errors.join('\n')).toMatch(/topic LT-cb1928bbb9 of "node_modules\/leftpad" has no notice addition/);
    });

    describe('notices', () => {
        let legattice;
        beforeEach(() => {
            legattice = path.join(root, 'legattice');
        });
        const notices = (options, log = quiet) => commandNotices({ root, today: TODAY, legattice, env: {}, ...options }, log);

        it('calls Legattice by path on this repository, then writes the AppImage section and the export notices', () => {
            const { calls, run } = fakeLegattice(legattice);
            expect(notices({ check: false, run })).toBe(0);
            expect(calls).toHaveLength(1);
            expect(calls[0].exe).toBe(process.execPath);
            expect(calls[0].args).toEqual([path.join(legattice, 'src', 'scan', 'cli.mjs'), 'notices', '--product', root]);
            expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
            expect(fs.readFileSync(path.join(root, APPIMAGE_NOTICES_FILE), 'utf8')).toMatch(/AppImage/);
            const text = fs.readFileSync(path.join(root, EXPORT_NOTICES_FILE), 'utf8');
            expect(text).toMatch(/^- leftpad 1\.2\.0 \(padding\): ISC$/m);
            expect(text).toMatch(/ISC text of leftpad/);
            expect(text).not.toMatch(/democrate/); // only what the export embeds
        });

        it('with --check, passes --check on and compares: up to date, CRLF too, then drift', () => {
            const { calls, run } = fakeLegattice(legattice);
            expect(notices({ check: false, run })).toBe(0);
            expect(notices({ check: true, run })).toBe(0);
            expect(calls[1].args.at(-1)).toBe('--check');
            const exportFile = path.join(root, EXPORT_NOTICES_FILE);
            const text = fs.readFileSync(exportFile, 'utf8');
            fs.writeFileSync(exportFile, text.replace(/\n/g, '\r\n'));
            expect(notices({ check: true, run })).toBe(0);
            fs.writeFileSync(exportFile, text.replace('padding', 'something else'));
            const errors = [];
            expect(notices({ check: true, run }, { ...quiet, error: (m) => errors.push(m) })).toBe(1);
            expect(errors).toHaveLength(1);
            expect(errors[0]).toContain(EXPORT_NOTICES_FILE);
            expect(errors[0]).toMatch(/npm run foss:notices/);
        });

        it('reports a stale AppImage section too, in the same run', () => {
            const { run } = fakeLegattice(legattice);
            expect(notices({ check: false, run })).toBe(0);
            fs.appendFileSync(path.join(root, APPIMAGE_NOTICES_FILE), 'drift\n');
            const errors = [];
            expect(notices({ check: true, run }, { ...quiet, error: (m) => errors.push(m) })).toBe(1);
            expect(errors.join('\n')).toContain(APPIMAGE_NOTICES_FILE);
        });

        it('says on the run page how to regenerate stale notices — the Dependabot case', () => {
            const { run } = fakeLegattice(legattice, 1);
            const summary = path.join(root, 'step-summary.md');
            expect(commandNotices({ root, today: TODAY, legattice, check: true, run, env: { GITHUB_STEP_SUMMARY: summary } }, quiet)).toBe(1);
            const md = fs.readFileSync(summary, 'utf8');
            expect(md).toMatch(/^### Third-party notices are out of date$/m);
            expect(md).toMatch(/In PowerShell 7 \(any terminal works\), in your Lattice clone/);
            expect(md).toMatch(/^git clone https:\/\/github\.com\/blessia-blessini\/legattice \.\.\/legattice {3}# once$/m);
            expect(md).toMatch(/^npm ci --ignore-scripts$/m);
            expect(md).toMatch(/^cargo fetch --locked --manifest-path src-tauri\/Cargo\.toml$/m);
            expect(md).toMatch(/^npm run foss:notices$/m);
            expect(md).toContain(`\`${NOTICES_DATA_FILE}\``);
            expect(md).toContain(`\`${EXPORT_NOTICES_FILE}\``);
        });

        it('stops with 2 when Legattice is not there, or did not finish', () => {
            const errors = [];
            expect(notices({ check: true, run: () => { throw new Error('must not run'); } }, { ...quiet, error: (m) => errors.push(m) })).toBe(2);
            expect(errors[0]).toMatch(/Legattice not found at .*git clone .*--legattice/);
            const { run } = fakeLegattice(legattice, { status: null, signal: 'SIGTERM', error: new Error('spawnSync node ETIMEDOUT') });
            expect(runLegatticeNotices({ root, legattice, check: true, run }, quiet)).toBe(2);
        });

        it('fails, without writing the export notices, when an export topic has no notice addition', () => {
            const { run } = fakeLegattice(legattice);
            fs.writeFileSync(path.join(root, 'foss', 'export-embedded.json'),
                JSON.stringify({ components: [{ lockKey: 'node_modules/leftpad', material: 'padding', topics: ['LT-cb1928bbb9'] }] }));
            const errors = [];
            expect(notices({ check: false, run }, { ...quiet, error: (m) => errors.push(m) })).toBe(1);
            expect(errors[0]).toMatch(/topic LT-cb1928bbb9/);
            expect(fs.existsSync(path.join(root, EXPORT_NOTICES_FILE))).toBe(false);
        });

        // Review cycle 1, nit 1: an export package missing from foss/notices.json (a new
        // dependency, notices not regenerated) still says on the run page what to run.
        it('says how to regenerate when foss/notices.json lacks a package the export copies', () => {
            const { run } = fakeLegattice(legattice);
            fs.writeFileSync(path.join(root, 'foss', 'export-embedded.json'),
                JSON.stringify({ components: [{ lockKey: 'node_modules/vitest', material: 'x' }] }));
            const summary = path.join(root, 'step-summary.md');
            expect(commandNotices({ root, today: TODAY, legattice, check: true, run, env: { GITHUB_STEP_SUMMARY: summary } }, quiet)).toBe(1);
            const md = fs.readFileSync(summary, 'utf8');
            expect(md).toMatch(/^### Third-party notices are out of date$/m);
            expect(md).toMatch(/node_modules\/vitest.*not a shipped npm package/);
            expect(md).toMatch(/^npm run foss:notices$/m);
        });
    });

    describe('on GitHub Actions, the job summary (REQ-LTTCE-FOS-00002, FU-8)', () => {
        let summary;
        beforeEach(() => {
            summary = path.join(root, 'step-summary.md');
            vi.stubEnv('GITHUB_STEP_SUMMARY', summary);
        });
        afterEach(() => vi.unstubAllEnvs());
        const read = () => (fs.existsSync(summary) ? fs.readFileSync(summary, 'utf8') : '');

        it('lists the components that fail the licence gate', () => {
            makeRepo(root, { democrate: { declared: 'GPL-3.0-only', pass: false, problems: ['GPL-3.0-only is denied'] } });
            expect(commandCheck(collect({ root, today: TODAY }), quiet)).toBe(1);
            expect(read()).toMatch(/^### Licence gate failed$/m);
            expect(read()).toMatch(/^- `cargo:democrate@0\.1\.0 \(linked\): .*denied.*`$/m);
        });

        it('stays silent when the gate passes', () => {
            expect(commandCheck(collect({ root, today: TODAY }), quiet)).toBe(0);
            expect(read()).toBe('');
        });
    });

    it('writes no job summary outside GitHub Actions', () => {
        const file = path.join(root, 'nowhere.md');
        writeStepSummary(['# x'], {});
        expect(fs.existsSync(file)).toBe(false);
        writeStepSummary(['# x'], { GITHUB_STEP_SUMMARY: file });
        expect(fs.readFileSync(file, 'utf8')).toBe('# x\n\n');
    });

    it('warns and carries on when the job summary cannot be written', () => {
        // Review FU-8 cycle 1: a directory as summary path makes the append throw.
        const warn = vi.fn();
        expect(() => writeStepSummary(['# x'], { GITHUB_STEP_SUMMARY: root }, { warn })).not.toThrow();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('cannot write the job summary'));
    });

    it('writes one SBOM per target, with the components on that target', () => {
        const out = path.join(root, 'sbom');
        expect(commandSbom(collect({ root, today: TODAY }), { root, targets: TARGETS, outDir: out }, quiet)).toBe(0);
        const read = (label) => JSON.parse(fs.readFileSync(path.join(out, `lattice-${label}.cdx.json`), 'utf8'));
        const win = read('win-x64');
        expect(win.metadata.component).toMatchObject({ name: 'lattice', version: '9.9.9' });
        expect(win.components.map((c) => c.purl ?? c.name)).toEqual(expect.arrayContaining(['pkg:cargo/democrate@0.1.0', 'pkg:npm/leftpad@1.2.0']));
        expect(read('linux-x64').components.map((c) => c.purl ?? c.name)).not.toContain('pkg:cargo/democrate@0.1.0');
    });

    describe('the vulnerability audit (REQ-LTTCE-FOS-00007)', () => {
        // leftpad and democrate ship; vitest is a development package.
        const npmReport = {
            auditReportVersion: 2,
            vulnerabilities: {
                leftpad: { via: [{ source: 1, name: 'leftpad', title: 'Pads too far', url: 'https://github.com/advisories/GHSA-2222-3333-4444', severity: 'high' }], nodes: ['node_modules/leftpad'] },
                vitest: { via: [{ source: 2, name: 'vitest', title: 'Mock injection', url: 'https://github.com/advisories/GHSA-qxg6-89mg-rqv8', severity: 'moderate' }], nodes: ['node_modules/vitest'] },
            },
        };
        const cargoReport = {
            vulnerabilities: { list: [{ advisory: { id: 'RUSTSEC-2026-0001', title: 'Overflow', aliases: ['CVE-2026-1234'] }, package: { name: 'democrate', version: '0.1.0' } }] },
            warnings: { unmaintained: [{ kind: 'unmaintained', advisory: { id: 'RUSTSEC-2024-0436', title: 'no longer maintained' }, package: { name: 'paste', version: '1.0.15' } }] },
        };
        const runners = { npm: async () => npmReport, cargo: async () => cargoReport };
        const exceptions = (list) => fs.writeFileSync(path.join(root, 'foss', 'advisory-exceptions.json'), JSON.stringify({ exceptions: list }));
        const capture = () => {
            const lines = { log: [], warn: [], error: [] };
            return { lines, log: { log: (m) => lines.log.push(m), warn: (m) => lines.warn.push(m), error: (m) => lines.error.push(m) } };
        };
        let inv;
        beforeEach(() => {
            inv = collect({ root, today: TODAY });
        });

        it('only reports outside a release: warnings, annotations and the job summary', async () => {
            const summary = path.join(root, 'step-summary.md');
            const { lines, log } = capture();
            const env = { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary };
            expect(await commandAudit(inv, { root, block: false, today: TODAY, env, runners }, log)).toBe(0);
            expect(lines.warn).toEqual(expect.arrayContaining([
                '  [WARN] npm:leftpad@1.2.0 GHSA-2222-3333-4444 (high) Pads too far',
                '  [WARN] cargo:democrate@0.1.0 RUSTSEC-2026-0001 Overflow',
            ]));
            expect(lines.error).toEqual([]);
            expect(lines.log).toContain('::warning title=Vulnerable shipped component::npm:leftpad@1.2.0 GHSA-2222-3333-4444 (high) Pads too far');
            expect(lines.log).toContain('  [DEVELOPMENT] npm:vitest@4.0.0 GHSA-qxg6-89mg-rqv8 (moderate) Mock injection');
            expect(lines.log).toContain('  [INFORMATIONAL] cargo:paste@1.0.15 RUSTSEC-2024-0436 no longer maintained');
            const md = fs.readFileSync(summary, 'utf8');
            expect(md).toMatch(/^### Vulnerability audit$/m);
            expect(md).toMatch(/^\| blocking \| npm:leftpad@1\.2\.0 \|/m);
            expect(md).toMatch(/^\| development \| npm:vitest@4\.0\.0 \|/m);
        });

        it('annotates nothing outside GitHub Actions', async () => {
            const { lines, log } = capture();
            expect(await commandAudit(inv, { root, block: false, today: TODAY, env: {}, runners }, log)).toBe(0);
            expect(lines.log.some((l) => l.startsWith('::'))).toBe(false);
        });

        it('blocks a release on a vulnerable shipped component', async () => {
            const { lines, log } = capture();
            expect(await commandAudit(inv, { root, block: true, today: TODAY, env: { GITHUB_ACTIONS: 'true' }, runners }, log)).toBe(1);
            expect(lines.error).toContain('  [FAIL] npm:leftpad@1.2.0 GHSA-2222-3333-4444 (high) Pads too far');
            expect(lines.error.at(-1)).toMatch(/2 vulnerable shipped component\(s\); a release is blocked/);
            expect(lines.log).toContain('::error title=Vulnerable shipped component::cargo:democrate@0.1.0 RUSTSEC-2026-0001 Overflow');
        });

        it('lets a release through with a valid exception for each, and not once one expired', async () => {
            const leftpad = { ecosystem: 'npm', package: 'leftpad', advisory: 'GHSA-2222-3333-4444', reason: 'padding never user-controlled', expires: '2026-12-31' };
            const democrate = { ecosystem: 'cargo', package: 'democrate', advisory: 'CVE-2026-1234', reason: 'function not called', expires: TODAY };
            exceptions([leftpad, democrate]);
            expect(await commandAudit(inv, { root, block: true, today: TODAY, env: {}, runners }, quiet)).toBe(0);
            expect(await commandAudit(inv, { root, block: true, today: '2027-01-01', env: {}, runners }, quiet)).toBe(1);
        });

        it('blocks a release it could not audit, and only warns elsewhere', async () => {
            const offline = { npm: async () => npmReport, cargo: async () => { throw new Error('cargo audit failed: error: no such command: `audit`'); } };
            exceptions([{ ecosystem: 'npm', package: 'leftpad', advisory: 'GHSA-2222-3333-4444', reason: 'r', expires: '2099-01-01' }]);
            const { lines, log } = capture();
            expect(await commandAudit(inv, { root, block: false, today: TODAY, env: {}, runners: offline }, log)).toBe(0);
            expect(lines.warn).toContain('  [WARN] not audited: cargo audit failed: error: no such command: `audit`');
            expect(await commandAudit(inv, { root, block: true, today: TODAY, env: {}, runners: offline }, quiet)).toBe(2);
        });

        it('warns about an exception that matches nothing', async () => {
            exceptions([{ ecosystem: 'cargo', package: 'gone', advisory: 'RUSTSEC-2020-0001', reason: 'r', expires: '2099-01-01' }]);
            const { lines, log } = capture();
            await commandAudit(inv, { root, block: false, today: TODAY, env: {}, runners }, log);
            expect(lines.warn).toContain('  [WARN] unused advisory exception cargo:gone RUSTSEC-2020-0001');
        });

        it('refuses a malformed exceptions file', async () => {
            exceptions([{ ecosystem: 'npm', package: 'leftpad', advisory: 'GHSA-2222-3333-4444', reason: 'no expiry' }]);
            await expect(commandAudit(inv, { root, block: false, today: TODAY, env: {}, runners }, quiet)).rejects.toThrow(/needs ecosystem/);
        });
    });
});

describe('buildSbom', () => {
    it('builds purls for both ecosystems', () => {
        expect(purlFor({ ecosystem: 'npm', name: '@scope/pkg', version: '1.0.0' })).toBe('pkg:npm/%40scope/pkg@1.0.0');
        expect(purlFor({ ecosystem: 'cargo', name: 'serde', version: '1.0.0' })).toBe('pkg:cargo/serde@1.0.0');
        expect(purlFor({ ecosystem: 'other', name: 'x', version: '1' })).toBeNull();
    });

    it('is deterministic, with a valid content-derived serial number', () => {
        const input = {
            product: { name: 'lattice', version: '1.0.0', license: 'AGPL-3.0-or-later' },
            target: TARGETS[0],
            entries: [{ component: { ecosystem: 'cargo', name: 'serde', version: '1.0.0', linkage: 'build-time' }, evaluation: { expression: 'MIT', clarified: false } }],
        };
        const bom = buildSbom(input);
        expect(buildSbom(input)).toEqual(bom);
        expect(bom.serialNumber).toMatch(/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        expect(bom.components[0]).toMatchObject({ scope: 'excluded', licenses: [{ expression: 'MIT' }] });
    });
});

describe('escapeInline', () => {
    it('escapes what Markdown would read as markup or HTML', () => {
        expect(escapeInline('a|b*c<d>')).toBe('a\\|b\\*c\\<d\\>');
    });
});

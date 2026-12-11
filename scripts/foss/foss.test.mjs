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
import {
    commandAudit, commandCheck, commandNotices, commandReleaseFiles, commandSbom, loadNoticesData, loadTargets, main, NOTICES_DATA_FILE,
    parseArgs, runLegattice, writeStepSummary,
} from './foss.mjs';
import { escapeInline } from './markdown.mjs';

const REAL_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Legattice's results for the real AppImage list (settings "systemPackages"), from the committed foss/notices.json. */
const REAL_SYSTEM = JSON.parse(fs.readFileSync(path.join(REAL_ROOT, 'foss', 'notices.json'), 'utf8')).systemPackages;
const TARGETS = [{ triple: 'x86_64-pc-windows-msvc', label: 'win-x64' }, { triple: 'x86_64-unknown-linux-gnu', label: 'linux-x64' }];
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
 * them development-only, so absent).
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
        systemPackages: REAL_SYSTEM,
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
    it('passes --targets of sbom on as given (Legattice checks them), none meaning every target', () => {
        expect(parseArgs(['sbom', '--out-dir', 'x']).targets).toBeNull();
        expect(parseArgs(['sbom', '--out-dir', 'x', '--targets', 'a,b', '--legattice', '../tool'])).toMatchObject({ targets: 'a,b', legattice: '../tool' });
    });

    it('takes --out-dir, --targets and a comma list of --include for release-files, none meaning no extra SBOM', () => {
        expect(parseArgs(['release-files', '--out-dir', 'x'])).toMatchObject({ command: 'release-files', outDir: 'x', targets: null, include: [] });
        expect(parseArgs(['release-files', '--out-dir', 'x', '--targets', 'a,b', '--include', 'one.cdx.json, two.cdx.json,', '--legattice', '../tool']))
            .toMatchObject({ targets: 'a,b', include: ['one.cdx.json', 'two.cdx.json'], legattice: '../tool' });
    });

    it('reports only by default and blocks with --block (audit, check)', () => {
        expect(parseArgs(['audit'])).toMatchObject({ command: 'audit', block: false });
        expect(parseArgs(['audit', '--block'])).toMatchObject({ command: 'audit', block: true });
        expect(parseArgs(['check', '--block'])).toMatchObject({ command: 'check', block: true });
    });

    it('takes the Legattice clone for notices and check', () => {
        expect(parseArgs(['notices', '--check', '--legattice', '../tool'])).toMatchObject({ command: 'notices', check: true, legattice: '../tool' });
        expect(parseArgs(['notices'])).toMatchObject({ check: false, legattice: null });
        expect(parseArgs(['check', '--legattice', '../tool'])).toMatchObject({ command: 'check', legattice: '../tool' });
    });

    // CI run 47921485479: the setup and release-gate jobs check out scripts/foss/ only, without foss/.
    it('runs release-plan without foss/', async () => {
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
        [['check', '--check'], /unexpected/],
        [['sbom'], /out-dir/],
        [['release-files'], /release-files needs --out-dir/],
        [['release-files', '--out-dir', 'x', '--include'], /unexpected/],
        [['sbom', '--out-dir', 'x', '--include', 'a.cdx.json'], /unexpected/],
        [['check', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
        [['notices', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
        [['audit', '--targets', 'x86_64-pc-windows-msvc'], /unexpected/],
    ])('rejects %j', (argv, message) => {
        expect(() => parseArgs(argv)).toThrow(message);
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
        expect(() => loadNoticesData(root)).toThrow(/not found: run "npm run foss:notices"/);
    });

    // The gate's own cases (policy, AppImage packages, stale notices, notice
    // additions, --block) are Legattice's tests now (test/notices/gate.test.mjs).
    describe('check (REQ-LTTCE-FOS-00004: Legattice\'s gate)', () => {
        let legattice;
        beforeEach(() => {
            legattice = path.join(root, 'legattice');
        });
        const check = (options, log = quiet) => commandCheck({ root, legattice, ...options }, log);

        it('runs Legattice\'s gate by path on this repository, and passes --block on for a release', () => {
            const { calls, run } = fakeLegattice(legattice);
            expect(check({ run })).toBe(0);
            expect(calls[0].args).toEqual([path.join(legattice, 'src', 'scan', 'cli.mjs'), 'gate', '--product', root]);
            expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
            expect(check({ run, block: true })).toBe(0);
            expect(calls[1].args.at(-1)).toBe('--block');
        });

        it('fails when the gate fails, and stops with 2 when Legattice is not there', () => {
            const { run } = fakeLegattice(legattice, 1);
            expect(check({ run })).toBe(1);
            const errors = [];
            expect(check({ legattice: path.join(root, 'none'), run: () => { throw new Error('must not run'); } }, { ...quiet, error: (m) => errors.push(m) })).toBe(2);
            expect(errors[0]).toMatch(/^foss gate: Legattice not found at .*git clone https:\/\/github\.com\/blessia-blessini\/legattice none.*--legattice/);
        });
    });

    // What the notices hold -- the AppImage section and the export notices
    // (settings "systemPackages", "embedded") -- is Legattice's and tested there.
    describe('notices (REQ-LTTCE-FOS-00002, -00005: Legattice\'s notices)', () => {
        let legattice;
        beforeEach(() => {
            legattice = path.join(root, 'legattice');
        });
        const notices = (options, log = quiet) => commandNotices({ root, legattice, ...options }, log);

        it('calls Legattice by path on this repository, and passes --check on', () => {
            const { calls, run } = fakeLegattice(legattice);
            expect(notices({ check: false, run })).toBe(0);
            expect(calls[0].exe).toBe(process.execPath);
            expect(calls[0].args).toEqual([path.join(legattice, 'src', 'scan', 'cli.mjs'), 'notices', '--product', root]);
            expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
            expect(notices({ check: true, run })).toBe(0);
            expect(calls[1].args.at(-1)).toBe('--check');
        });

        it('passes Legattice\'s failure on, and stops with 2 when Legattice is not there or did not finish', () => {
            expect(notices({ check: true, run: fakeLegattice(legattice, 1).run })).toBe(1);
            const errors = [];
            expect(notices({ check: true, legattice: path.join(root, 'none'), run: () => { throw new Error('must not run'); } }, { ...quiet, error: (m) => errors.push(m) })).toBe(2);
            expect(errors[0]).toMatch(/^foss notices: Legattice not found at .*git clone .*--legattice/);
            const { run } = fakeLegattice(legattice, { status: null, signal: 'SIGTERM', error: new Error('spawnSync node ETIMEDOUT') });
            expect(runLegattice({ root, legattice, args: ['notices', '--product', root, '--check'], run }, quiet)).toBe(2);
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

    // What the SBOMs hold is Legattice's and tested there (its docs/notices.md, 6).
    it('has Legattice write the SBOMs by path, passing --targets on, and stops with 2 without it', () => {
        const legattice = path.join(root, 'legattice');
        const out = path.join(root, 'sbom');
        const { calls, run } = fakeLegattice(legattice);
        expect(commandSbom({ root, legattice, outDir: out, targets: null, run }, quiet)).toBe(0);
        expect(calls[0].args).toEqual([path.join(legattice, 'src', 'scan', 'cli.mjs'), 'sbom', '--product', root, '--out-dir', out]);
        expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
        expect(commandSbom({ root, legattice, outDir: out, targets: 'x86_64-pc-windows-msvc', run }, quiet)).toBe(0);
        expect(calls[1].args.slice(-2)).toEqual(['--targets', 'x86_64-pc-windows-msvc']);
        expect(commandSbom({ root, legattice, outDir: out, targets: null, run: fakeLegattice(legattice, 1).run }, quiet)).toBe(1);
        expect(commandSbom({ root, legattice: path.join(root, 'none'), outDir: out, targets: null, run: () => { throw new Error('must not run'); } }, { ...quiet, error: () => {} })).toBe(2);
    });

    // What the release files hold is Legattice's and tested there (its docs/notices.md, 6.1).
    it('has Legattice write the release files by path, passing --targets and --include on, and stops with 2 without it', () => {
        const legattice = path.join(root, 'legattice');
        const out = path.join(root, 'release-files');
        const cli = path.join(legattice, 'src', 'scan', 'cli.mjs');
        const { calls, run } = fakeLegattice(legattice);
        expect(commandReleaseFiles({ root, legattice, outDir: out, targets: null, include: [], run }, quiet)).toBe(0);
        expect(calls[0].args).toEqual([cli, 'release-files', '--product', root, '--out-dir', out]);
        expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
        const a = path.join(root, 'a-appimage.cdx.json');
        const b = path.join(root, 'b-appimage.cdx.json');
        expect(commandReleaseFiles({ root, legattice, outDir: out, targets: 'x86_64-pc-windows-msvc', include: [a, b], run }, quiet)).toBe(0);
        expect(calls[1].args.slice(-4)).toEqual(['--targets', 'x86_64-pc-windows-msvc', '--include', `${a},${b}`]);
        expect(commandReleaseFiles({ root, legattice, outDir: out, targets: null, include: [], run: fakeLegattice(legattice, 2).run }, quiet)).toBe(2);
        expect(commandReleaseFiles({ root, legattice: path.join(root, 'none'), outDir: out, targets: null, include: [], run: () => { throw new Error('must not run'); } }, { ...quiet, error: () => {} })).toBe(2);
    });

    // Sorting the findings is Legattice's (its docs/notices.md, 7); audit.test.mjs tests the tools.
    it('has Legattice sort the tools\' reports, passing --block on, and gives it no report a tool could not write', async () => {
        const legattice = path.join(root, 'legattice');
        const { calls, run } = fakeLegattice(legattice);
        const warn = [];
        const exec = async (file) => {
            if (file === 'cargo') throw Object.assign(new Error('spawn'), { stdout: '', stderr: 'error: no such command: audit\n' });
            return { stdout: '{"auditReportVersion":2,"vulnerabilities":{}}' };
        };
        expect(await commandAudit({ root, legattice, block: true, exec, run }, { ...quiet, warn: (m) => warn.push(m) })).toBe(0);
        expect(calls[0].args.slice(0, 5)).toEqual([path.join(legattice, 'src', 'scan', 'cli.mjs'), 'audit', '--product', root, '--npm-report']);
        expect(calls[0].args.slice(5)).toEqual([expect.stringMatching(/npm-audit\.json$/), '--block']);
        expect(calls[0].options.timeout).toBeGreaterThan(0); // every wait has a limit
        expect(warn).toEqual(['  [WARN] cargo audit failed: error: no such command: audit']);
        // The reports live in a temporary folder that is removed again.
        expect(fs.existsSync(path.dirname(calls[0].args[5]))).toBe(false);
        expect(await commandAudit({ root, legattice, block: false, exec, run }, { ...quiet, warn: () => {} })).toBe(0);
        expect(calls[1].args).not.toContain('--block');
        expect(await commandAudit({ root, legattice, block: false, exec, run: fakeLegattice(legattice, 1).run }, quiet)).toBe(1);
        expect(await commandAudit({ root, legattice: path.join(root, 'none'), block: false, exec, run: () => { throw new Error('must not run'); } }, { ...quiet, error: () => {} })).toBe(2);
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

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
// UTST for ARCH-LTTCE-FOS-00009 — the build workflows say each fact once:
// where Legattice is checked out from and at which ref (the local action
// checkout-legattice), which legs are Windows desktop legs and their
// architecture (the matrix field "windows"), and the product version (the
// setup job's output). Text only: the workflows are read as files, nothing
// is run, no YAML parser is added.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

const ACTION = '.github/actions/checkout-legattice/action.yml';
const USES_ACTION = 'uses: ./.github/actions/checkout-legattice';
const WORKFLOWS = fs.readdirSync(path.join(ROOT, '.github/workflows'))
    .filter((f) => f.endsWith('.yml'))
    .map((f) => `.github/workflows/${f}`);


//**************************************************************
// jobsOf
//**************************************************************
/**
 * The jobs of a workflow as { name, text }: each job is the block from its
 * two-space-indented key under `jobs:` to the next such key.
 */
function jobsOf(workflow) {
    const body = workflow.slice(workflow.indexOf('\njobs:\n'));
    const parts = body.split(/\n(?=  [A-Za-z0-9_-]+:\n)/).slice(1);
    return parts.map((text) => ({ name: text.match(/^ {2}([A-Za-z0-9_-]+):/)[1], text }));
}
// jobsOf END **************************************************


//**************************************************************
// firstCheckoutOf
//**************************************************************
/** A job's first actions/checkout step, from its `uses:` line on (null when it has none). */
function firstCheckoutOf(jobText) {
    const at = jobText.indexOf('uses: actions/checkout@');
    if (at < 0) return null;
    const rest = jobText.slice(at).split('\n    - ')[0];
    return rest;
}
// firstCheckoutOf END *****************************************


//**************************************************************
// matrixOf
//**************************************************************
/** The master matrix of buildAndTest.yml (the JSON in CONST_JSON='...'). */
function matrixOf(workflow) {
    const m = workflow.match(/CONST_JSON='(\[[\s\S]*?\])'/);
    if (!m) throw new Error('CONST_JSON not found in buildAndTest.yml');
    return JSON.parse(m[1]);
}
// matrixOf END ************************************************


describe('Legattice checkout — one place', () => {
    it('the action checks Legattice out at v1 into legattice-tool, without credentials', () => {
        const action = read(ACTION);
        expect(action).toContain('using: composite');
        expect(action).toContain('repository: blessia-blessini/legattice');
        expect(action).toMatch(/\n\s+ref: v1\n/);
        expect(action).toContain('path: legattice-tool');
        expect(action).toContain('persist-credentials: false');
    });

    it.each(WORKFLOWS)('%s checks Legattice out only through the action', (file) => {
        expect(read(file)).not.toMatch(/repository: blessia-blessini\/legattice/);
    });

    it('every Legattice checkout of the build uses the action (MSIX, AppImage, bundle, gate, notices)', () => {
        const uses = read('.github/workflows/buildAndTest.yml').split(USES_ACTION).length - 1;
        expect(uses).toBe(5);
        expect(read('.github/workflows/foss-compliance.yml')).toContain(USES_ACTION);
    });

    it.each(WORKFLOWS)('%s: a job using the action has checked out .github/actions first', (file) => {
        for (const job of jobsOf(read(file)).filter((j) => j.text.includes(USES_ACTION))) {
            const checkout = firstCheckoutOf(job.text);
            expect(checkout, `${file} job ${job.name}: no checkout of Lattice`).not.toBeNull();
            expect(job.text.indexOf('uses: actions/checkout@'), `${file} job ${job.name}: action used before the checkout`)
                .toBeLessThan(job.text.indexOf(USES_ACTION));
            if (!checkout.includes('sparse-checkout:')) continue;
            expect(checkout, `${file} job ${job.name}: sparse checkout without .github/actions`)
                .toMatch(/\n\s+(\/\*|\.github\/actions\/?)\n/);
        }
    });

    it('the job splitter sees the jobs (guards the test itself)', () => {
        const names = jobsOf(read('.github/workflows/buildAndTest.yml')).map((j) => j.name);
        expect(names).toEqual(expect.arrayContaining(['setup', 'build-and-test', 'package-msix-bundle', 'release-gate', 'notices-to-dev']));
    });
});


describe('Windows desktop legs — the matrix field "windows"', () => {
    const workflow = read('.github/workflows/buildAndTest.yml');
    const matrix = matrixOf(workflow);

    it('is set on every leg: x64 / arm64 on the Windows desktop legs, "" on all others', () => {
        const expected = { 'windows-desktop': 'x64', 'windows-arm-desktop': 'arm64' };
        expect(matrix.length).toBeGreaterThan(2);
        for (const leg of matrix) {
            expect(leg, leg.platform).toHaveProperty('windows');
            expect(leg.windows, leg.platform).toBe(expected[leg.platform] ?? '');
        }
    });

    it('no step selects the Windows legs by platform name', () => {
        expect(workflow).not.toMatch(/matrix\.config\.platform == 'windows-/);
    });

    it('the MSIX takes the leg\'s architecture from the field', () => {
        expect(workflow).toContain('MSIX_ARCH: ${{ matrix.config.windows }}');
    });
});


describe('product version — read once', () => {
    it('only the setup job reads tauri.conf.json\'s version; the MSIX steps take its output', () => {
        const workflow = read('.github/workflows/buildAndTest.yml');
        expect(workflow.split("require('./src-tauri/tauri.conf.json').version").length - 1).toBe(1);
        const setup = jobsOf(workflow).find((j) => j.name === 'setup');
        expect(setup.text).toContain("require('./src-tauri/tauri.conf.json').version");
        expect(setup.text).toContain('version: ${{ steps.version.outputs.version }}');
        expect(workflow.split('VERSION: ${{ needs.setup.outputs.version }}').length - 1).toBe(2);
    });
});


describe('matrix groups — derived from the fields, not from name lists', () => {
    const workflow = read('.github/workflows/buildAndTest.yml');
    const matrix = matrixOf(workflow);
    const names = (pred) => matrix.filter(pred).map((l) => l.platform).sort();
    const isMac = (l) => l.platform.startsWith('macos');
    const nonApple = (l) => l.windows !== '' || l.linux !== '';

    it('the field rules select the same legs as the named groups did', () => {
        expect(names(nonApple)).toEqual(['linux-arm-desktop', 'linux-desktop', 'linux-u2604-arm-desktop',
            'linux-u2604-desktop', 'windows-arm-desktop', 'windows-desktop']);
        expect(names(isMac)).toEqual(['macos-arm64', 'macos-intel']);
        expect(names((l) => nonApple(l) || isMac(l))).toHaveLength(8);
    });

    it('the jq filters use those rules and name no platform list', () => {
        expect(workflow).toContain('non-apple-os-desktops) FILTER=\'[.[] | select(.windows != "" or .linux != "")]\'');
        expect(workflow).toContain('select(.windows != "" or .linux != "" or (.platform | startswith("macos")))');
        expect(workflow).not.toMatch(/select\(\.platform == "[a-z0-9-]+"/);
    });
});


describe('build number and platform labels — stated once', () => {
    const workflow = read('.github/workflows/buildAndTest.yml');

    it('LATTICEBUILD_NO is made in step 152 and only taken by the build steps', () => {
        expect(workflow).not.toContain("format('{0} · {1}-{2}'");
        expect(workflow).toContain('echo "LATTICEBUILD_NO=$GITHUB_REF_NAME · $PLATFORM-$BUILD_NO"');
        expect(workflow.split('LATTICEBUILD_NO: ${{ steps.build-no-gen.outputs.LATTICEBUILD_NO }}').length - 1).toBe(2);
    });

    it.each(['Windows — Intel / AMD (x86-64)', 'Windows — ARM64', 'macOS — Apple Silicon (ARM64)',
        'macOS — Intel (x86-64)', 'Linux — x86-64', 'Linux — ARM64'])('the label "%s" is written once', (label) => {
        expect(workflow.split(`${label}'`).length - 1).toBe(1);
    });
});

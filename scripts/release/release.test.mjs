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

// UTST for release.mjs beyond the release plan and gate (release-plan.test.mjs):
// the job summary it writes, and Markdown escaping (markdown.mjs). Everything
// about licences, notices, SBOMs, the audit and the AppImage check is
// Legattice's and tested there.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { main, writeStepSummary } from './release.mjs';
import { escapeInline } from './markdown.mjs';


describe('writeStepSummary', () => {
    let root;
    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-summary-'));
    });
    afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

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
});

//**************************************************************
// legatticeCopySource
//**************************************************************
/**
 * Where Legattice's original of a copied function lives: LEGATTICE_DIR when
 * set (foss-compliance step 144: its checkout, which must then exist), else
 * the workspace's ../legattice when present, else null (no check possible).
 */
function legatticeCopySource(env = process.env) {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
    const dir = env.LEGATTICE_DIR ? path.resolve(root, env.LEGATTICE_DIR) : path.resolve(root, '..', 'legattice');
    const file = path.join(dir, 'src', 'notices', 'render.mjs');
    return { required: Boolean(env.LEGATTICE_DIR), file: fs.existsSync(file) ? file : null };
}
// legatticeCopySource END *************************************


/** The text of `export function <name>` up to its closing brace, line ends normalised. */
const functionText = (source, name) =>
    source.replace(/\r\n/g, '\n').match(new RegExp(`export function ${name}\\(.*?\\n\\}\\n`, 's'))?.[0] ?? null;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const copySource = legatticeCopySource();

describe('escapeInline', () => {
    it('escapes what Markdown would read as markup or HTML', () => {
        expect(escapeInline('a|b*c<d>')).toBe('a\\|b\\*c\\<d\\>');
    });

    it.runIf(copySource.file || copySource.required)('is the same function as Legattice\'s, its one definition', () => {
        expect(copySource.file, `no src/notices/render.mjs in LEGATTICE_DIR=${process.env.LEGATTICE_DIR}`).toBeTruthy();
        const original = functionText(fs.readFileSync(copySource.file, 'utf8'), 'escapeInline');
        const copy = functionText(fs.readFileSync(path.join(HERE, 'markdown.mjs'), 'utf8'), 'escapeInline');
        expect(original, 'escapeInline not found in Legattice').toBeTruthy();
        expect(copy).toBe(original);
    });
});

describe('legatticeCopySource', () => {
    it('requires the checkout LEGATTICE_DIR names, and finds none in a missing folder', () => {
        expect(legatticeCopySource({ LEGATTICE_DIR: 'no-such-folder' })).toEqual({ required: true, file: null });
    });

    it('is optional without LEGATTICE_DIR', () => {
        expect(legatticeCopySource({}).required).toBe(false);
    });
});


describe('main', () => {
    afterEach(() => vi.restoreAllMocks());

    it('refuses an unknown command with exit 2 and the release: prefix', async () => {
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(await main(['check'])).toBe(2);
        expect(err).toHaveBeenCalledWith('release: unknown command "check" (release-plan --ref <ref> | release-gate)');
    });

    it('refuses release-plan without --ref', async () => {
        const err = vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(await main(['release-plan'])).toBe(2);
        expect(err.mock.calls[0][0]).toMatch(/^release: release-plan needs --ref/);
    });
});

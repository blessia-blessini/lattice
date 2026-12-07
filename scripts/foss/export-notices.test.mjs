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

// UTST for REQ-LTTCE-FOS-00005 — the notices an exported document carries:
// the embedded-package list, matching it to foss/notices.json, the rendered text,
// and a cross-check that the list names every package export-document.ts
// actually copies into an export.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMBEDDED_FILE, EXPORT_NOTICES_FILE, loadEmbedded, renderExportNotices, selectEmbedded } from './export-notices.mjs';

const REAL_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** `texts` of a foss/notices.json: key -> body. */
const TEXTS = {
    'MIT-katex': 'MIT text of katex',
    'MIT-a': 'MIT text of a',
    'MIT-b': 'MIT text of b',
    'MIT-other': 'MIT text of other',
    'OFL-1.1': 'SIL OPEN FONT LICENSE',
    'quote-1': 'Font: SIL Open Font License',
    shared: 'shared text',
    crlf: 'line one\r\nline two\r\n',
};

/** A component of foss/notices.json (Legattice's format 1). */
const component = ({ name, version = '1.0.0', ecosystem = 'npm', texts, copyrights = [`Copyright ${name} authors`], repository = null }) => ({
    ecosystem, name, version, used: ['MIT'], repository, copyrights,
    texts: texts ?? [{ id: 'MIT', source: 'package', file: 'LICENSE', key: `MIT-${name}` }],
    additions: [],
});

/** A notice addition of such a component. */
const addition = ({ licences, copyrights = [], texts = [], quotes = [] }) => ({ topic: 'LT-cb1928bbb9', licences, copyrights, texts, quotes, unquoted: [] });


//**************************************************************
// packagesCopiedBy (cross-check helper)
//**************************************************************
/**
 * The npm packages a module's source pulls in as assets — the material an
 * export copies into the user's file. A bare specifier in a static `from`, a
 * side-effect `import '…'`, a dynamic `import(…)` or a `new URL(…)` counts
 * when it
 * - carries a Vite query (`?raw`, `?url`, `?inline`, `?raw&…`), or
 * - is the target of `new URL(…)`, which always resolves an asset, or
 * - names a file inside the package whose extension is not code
 *   (`pkg/font.woff2`, `pkg/a.css`, `pkg/template.json`) — Vite turns those
 *   into URLs or data without any query.
 * Any string literal naming `/node_modules/<pkg>/` counts too (an
 * `import.meta.glob`). Both quote styles and template literals; relative paths
 * are Lattice's own. A bare package (`from 'pkg'`) or a code file inside one is
 * code bundled into the app, not material in a file.
 *
 * Known limits, beyond what a parse of one file can see: a package that exports
 * CSS or markup as a JavaScript string, and assets imported through another
 * local module. Both would be a new kind of export material and need this
 * helper extended at the same time.
 */
function packagesCopiedBy(source) {
    const names = new Set();
    const pkgOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
    const CODE_EXT = /\.(?:[cm]?[jt]sx?)$/;
    const specifier = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\bnew\s+URL\s*\(\s*)(['"`])([^'"`]+)\2/g;
    for (const [, kind, , spec] of source.matchAll(specifier)) {
        if (spec.startsWith('.') || spec.startsWith('/')) continue;
        const [file, query] = spec.split('?');
        const pkg = pkgOf(file);
        const inside = file.slice(pkg.length + 1); // path within the package, '' for the bare package
        const assetFile = /\.[A-Za-z0-9]+$/.test(inside) && !CODE_EXT.test(inside);
        if (query !== undefined || /URL/.test(kind) || assetFile) names.add(pkg);
    }
    for (const m of source.matchAll(/(['"`])\/node_modules\/((?:@[^/'"`]+\/)?[^/'"`]+)\//g)) names.add(m[2]);
    return [...names].sort();
}
// packagesCopiedBy END ****************************************


describe('loadEmbedded', () => {
    let root;
    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), 'export-embedded-'));
        fs.mkdirSync(path.join(root, 'foss'));
    });
    afterEach(() => fs.rmSync(root, { recursive: true, force: true }));
    const write = (value) => fs.writeFileSync(path.join(root, EMBEDDED_FILE), JSON.stringify(value));

    it('reads the list', () => {
        write({ components: [{ lockKey: 'node_modules/a', material: 'stylesheet' }] });
        expect(loadEmbedded(root)).toEqual([{ lockKey: 'node_modules/a', material: 'stylesheet', topics: [] }]);
    });

    it('reads the ledger topics of a component, and refuses ones that are not topic ids (REQ-LTTCE-FOS-00008)', () => {
        write({ components: [{ lockKey: 'node_modules/a', material: 'fonts', topics: ['LT-cb1928bbb9'] }] });
        expect(loadEmbedded(root)[0].topics).toEqual(['LT-cb1928bbb9']);
        write({ components: [{ lockKey: 'node_modules/a', material: 'fonts', topics: ['OFL-1.1'] }] });
        expect(() => loadEmbedded(root)).toThrow(/"topics" of node_modules\/a/);
    });

    it.each([
        [{}],
        [{ components: [] }],
        [{ components: [{ lockKey: 'a', material: 'x' }] }],
        [{ components: [{ lockKey: 'node_modules/a' }] }],
        [{ components: [{ lockKey: 'node_modules/a', material: '' }] }],
    ])('rejects %j', (value) => {
        write(value);
        expect(() => loadEmbedded(root)).toThrow(EMBEDDED_FILE);
    });
});

describe('selectEmbedded', () => {
    const components = [component({ name: 'katex' }), component({ name: 'other' }), component({ name: 'katex', ecosystem: 'cargo' })];
    const lock = (packages) => ({ packages: Object.fromEntries(Object.entries(packages).map(([k, version]) => [k, { version }])) });

    it('matches by name and locked version, in the order of the list', () => {
        const picked = selectEmbedded(components, [
            { lockKey: 'node_modules/other', material: 'b' },
            { lockKey: 'node_modules/katex', material: 'a' },
        ], lock({ 'node_modules/other': '1.0.0', 'node_modules/katex': '1.0.0' }));
        expect(picked.map((p) => [p.component.name, p.component.ecosystem, p.material])).toEqual([
            ['other', 'npm', 'b'],
            ['katex', 'npm', 'a'],
        ]);
    });

    it('distinguishes two installed copies of one package by the version the lock file gives', () => {
        const both = [component({ name: 'katex', version: '0.1.0' }), component({ name: 'katex', version: '0.2.0' })];
        const locked = lock({ 'node_modules/katex': '0.2.0', 'node_modules/rehype-katex/node_modules/katex': '0.1.0' });
        expect(selectEmbedded(both, [{ lockKey: 'node_modules/katex', material: 'a' }], locked)[0].component.version).toBe('0.2.0');
        expect(selectEmbedded(both, [{ lockKey: 'node_modules/rehype-katex/node_modules/katex', material: 'a' }], locked)[0].component.version).toBe('0.1.0');
    });

    it('matches a scoped package, also nested under another package (review cycle 1, nit 3)', () => {
        const scoped = [component({ name: '@scope/pkg', version: '2.0.0' }), component({ name: '@scope/pkg', version: '1.0.0' })];
        const locked = lock({ 'node_modules/@scope/pkg': '2.0.0', 'node_modules/host/node_modules/@scope/pkg': '1.0.0' });
        expect(selectEmbedded(scoped, [{ lockKey: 'node_modules/@scope/pkg', material: 'a' }], locked)[0].component.version).toBe('2.0.0');
        expect(selectEmbedded(scoped, [{ lockKey: 'node_modules/host/node_modules/@scope/pkg', material: 'a' }], locked)[0].component.version).toBe('1.0.0');
    });

    it('fails for a package that is not shipped, or not in the lock file', () => {
        expect(() => selectEmbedded(components, [{ lockKey: 'node_modules/missing', material: 'a' }], lock({ 'node_modules/missing': '1.0.0' })))
            .toThrow(/node_modules\/missing.*not a shipped npm package/);
        expect(() => selectEmbedded(components, [{ lockKey: 'node_modules/katex', material: 'a' }], {})).toThrow(/not a shipped npm package/);
    });

    it('picks the notice additions a component names by topic, and fails for one it does not have (REQ-LTTCE-FOS-00008)', () => {
        const fonts = addition({ licences: ['OFL-1.1'] });
        const katex = { ...component({ name: 'katex' }), additions: [fonts] };
        const locked = lock({ 'node_modules/katex': '1.0.0' });
        expect(selectEmbedded([katex], [{ lockKey: 'node_modules/katex', material: 'fonts', topics: [fonts.topic] }], locked)[0].additions).toEqual([fonts]);
        expect(() => selectEmbedded([katex], [{ lockKey: 'node_modules/katex', material: 'fonts', topics: ['LT-0000000000'] }], locked))
            .toThrow(/topic LT-0000000000 of "node_modules\/katex" has no notice addition/);
    });
});

describe('renderExportNotices', () => {
    it('names each component with its material, licence, copyright and source', () => {
        const c = component({ name: 'katex', version: '0.18.2', repository: 'https://example.org/katex' });
        const text = renderExportNotices([{ component: c, material: 'stylesheet and fonts' }], TEXTS);
        expect(text).toMatch(/^- katex 0\.18\.2 \(stylesheet and fonts\): MIT\n {2}Copyright katex authors\n {2}Source: https:\/\/example\.org\/katex$/m);
        expect(text).toMatch(/^---- MIT licence text \(katex\) ----\n\nMIT text of katex$/m);
        expect(text.endsWith('\n')).toBe(true);
    });

    it('joins the licences used with AND', () => {
        const c = { ...component({ name: 'a' }), used: ['MIT', 'OFL-1.1'] };
        expect(renderExportNotices([{ component: c, material: 'x' }], TEXTS)).toMatch(/^- a 1\.0\.0 \(x\): MIT AND OFL-1\.1$/m);
    });

    it('adds the licence, copyright lines, text and excerpts of a notice addition (REQ-LTTCE-FOS-00008)', () => {
        const fonts = addition({ licences: ['OFL-1.1'], copyrights: ['Copyright (c) 2009-2010 Design Science, Inc.'], texts: [{ id: 'OFL-1.1', key: 'OFL-1.1' }], quotes: [{ files: ['src/a.ts'], key: 'quote-1' }] });
        const text = renderExportNotices([{ component: component({ name: 'katex' }), material: 'fonts', additions: [fonts] }], TEXTS);
        expect(text).toMatch(/^ {2}Also: OFL-1\.1\n {4}Copyright \(c\) 2009-2010 Design Science, Inc\.$/m);
        expect(text).toMatch(/^---- OFL-1\.1 licence text \(katex\) ----\n\nSIL OPEN FONT LICENSE$/m);
        // An excerpt from the code is labelled as one, not as a licence text (review cycle 1).
        expect(text).toMatch(/^---- OFL-1\.1 as found in the code \(katex\) ----\n\nFont: SIL Open Font License$/m);
        expect(text.match(/^---- OFL-1\.1 licence text/gm)).toHaveLength(1);
    });

    it('lists the licence ids of a text sorted, whatever order the addition gives (review cycle 2)', () => {
        const both = addition({ licences: ['OFL-1.1', 'MIT'], quotes: [{ files: ['a'], key: 'quote-1' }] });
        const text = renderExportNotices([{ component: component({ name: 'katex' }), material: 'fonts', additions: [both] }], TEXTS);
        expect(text).toMatch(/^---- MIT, OFL-1\.1 as found in the code \(katex\) ----$/m);
    });

    it('prints an identical licence text once, naming every component that uses it', () => {
        const same = [{ id: 'MIT', source: 'package', file: 'LICENSE', key: 'shared' }];
        const text = renderExportNotices([
            { component: component({ name: 'a', texts: same }), material: 'x' },
            { component: component({ name: 'b', texts: same }), material: 'y' },
        ], TEXTS);
        expect(text.match(/shared text/g)).toHaveLength(1);
        expect(text).toMatch(/---- MIT licence text \(a, b\) ----/);
    });

    it('names a component once under a text it uses twice', () => {
        const twice = [{ id: 'MIT', source: 'package', file: 'LICENSE', key: 'shared' }, { id: 'MIT', source: 'package', file: 'LICENSE.md', key: 'shared' }];
        const text = renderExportNotices([{ component: component({ name: 'a', texts: twice }), material: 'x' }], TEXTS);
        expect(text).toMatch(/---- MIT licence text \(a\) ----/);
    });

    it('refuses a text key that foss/notices.json does not hold', () => {
        const c = component({ name: 'a', texts: [{ id: 'MIT', source: 'standard', key: 'MIT' }] });
        expect(() => renderExportNotices([{ component: c, material: 'x' }], {})).toThrow(/foss\/notices\.json has no text "MIT"/);
    });

    it('points at the permission for Lattice\'s own styles', () => {
        const text = renderExportNotices([{ component: component({ name: 'a' }), material: 'x' }], TEXTS);
        expect(text).toMatch(/additional permission for exported\ndocuments/);
    });

    it.each([['*/'], ['</STYLE>']])('refuses text containing %s — it would end the CSS comment or the <style> element', (bad) => {
        expect(() => renderExportNotices([{ component: component({ name: 'a', copyrights: [`Copyright ${bad}`] }), material: 'x' }], TEXTS)).toThrow(/CSS comment/);
    });

    it('normalises CRLF licence texts to LF', () => {
        const c = component({ name: 'a', texts: [{ id: 'MIT', source: 'package', file: 'LICENSE', key: 'crlf' }] });
        expect(renderExportNotices([{ component: c, material: 'x' }], TEXTS)).not.toMatch(/\r/);
    });
});

describe('the export notices on the real tree', () => {
    it('are what foss/notices.json and foss/export-embedded.json give (no "npm run foss:notices" forgotten)', () => {
        const data = JSON.parse(fs.readFileSync(path.join(REAL_ROOT, 'foss', 'notices.json'), 'utf8'));
        const lock = JSON.parse(fs.readFileSync(path.join(REAL_ROOT, 'package-lock.json'), 'utf8'));
        const text = renderExportNotices(selectEmbedded(data.components, loadEmbedded(REAL_ROOT), lock), data.texts);
        const committed = fs.readFileSync(path.join(REAL_ROOT, EXPORT_NOTICES_FILE), 'utf8').replace(/\r\n/g, '\n');
        expect(committed).toBe(text);
    });
});

describe('packagesCopiedBy (the cross-check parser)', () => {
    it.each([
        ["import a from 'katex/dist/katex.min.css?raw';", ['katex']],
        ['import a from "katex/dist/katex.min.css?raw";', ['katex']],
        ["import a from 'pkg/font.woff2?url';", ['pkg']],
        ["import a from 'pkg/a.css?raw&inline';", ['pkg']],
        ["const a = await import('pkg/a.css?inline');", ['pkg']],
        ['const a = await import(`pkg/a.css?raw`);', ['pkg']],
        ["const u = new URL('pkg/f.woff2?url', import.meta.url);", ['pkg']],
        ["import a from '@scope/pkg/a.css?raw';", ['@scope/pkg']],
        ["import.meta.glob('/node_modules/katex/dist/fonts/*.woff2');", ['katex']],
        ['import.meta.glob("/node_modules/@scope/pkg/x/*.css");', ['@scope/pkg']],
        ["const u = new URL('pkg/f.woff2', import.meta.url);", ['pkg']],
        ["import font from 'pkg/fonts/a.woff2';", ['pkg']],
        ["import 'pkg/a.css?raw';", ['pkg']],
        ["import data from 'pkg/template.json';", ['pkg']],
        ["import sheet from '@scope/pkg/dist/a.css';", ['@scope/pkg']],
    ])('finds the package in %s', (source, expected) => {
        expect(packagesCopiedBy(source)).toEqual(expected);
    });

    it.each([
        ["import a from '../preview-theme.css?raw';"],
        ["import a from './export-notices.generated.txt?raw';"],
        ["import { x } from 'some-library';"],
        ["import { y } from './preview-theme';"],
        ["import Chart from 'chart.js';"],
        ["import { z } from 'pkg/dist/module.js';"],
        ["import { z } from 'pkg/sub/module';"],
        ["import type { T } from '@scope/pkg';"],
        ["const m = await import('pkg/lazy.mjs');"],
    ])('ignores Lattice\'s own files and plain code imports: %s', (source) => {
        expect(packagesCopiedBy(source)).toEqual([]);
    });
});

describe('foss/export-embedded.json on the real tree', () => {
    it('lists exactly the packages export-document.ts copies into an export', () => {
        const source = fs.readFileSync(path.join(REAL_ROOT, 'src', 'lib', 'export-document.ts'), 'utf8');
        const copied = packagesCopiedBy(source);
        const listed = loadEmbedded(REAL_ROOT).map((c) => c.lockKey.slice('node_modules/'.length)).sort();
        expect(copied.length).toBeGreaterThan(0); // the parser still sees the imports at all
        expect(listed).toEqual(copied);
    });
});

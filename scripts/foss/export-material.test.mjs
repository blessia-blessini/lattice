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

// UTST for REQ-LTTCE-FOS-00005 — the export notices list every package
// export-document.ts copies into an export: the list in the settings
// "embedded" of foss/notices-config.json, from which Legattice writes the
// export notices (its docs/notices.md 2.5; matching and rendering are tested
// there), equals the packages a parse of export-document.ts finds.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

const REAL_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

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

//**************************************************************
// listedForExport
//**************************************************************
/** The packages of the export notices: settings "embedded" of foss/notices-config.json. */
function listedForExport() {
    const config = JSON.parse(fs.readFileSync(path.join(REAL_ROOT, 'foss', 'notices-config.json'), 'utf8'));
    const entry = (config.embedded ?? []).find((e) => e.output === 'src/lib/export-notices.generated.txt');
    return (entry?.components ?? []).map((c) => c.lockKey.slice('node_modules/'.length)).sort();
}
// listedForExport END *****************************************

describe('the export notices list on the real tree', () => {
    it('names exactly the packages export-document.ts copies into an export', () => {
        const source = fs.readFileSync(path.join(REAL_ROOT, 'src', 'lib', 'export-document.ts'), 'utf8');
        const copied = packagesCopiedBy(source);
        const listed = listedForExport();
        expect(copied.length).toBeGreaterThan(0); // the parser still sees the imports at all
        expect(listed).toEqual(copied);
    });
});

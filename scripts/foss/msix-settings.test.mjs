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
// UTST for REQ-LTTCE-FOS-00001 (ARCH-LTTCE-FOS-00001) — the Microsoft Store
// package carries what the installers carry: Legattice's msix command packs
// the files of the settings "msix" (foss/notices-config.json), Tauri's
// installers the map tauri.conf.json -> bundle.resources. The two lists are
// kept in two files, so this test holds them together: every resource is in
// the package, at the same place next to the exe. JSON only.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));


describe('foss/notices-config.json "msix"', () => {
    const msix = readJson('foss/notices-config.json').msix;
    const resources = readJson('src-tauri/tauri.conf.json').bundle.resources;

    it('packs every bundled resource of tauri.conf.json, at the same place next to the exe', () => {
        const packed = msix.files.map((f) => `${path.posix.normalize(f.from)} -> ${f.to}`);
        for (const [from, to] of Object.entries(resources)) {
            expect(packed).toContain(`${path.posix.normalize(path.posix.join('src-tauri', from))} -> ${to}`);
        }
    });

    it('packs the release exe and the logos the manifest names', () => {
        const manifest = fs.readFileSync(path.join(ROOT, msix.manifest), 'utf8');
        const places = msix.files.map((f) => f.to);
        expect(places).toContain('lattice.exe');
        for (const logo of manifest.matchAll(/"(Assets\\[^"]+\.png)"/g)) {
            expect(places).toContain(logo[1].replace(/\\/g, '/'));
        }
        // The build writes the exe (src-tauri/target/) and the logos (npx tauri icon, src-tauri/icons/,
        // gitignored); everything else is a file of the repository.
        const built = (from) => from.startsWith('src-tauri/target/') || from.startsWith('src-tauri/icons/');
        for (const f of msix.files.filter((f) => !built(f.from))) expect(fs.existsSync(path.join(ROOT, f.from)), f.from).toBe(true);
    });
});

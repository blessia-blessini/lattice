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

// UTST for REQ-LTTCE-FOS-00006 — Lattice's own decisions in its FOSS data:
// which Ubuntu packages the Linux AppImage may carry, and what the notices
// say about them. JSON and Markdown only; the check of a built AppImage
// against this data is Legattice's appimage command (CI, Linux build legs),
// and whether foss/notices.json is up to date is Legattice's gate.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const APPIMAGE_LIST_FILE = 'foss/appimage-packages.json';


describe('foss/appimage-packages.json', () => {
    const list = readJson(APPIMAGE_LIST_FILE);
    const names = list.packages.map((p) => p.package);

    it('has a passing policy result in the committed foss/notices.json, every package and only those', () => {
        const judged = readJson('foss/notices.json').systemPackages ?? [];
        expect(judged.map((p) => p.name).sort()).toEqual([...names].sort());
        expect(judged.filter((p) => !p.evaluation.pass).map((p) => `${p.name}: ${p.evaluation.problems.join('; ')}`)).toEqual([]);
    });

    it('does not list the TIFF path that brought GPL-2.0-or-later libjbig in', () => {
        for (const gone of ['libjbig0', 'libtiff6', 'liblerc4', 'libdeflate0']) expect(names).not.toContain(gone);
    });

    it('lists the packages that own only GIO modules or the SVG loader (CI run 39650213160 found them unlisted)', () => {
        for (const pkg of ['dconf-gsettings-backend', 'glib-networking', 'librsvg2-common']) expect(names).toContain(pkg);
    });

    it("names Lattice's own files and the build's files for Legattice's AppImage check", () => {
        expect(list.own).toEqual(expect.arrayContaining(['usr/bin/lattice', 'usr/lib/lattice/**']));
        expect(list.generated).toEqual(expect.arrayContaining(['AppRun', 'usr/share/glib-2.0/schemas/gschemas.compiled']));
    });
});

describe('the AppImage bundler parts in foss/extra-components.json', () => {
    it('name AppRun, its hook and exactly one reviewed runtime commit', () => {
        const parts = readJson('foss/extra-components.json').components.filter((c) => c.appImage).map((c) => c.appImage);
        expect(parts.flatMap((a) => a.files ?? []).sort()).toEqual(['AppRun.wrapped', 'apprun-hooks/linuxdeploy-plugin-gtk.sh']);
        const commits = parts.map((a) => a.runtimeCommit).filter(Boolean);
        expect(commits).toHaveLength(1);
        expect(commits[0]).toMatch(/^[0-9a-f]{7,40}$/);
    });
});

describe('the AppImage section of the notices (settings "systemPackages", written by Legattice)', () => {
    const { heading, intro, list } = readJson('foss/notices-config.json').systemPackages;
    const lines = [`## ${heading}`, ...intro].join('\n');

    it('takes the AppImage package list', () => {
        expect(list).toBe(APPIMAGE_LIST_FILE);
    });

    it('carries the written offer with the contact and the Ubuntu source archive', () => {
        expect(lines).toMatch(/^## Linux AppImage system libraries$/m);
        expect(lines).toMatch(/\*\*Written offer\.\*\*.*at least three years.*blessia AT blessini\.com/);
        expect(lines).toContain('https://launchpad.net/ubuntu/+source/');
    });

    it('keeps every placeholder in a code span, where Markdown cannot take it for an HTML tag', () => {
        expect(lines).toContain('`https://launchpad.net/ubuntu/+source/<source package>/<version>`');
        const outsideCode = lines.replace(/`[^`]*`/g, '');
        expect(outsideCode).not.toMatch(/<[A-Za-z/][^>]*>/);
    });

    it('scopes the Ubuntu source pointer to the Ubuntu packages and names the runtime repository', () => {
        expect(lines).toMatch(/sources of the Ubuntu packages below are also available from Ubuntu/);
        expect(lines).toContain('`https://github.com/AppImage/type2-runtime`');
        expect(lines).toMatch(/system libraries and data files below/);
    });

    it('says where the copyright files and the licence texts they point to are', () => {
        expect(lines).toContain('`usr/share/doc/<package>/copyright`');
        expect(lines).toContain('`usr/share/common-licenses/`');
    });
});

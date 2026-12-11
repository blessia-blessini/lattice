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

// UTST for REQ-LTTCE-FOS-00007 — audit.mjs: running the two audit tools
// and saving their reports. Sorting the findings is Legattice's `audit`
// and tested there (its test/notices/audit.test.mjs).

import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AUDIT_TIMEOUT_MS, AUDIT_TOOLS, runAuditTool, writeAuditReports } from './audit.mjs';

const [NPM, CARGO] = AUDIT_TOOLS;


describe('runAuditTool', () => {
    it('runs npm audit through the shell as one constant line, cargo audit on src-tauri/Cargo.lock', async () => {
        const calls = [];
        const exec = async (file, args, options) => {
            calls.push({ file, args, options });
            return { stdout: '{}' };
        };
        await runAuditTool(NPM, '/repo', exec);
        await runAuditTool(CARGO, '/repo', exec);
        expect(calls[0]).toMatchObject({ file: 'npm audit --json --package-lock-only', args: [], options: { cwd: '/repo', shell: true } });
        expect(calls[1]).toMatchObject({ file: 'cargo', args: ['audit', '--json', '--file', path.join('src-tauri', 'Cargo.lock')], options: { shell: false } });
        // every wait has a limit
        expect(calls.map((c) => c.options.timeout)).toEqual([AUDIT_TIMEOUT_MS, AUDIT_TIMEOUT_MS]);
    });

    it('fails a run stopped at the time limit, even with partial output', async () => {
        const stopped = async () => { throw Object.assign(new Error('timeout'), { killed: true, signal: 'SIGTERM', stdout: '{"partial', stderr: '' }); };
        await expect(runAuditTool(CARGO, '/repo', stopped)).rejects.toThrow('cargo audit failed: did not finish within 10 minutes');
    });

    it('accepts a report from a tool that exits 1 because it found something', async () => {
        const exec = async () => { throw Object.assign(new Error('exit 1'), { stdout: '{"ok":1}', stderr: '' }); };
        await expect(runAuditTool(NPM, '/repo', exec)).resolves.toBe('{"ok":1}');
    });

    it('fails with the error line of stderr when the tool cannot run, else its last line, and on no output', async () => {
        // The real cargo output when cargo-audit is not installed.
        const missing = async () => { throw Object.assign(new Error('spawn'), { stdout: '', stderr: 'error: no such command: `audit`\n\n\thelp: find a package to install `audit` with `cargo search cargo-audit`\n' }); };
        await expect(runAuditTool(CARGO, '/repo', missing)).rejects.toThrow('cargo audit failed: error: no such command: `audit`');
        const other = async () => { throw Object.assign(new Error('spawn'), { stdout: '', stderr: 'Fetching advisory database\nnetwork unreachable\n' }); };
        await expect(runAuditTool(CARGO, '/repo', other)).rejects.toThrow('cargo audit failed: network unreachable');
        await expect(runAuditTool(NPM, '/repo', async () => ({ stdout: '  ' }))).rejects.toThrow('npm audit failed: no output');
    });
});


describe('writeAuditReports', () => {
    let dir;
    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-reports-'));
    });
    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

    it('writes each report and names it for Legattice; a tool that cannot report is left out, with its error', async () => {
        const exec = async (file) => {
            if (file === 'cargo') throw Object.assign(new Error('spawn'), { stdout: '', stderr: 'error: no such command: `audit`\n' });
            return { stdout: '{"auditReportVersion":2}' };
        };
        const { args, errors } = await writeAuditReports({ root: '/repo', dir, exec });
        expect(args).toEqual(['--npm-report', path.join(dir, 'npm-audit.json')]);
        expect(fs.readFileSync(path.join(dir, 'npm-audit.json'), 'utf8')).toBe('{"auditReportVersion":2}');
        expect(errors).toEqual(['cargo audit failed: error: no such command: `audit`']);
    });

    it('writes both reports and passes both on when both tools report', async () => {
        const exec = async (file) => ({ stdout: file === 'cargo' ? '{"database":{}}' : '{"auditReportVersion":2}' });
        const { args, errors } = await writeAuditReports({ root: '/repo', dir, exec });
        expect(args).toEqual(['--npm-report', path.join(dir, 'npm-audit.json'), '--cargo-report', path.join(dir, 'cargo-audit.json')]);
        expect(fs.readFileSync(path.join(dir, 'cargo-audit.json'), 'utf8')).toBe('{"database":{}}');
        expect(errors).toEqual([]);
    });
});

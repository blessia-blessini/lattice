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
/// Vulnerability audit: the two tools (audit.mjs)
///
/// IMPL-LTTCE-FOS-00007 — REQ-LTTCE-FOS-00007. Runs `npm audit --json`
/// (GitHub advisory database) and `cargo audit --json` (RustSec) and saves
/// their reports. Legattice's `audit` command sorts the findings against
/// foss/notices.json and foss/advisory-exceptions.json (Legattice's
/// docs/notices.md, 7): Lattice keeps only which tools run, and how.

import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/** Time limit per tool run: cargo audit fetches the RustSec database first. */
export const AUDIT_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * The two tools. `npm audit` reads package-lock.json only, development
 * packages included -- Legattice decides what ships. npm goes through a
 * shell because on Windows it is a .cmd script; its command line is one
 * constant string (Node deprecates arguments next to `shell`, DEP0190).
 * `cargo audit` needs the cargo-audit binary on PATH and fetches the
 * RustSec database.
 */
export const AUDIT_TOOLS = Object.freeze([
    Object.freeze({ label: 'npm audit', option: '--npm-report', report: 'npm-audit.json', file: 'npm audit --json --package-lock-only', args: [], shell: true }),
    Object.freeze({ label: 'cargo audit', option: '--cargo-report', report: 'cargo-audit.json', file: 'cargo', args: ['audit', '--json', '--file', path.join('src-tauri', 'Cargo.lock')], shell: false }),
]);


//**************************************************************
// runAuditTool
//**************************************************************
/**
 * Runs one audit tool and returns what it printed. Both tools exit 1 when
 * they find a vulnerability, so a non-zero exit with output on stdout is a
 * report, not a failure. A run stopped at the time limit or by a signal is a
 * failure, even with partial output. The limit is a timer of its own: it
 * settles the run at the limit even when a grandchild (npm under the shell,
 * cargo-audit under cargo) keeps the output pipes open, stops the direct
 * child and closes this side of its pipes, so this process can still exit; a
 * grandchild left running ends with the CI job.
 * @param {typeof AUDIT_TOOLS[number]} tool
 * @param {string} root repository root
 * @param {typeof execFileAsync} [exec] injectable for tests
 * @param {number} [limitMs] the time limit, injectable for tests
 * @returns {Promise<string>} the report
 * @throws {Error} when the tool cannot run or prints nothing
 */
export async function runAuditTool(tool, root, exec = execFileAsync, limitMs = AUDIT_TIMEOUT_MS) {
    let timer;
    try {
        const running = exec(tool.file, tool.args, { cwd: root, shell: tool.shell, maxBuffer: 64 * 1024 * 1024 });
        const limit = new Promise((_, reject) => {
            timer = setTimeout(() => {
                const child = running.child;
                child?.kill();
                // A grandchild may hold the pipes; closing this side lets this process exit.
                for (const stream of [child?.stdin, child?.stdout, child?.stderr]) stream?.destroy();
                child?.unref?.();
                reject(Object.assign(new Error('time limit'), { killed: true }));
            }, limitMs);
        });
        const { stdout } = await Promise.race([running, limit]);
        if (stdout.trim()) return stdout;
        throw Object.assign(new Error('no output'), { stdout, stderr: '' });
    } catch (e) {
        if (e.killed) throw new Error(`${tool.label} failed: did not finish within ${limitMs / 1000} seconds`);
        if (e.signal) throw new Error(`${tool.label} failed: stopped by ${e.signal}`);
        if (typeof e.stdout === 'string' && e.stdout.trim()) return e.stdout;
        // cargo puts a "help:" line after its "error:" line; the error says more.
        const lines = (e.stderr?.toString().trim() || e.message || '').toString().trim().split('\n').map((l) => l.trim());
        throw new Error(`${tool.label} failed: ${lines.find((l) => /^error\b/i.test(l)) ?? lines.pop()}`);
    } finally {
        clearTimeout(timer);
    }
}
// runAuditTool END ********************************************


//**************************************************************
// writeAuditReports
//**************************************************************
/**
 * Runs every tool and writes each report into `dir`.
 * @param {object} options
 * @param {string} options.root repository root
 * @param {string} options.dir folder for the reports
 * @param {typeof execFileAsync} [options.exec]
 * @returns {Promise<{args: string[], errors: string[]}>} Legattice's report
 *   options, and the tools that could not report (Legattice then says "not audited")
 */
export async function writeAuditReports({ root, dir, exec }) {
    const args = [];
    const errors = [];
    for (const tool of AUDIT_TOOLS) {
        try {
            const file = path.join(dir, tool.report);
            fs.writeFileSync(file, await runAuditTool(tool, root, exec));
            args.push(tool.option, file);
        } catch (e) {
            errors.push(e.message);
        }
    }
    return { args, errors };
}
// writeAuditReports END ***************************************

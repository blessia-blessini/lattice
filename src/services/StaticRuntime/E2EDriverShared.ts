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
//**************************************************************
// E2EDriverShared
//**************************************************************
/**
 * What every E2E driver (`*E2EDriver.ts`, test tooling started by
 * `StaticRuntime.dev.ts`; it never ships) shares: the file signals it
 * exchanges with `e2e_harness.rs`, a sleep, and polling with a limit.
 */
import { invoke } from "@tauri-apps/api/core";

/** The surroundings every driver needs; each driver's deps extend it, fakes replace it in tests. */
export interface E2EFileDeps {
    /** Whether a harness signal (a directory, relative to the working directory) exists. */
    isDir: (path: string) => Promise<unknown>;
    writeText: (path: string, content: string) => Promise<void>;
    sleep: (ms: number) => Promise<void>;
}

/** The real `E2EFileDeps`: the app's `is_dir` / `write_text_file` commands and a timer. */
export const e2eFileDeps: E2EFileDeps = {
    isDir: (path) => invoke('is_dir', { path }),
    writeText: async (path, content) => { await invoke('write_text_file', { path, content }); },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};


//**************************************************************
// isSignal
//**************************************************************
/** Whether the harness signal `path` exists — only a literal `true` from `isDir` counts. */
export const isSignal = async (deps: Pick<E2EFileDeps, 'isDir'>, path: string): Promise<boolean> =>
    (await deps.isDir(path)) === true;
// isSignal END ************************************************


//**************************************************************
// waitUntil
//**************************************************************
/** Poll `condition` every `pollMs` until it holds or `timeoutMs` has passed. */
export const waitUntil = async (
    condition: () => Promise<boolean> | boolean,
    timeoutMs: number,
    pollMs: number,
    sleep: (ms: number) => Promise<void>,
): Promise<boolean> => {
    const polls = Math.max(1, Math.ceil(timeoutMs / pollMs));
    for (let i = 0; i < polls; i++) {
        if (await condition()) return true;
        await sleep(pollMs);
    }
    return condition();
};
// waitUntil END ***********************************************
// E2EDriverShared END *****************************************

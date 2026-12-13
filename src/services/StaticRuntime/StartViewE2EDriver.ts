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
// StartViewE2EDriver
//**************************************************************
/**
 * Frontend half of the `start_view` scenario in
 * `src-tauri/examples/e2e_harness.rs` (STST for REQ-LTTCE-WIN-00003): reports
 * the view the real window started in, read from the `data-view-mode`
 * attribute the real App renders.
 *
 * Imported only by `StaticRuntime.dev.ts`. Release bundles resolve
 * `@services/StaticRuntime` to `StaticRuntime.prod.ts` (vite.config.ts), so
 * this module never ships.
 *
 * Files and folders the harness and this driver wait on — paths relative to the
 * app's working directory (the repo root under the harness). `e2e_harness.rs`
 * writes down the same paths itself (the two cannot import each other);
 * `E2EProtocol.test.ts` checks they are the same:
 *
 * | Name                  | Direction     | Meaning                                   |
 * | --------------------- | ------------- | ----------------------------------------- |
 * | `e2e_start_view/`     | harness → app | scenario active; checked once at startup  |
 * | `e2e_start_view.txt`  | app → harness | the view mode the window settled in       |
 *
 * Every window starts in Edit and the settings arrive a moment later, so the
 * driver waits for the view to leave Edit, lets it settle (a second, wrong
 * change would show), then reports. A view that never leaves Edit is reported
 * as `edit` after the timeout — the harness only expects other views.
 */
import { E2EFileDeps, e2eFileDeps, isSignal, waitUntil } from "./E2EDriverShared";
import { VIEW_EDIT } from "../../lib/view-mode";

export const START_VIEW_E2E_MARKER = 'e2e_start_view';
export const START_VIEW_E2E_REPORT = 'e2e_start_view.txt';

/** What the driver needs from its surroundings; replaced by fakes in tests. */
export interface StartViewE2EDeps extends E2EFileDeps {
    /** The window's `data-view-mode`, or null when the App is not mounted. */
    viewMode: () => string | null;
}

export interface StartViewE2ETiming {
    pollMs: number;
    /** How long the view may take to leave Edit. */
    changeTimeoutMs: number;
    /** How long to keep watching after it changed. */
    settleMs: number;
}

export const START_VIEW_E2E_TIMING: StartViewE2ETiming = {
    pollMs: 100,
    changeTimeoutMs: 15_000,
    settleMs: 1_500,
};

const defaultDeps: StartViewE2EDeps = {
    ...e2eFileDeps,
    viewMode: () => document.querySelector('.main-content')?.getAttribute('data-view-mode') ?? null,
};


//**************************************************************
// runStartViewE2EDriver
//**************************************************************
/**
 * Does nothing unless the harness created `e2e_start_view/` before launch —
 * so `tauri dev` and every other scenario pay one `is_dir` call and no more.
 * Never throws — a failure is reported through the report file or the log.
 */
export const runStartViewE2EDriver = async (
    deps: StartViewE2EDeps = defaultDeps,
    timing: StartViewE2ETiming = START_VIEW_E2E_TIMING,
): Promise<void> => {
    try {
        if (!(await isSignal(deps, START_VIEW_E2E_MARKER))) return;
        console.log("[TEST] start view scenario active");

        await waitUntil(() => { const mode = deps.viewMode(); return mode !== null && mode !== VIEW_EDIT; },
            timing.changeTimeoutMs, timing.pollMs, deps.sleep);
        await deps.sleep(timing.settleMs);
        await deps.writeText(START_VIEW_E2E_REPORT, deps.viewMode() ?? 'ERROR: the App is not mounted');
    } catch (e) {
        console.error("[TEST] start view driver failed:", e);
    }
};
// runStartViewE2EDriver END ***********************************

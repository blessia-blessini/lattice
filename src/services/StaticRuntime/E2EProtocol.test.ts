// LEGAL NOTE:
// LATTICE (tm) - The Portable and standard Markdown Editor
// Copyright (C) 2026 Owner of blessini.com (a.k.a Blessia)
// See LICENCE file in GitHUB root folder of the repository.
// END OF NOTE

// The harness (src-tauri/examples/e2e_harness.rs, Rust) and the app-side
// drivers (*E2EDriver.ts) wait for each other on files and folders in the repo
// root. The two cannot import each other, so each writes down those paths and
// the copy button labels itself. This test checks both sides are the same, and the timing
// pairing of the copy_diagram scenario (docs/60-test-strategy.md, "One clock").
// A rename on one side fails here at once instead of as an E2E timeout.
// Test tooling only; nothing here ships.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import {
    COPY_DIAGRAM_E2E_MARKER, COPY_DIAGRAM_E2E_TARGETS, COPY_DIAGRAM_E2E_BUTTONS, COPY_DIAGRAM_E2E_TIMING,
    copyDiagramE2EClickSignal, copyDiagramE2EDoneFile,
} from './CopyDiagramE2EDriver';
import { DAILY_NOTE_E2E_MARKER, dailyNoteE2EClickSignal, dailyNoteE2EDoneFile } from './DailyNoteE2EDriver';
import { START_VIEW_E2E_MARKER, START_VIEW_E2E_REPORT } from './StartViewE2EDriver';

// Read once while the file is collected, not inside a test: a slow disk then
// cannot run into a test's time limit (a read inside a test took 5 s on a
// busy CI runner, 2026-12-13).
const HARNESS = readFileSync(resolve(__dirname, '../../../src-tauri/examples/e2e_harness.rs'), 'utf8');


//**************************************************************
// rustMatch
//**************************************************************
/** The first capture of `re` in the harness source; fails the test, naming `what`, when absent. */
const rustMatch = (re: RegExp, what: string): string => {
    const m = HARNESS.match(re);
    expect(m, `${what} not found in e2e_harness.rs`).not.toBeNull();
    return m![1];
};
// rustMatch END ***********************************************


/** A Rust `const NAME: &str = "…";` of the harness. */
const rustStr = (name: string): string => rustMatch(new RegExp(`const ${name}: &str = "([^"]*)";`), name);

/** A Rust `fn name(n: u32) -> String { format!("…{n}…") }` of the harness, evaluated for `n`. */
const rustSignal = (name: string, n: number): string =>
    rustMatch(new RegExp(`fn ${name}\\(n: u32\\) -> String \\{ format!\\("([^"]*)"\\) \\}`), name).replace('{n}', String(n));


describe('E2E wait paths — the harness and the drivers use the same files and folders', () => {
    it.each([
        ['COPY_DIAGRAM_E2E_MARKER', COPY_DIAGRAM_E2E_MARKER],
        ['COPY_DIAGRAM_E2E_TARGETS', COPY_DIAGRAM_E2E_TARGETS],
        ['DAILY_NOTE_E2E_MARKER', DAILY_NOTE_E2E_MARKER],
        ['START_VIEW_E2E_MARKER', START_VIEW_E2E_MARKER],
        ['START_VIEW_E2E_REPORT', START_VIEW_E2E_REPORT],
    ])('%s', (name, ts) => {
        expect(rustStr(name)).toBe(ts);
    });

    it.each([
        ['copy_diagram_click_signal', copyDiagramE2EClickSignal],
        ['copy_diagram_done_file', copyDiagramE2EDoneFile],
        ['daily_note_click_signal', dailyNoteE2EClickSignal],
        ['daily_note_done_file', dailyNoteE2EDoneFile],
    ])('%s(n)', (name, ts) => {
        for (const n of [1, 3]) expect(rustSignal(name, n)).toBe(ts(n));
    });

    it('the copy buttons, in click order (COPY_DIAGRAM_BUTTONS)', () => {
        const list = rustMatch(/const COPY_DIAGRAM_BUTTONS: \[&str; \d+\] = \[([^\]]*)\];/, 'COPY_DIAGRAM_BUTTONS');
        const labels = [...list.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
        expect(labels).toEqual([...COPY_DIAGRAM_E2E_BUTTONS]);
    });
});


describe('copy_diagram timing — one clock (docs/60-test-strategy.md)', () => {
    it('the driver waits for a click signal longer than the harness PowerShell calls between two clicks', () => {
        const limitMs = Number(rustMatch(/const POWERSHELL_LIMIT: Duration = Duration::from_secs\((\d+)\);/, 'POWERSHELL_LIMIT')) * 1000;
        const calls = Number(rustMatch(/const HARNESS_CALLS_PER_CLICK: u32 = (\d+);/, 'HARNESS_CALLS_PER_CLICK'));
        expect(limitMs).toBeGreaterThan(0);
        expect(calls).toBeGreaterThanOrEqual(3); // read the clipboard, clear it, click
        expect(COPY_DIAGRAM_E2E_TIMING.signalTimeoutMs).toBeGreaterThan(calls * limitMs);
    });
});

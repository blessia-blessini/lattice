// LEGAL NOTE:
// LATTICE (tm) - The Portable and standard Markdown Editor
// Copyright (C) 2026 Owner of blessini.com (a.k.a Blessia)
// See LICENCE file in GitHUB root folder of the repository.
// END OF NOTE

// Tests of what the E2E drivers share (test tooling; it never ships).

import { describe, it, expect, vi } from 'vitest';
import { isSignal, waitUntil } from './E2EDriverShared';

describe('waitUntil', () => {
    it('returns true as soon as the condition holds, without sleeping further', async () => {
        const sleep = vi.fn(async () => {});
        let calls = 0;
        expect(await waitUntil(() => ++calls >= 3, 1000, 10, sleep)).toBe(true);
        expect(calls).toBe(3);
        expect(sleep).toHaveBeenCalledTimes(2);
    });

    it('gives up after timeoutMs / pollMs polls and one last look', async () => {
        const sleep = vi.fn(async () => {});
        const condition = vi.fn(async () => false);
        expect(await waitUntil(condition, 100, 10, sleep)).toBe(false);
        expect(sleep).toHaveBeenCalledTimes(10);
        expect(condition).toHaveBeenCalledTimes(11);
    });

    it('polls at least once for a timeout shorter than the poll interval', async () => {
        const sleep = vi.fn(async () => {});
        const condition = vi.fn(() => false);
        expect(await waitUntil(condition, 1, 50, sleep)).toBe(false);
        expect(sleep).toHaveBeenCalledWith(50);
        expect(condition).toHaveBeenCalledTimes(2);
    });
});

describe('isSignal', () => {
    it('counts only a literal true from isDir', async () => {
        for (const [answer, expected] of [[true, true], ['true', false], [1, false], [null, false], [false, false]] as const) {
            expect(await isSignal({ isDir: async () => answer }, 'x')).toBe(expected);
        }
    });
});

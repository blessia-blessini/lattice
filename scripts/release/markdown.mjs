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

/// Markdown for the job summaries (markdown.mjs)
///
/// Pure.
///
/// escapeInline is a COPY of Legattice's (src/notices/render.mjs), which is
/// the one definition: edit it there, then copy it here. Lattice may not
/// import Legattice (the release plan runs without a checkout of it), so the
/// copy is guarded instead: release.test.mjs fails when the two differ, checked
/// against the Legattice checkout of foss-compliance step 144 and, locally,
/// ../legattice.

// DO NOT CHANGE THE CODE HERE -> IT IS "A CACHED COPY" of
//   legattice's src/notices/render.mjs
//   Edit it there and then copy here
//   ==> IF YOU DO NOT COPY IT THE TEST WILL FAIL AND REMIND YOU

//**************************************************************
// escapeInline
//**************************************************************
/**
 * Escapes Markdown control characters in inline text and table cells.
 * `_` is left alone: GFM does not emphasise inside words, and crate names
 * such as windows_x86_64_msvc stay readable in the raw file.
 */
export function escapeInline(text) {
    return String(text).replace(/([\\`*[\]<>|])/g, '\\$1');
}
// escapeInline END ********************************************

// DO NOT CHANGE THE CODE ABOVE  -> IT IS "A CACHED COPY" of
//   THIS IS MANUAL "DRY" in action
//   legattice's src/notices/render.mjs
//   Edit it there and then copy here
//   ==> IF YOU DO NOT COPY IT THE TEST WILL FAIL AND REMIND YOU

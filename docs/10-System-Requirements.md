# Lattice — System Requirements

This document captures the formal system requirements for Lattice. Each requirement is tagged with a unique
anchor comment of the form `<!--REQ-PPPPP-SSS-NNNNN-->` to support traceability to architecture and
implementation artefacts. For the ID schema definition see `11-Traceability-Requirements.md`.

---

## Table of Contents
<!-- TOC -->
- [Lattice — System Requirements](#lattice-system-requirements)
  - [Table of Contents](#table-of-contents)
  - [Chapter LNT — GFM Linter](#chapter-lnt-gfm-linter)
    - [General](#general)
    - [Severity Visualisation](#severity-visualisation)
    - [Rule: Setext Headings](#rule-setext-headings)
    - [Rule: Indented Code Block](#rule-indented-code-block)
    - [Rule: Raw HTML Block](#rule-raw-html-block)
    - [Rule: Inline HTML Tag](#rule-inline-html-tag)
    - [Rule: Table Column Mismatch](#rule-table-column-mismatch)
    - [Rule: Bare URL](#rule-bare-url)
    - [Rule: Single-Tilde Strikethrough](#rule-single-tilde-strikethrough)
    - [Rule: Loose List](#rule-loose-list)
    - [Rule: Missing Fenced Code Language Tag](#rule-missing-fenced-code-language-tag)
    - [Rule: Empty Image Alt Text](#rule-empty-image-alt-text)
    - [Rule: Duplicate Heading Text](#rule-duplicate-heading-text)
    - [Rule: Unclosed Fenced Code Block](#rule-unclosed-fenced-code-block)
  - [Chapter LNK — Preview Link Routing](#chapter-lnk-preview-link-routing)
  - [Chapter DVW — Dual-View Cursor Flash](#chapter-dvw-dual-view-cursor-flash)
  - [Chapter WSP — Show Whitespace](#chapter-wsp-show-whitespace)
  - [Chapter SET — Settings Robustness](#chapter-set-settings-robustness)
  - [Chapter CPY — Preview Copy Fidelity](#chapter-cpy-preview-copy-fidelity)
  - [Chapter SEL — Select All Scope](#chapter-sel-select-all-scope)
  - [Chapter IMP — Pasting Pictures](#chapter-imp-pasting-pictures)
  - [Chapter TBL — Spreadsheet Paste](#chapter-tbl-spreadsheet-paste)
  - [Chapter CLU — Command-Line Usage](#chapter-clu-command-line-usage)
  - [Chapter DLN — Daily Note](#chapter-dln-daily-note)
  - [Chapter VLT — Vault Selection](#chapter-vlt-vault-selection)
  - [Chapter WIN — Editor Window](#chapter-win-editor-window)
  - [Chapter RCT — Recent Files](#chapter-rct-recent-files)
  - [Chapter FOS — Third-Party Licence Compliance](#chapter-fos-third-party-licence-compliance)
  - [Chapter APT — Installing with apt](#chapter-apt-installing-with-apt)
<!-- /TOC -->

---

## Chapter LNT — GFM[^gfm] Linter

The GFM[^gfm] Linter feature provides live, in-editor feedback about Markdown constructs that are ambiguous,
non-portable, or outright broken under the GitHub Flavored Markdown specification. It is the first step
toward SPICE[^spice]-aligned quality gates for document authoring.

### General

<!--REQ-LTTCE-LNT-00001-->
**REQ-LTTCE-LNT-00001** — The editor SHALL integrate a live GFM[^gfm] linter powered by the
CodeMirror 6[^cm6] `@codemirror/lint` package. The linter SHALL run automatically as the user types
(debounced, with no manual trigger required) and SHOULD NOT introduce new runtime dependencies beyond
those already present in the project.

<!--REQ-LTTCE-LNT-00002-->
**REQ-LTTCE-LNT-00002** — The linter SHALL use three severity levels for its diagnostics:
- `error` (will render broken),
- `warning` (commonly stripped or mishandled by renderers), and
- `hint` (stylistic ambiguity; may render differently across parsers).

**REQ-LTTCE-LNT-00002.1** — Each severity level SHALL be visually distinguishable in the editor without
requiring the lint panel to be open.

### Severity Visualisation

<!--REQ-LTTCE-LNT-00003-->
**REQ-LTTCE-LNT-00003** — Hint-severity GFM[^gfm] diagnostics SHALL be rendered with a **green** wavy
underline, visually distinct from the default CodeMirror[^cm6] hint style, to signal a low-risk advisory
rather than an error.

<!--REQ-LTTCE-LNT-00004-->
**REQ-LTTCE-LNT-00004** — Warning-severity GFM[^gfm] diagnostics SHALL be rendered with an **orange**
wavy underline, distinct from both the green hint and the red error underline.

<!--REQ-LTTCE-LNT-00005-->
**REQ-LTTCE-LNT-00005** — Error-severity GFM[^gfm] diagnostics SHALL be rendered with the default
CodeMirror[^cm6] **red** wavy underline.

### Rule: Setext Headings

<!--REQ-LTTCE-LNT-0000A-->
**REQ-LTTCE-LNT-0000A** — The linter SHALL emit a **hint** diagnostic on any setext-style heading (text
followed by a line of `====` or `----`). The message SHALL recommend ATX[^atx] style (`# Heading`) as
the unambiguous alternative.
*Rationale*: the `----` underline is visually identical to a thematic break and a table separator,
causing misparse in some CommonMark implementations.

### Rule: Indented Code Block

<!--REQ-LTTCE-LNT-0000B-->
**REQ-LTTCE-LNT-0000B** — The linter SHALL emit a **hint** diagnostic on any indented code block
(four-space or tab indented). The message SHALL recommend fenced code blocks with an explicit language tag.
*Rationale*: indented code can be misread as list-continuation prose by parsers with slightly different
whitespace rules.

### Rule: Raw HTML Block

<!--REQ-LTTCE-LNT-0000C-->
**REQ-LTTCE-LNT-0000C** — The linter SHALL emit a **warning** diagnostic on any raw HTML block.
The message SHALL note that HTML blocks are not rendered in the Lattice preview, and that many
other renderers (VS Code preview, Obsidian, Typora) also strip or ignore them.
*Rationale*: GFM[^gfm] permits HTML blocks but renderer support varies widely; Lattice does not
render them. Authors should use Markdown equivalents for reliable, portable output.

### Rule: Inline HTML Tag

<!--REQ-LTTCE-LNT-0000D-->
**REQ-LTTCE-LNT-0000D** — The linter SHALL emit a diagnostic on any inline HTML tag embedded in
prose, with severity depending on whether the tag is in the Lattice safe-render whitelist:

- **Whitelisted tags** (`<sup>`, `<sub>`, `<kbd>`, `<br>`): **hint** severity.
  The message SHALL note that the tag renders in Lattice but may not display in all other renderers
  (portability risk).
- **All other inline tags**: **warning** severity.
  The message SHALL note that the tag is not rendered in Lattice (shown as literal text) and that a
  Markdown equivalent should be used instead.

*Rationale*: Lattice renders a curated whitelist of typographic inline tags (`<sup>`, `<sub>`,
`<kbd>`, `<br>`) for authoring convenience — these are also rendered by GitHub and Obsidian.
All other raw HTML is intentionally not rendered. The two-tier diagnostic guides authors toward
portable alternatives without blocking the common, well-supported cases.

### Rule: Table Column Mismatch

<!--REQ-LTTCE-LNT-0000E-->
**REQ-LTTCE-LNT-0000E** — The linter SHALL emit an **error** diagnostic on any GFM[^gfm] pipe-table body
row whose cell count differs from the header row's cell count. The message SHALL state the expected and
actual counts.
*Rationale*: mismatched column counts render as visually broken or truncated tables in all GFM-compliant
renderers.

### Rule: Bare URL

<!--REQ-LTTCE-LNT-0000F-->
**REQ-LTTCE-LNT-0000F** — The linter SHALL emit a **hint** diagnostic on any bare `http://` or `https://`
URL appearing in prose text (i.e., not already inside a link `[text](url)`, autolink `<url>`,
image `![alt](url)`, or code span). The message SHALL recommend wrapping in `<url>` or `[text](url)`.
*Rationale*: the GFM[^gfm] autolink extension is not universally enabled; bare URLs may render as plain
text on some platforms.

### Rule: Single-Tilde Strikethrough

<!--REQ-LTTCE-LNT-00010-->
**REQ-LTTCE-LNT-00010** — The linter SHALL emit a **hint** diagnostic on any single-tilde construct
`~text~` that appears in prose and is not part of a GFM[^gfm] double-tilde strikethrough `~~text~~`.
The message SHALL recommend `~~text~~`.
*Rationale*: single-tilde strikethrough is non-standard and renders as plain text in all GFM-compliant
parsers.

### Rule: Loose List

<!--REQ-LTTCE-LNT-00011-->
**REQ-LTTCE-LNT-00011** — The linter SHALL emit a **hint** diagnostic on any bullet or ordered list that
contains at least one blank line between items (i.e., a loose list). The message SHALL explain that one
blank line anywhere in the list makes all items render with `<p>` tags, increasing vertical spacing for
the entire list.
*Rationale*: authors often add blank lines for visual breathing room in the source, not realising the
structural impact on rendered output.

### Rule: Missing Fenced Code Language Tag

<!--REQ-LTTCE-LNT-00012-->
**REQ-LTTCE-LNT-00012** — The linter SHALL emit a **warning** diagnostic on any fenced code block that
has no language identifier on the opening fence line (e.g., ` ``` ` with no language). The message SHALL
recommend adding a language tag.
*Rationale*: without a language tag, syntax highlighting is disabled in all renderers; the tag is also
required by some static site generators for correct rendering.

### Rule: Empty Image Alt Text

<!--REQ-LTTCE-LNT-00013-->
**REQ-LTTCE-LNT-00013** — The linter SHALL emit a **warning** diagnostic on any image whose alt text is
empty (`![](url)`). The message SHALL cite accessibility and fallback text concerns.
*Rationale*: empty alt text fails WCAG[^wcag] accessibility checks and produces no fallback when the
image cannot load.

### Rule: Duplicate Heading Text

<!--REQ-LTTCE-LNT-00014-->
**REQ-LTTCE-LNT-00014** — The linter SHALL emit a **warning** diagnostic on any heading whose normalised
text (lowercased, leading `#` markers stripped) is identical to a preceding heading in the same document.
The message SHALL name the colliding anchor slug.
*Rationale*: duplicate headings produce colliding anchor IDs (`#heading-name`), silently breaking
internal cross-links and TOC[^toc] entries.

### Rule: Unclosed Fenced Code Block

<!--REQ-LTTCE-LNT-00015-->
**REQ-LTTCE-LNT-00015** — The linter SHALL emit an **error** diagnostic on the opening fence line of any
fenced code block that has no matching closing fence before the end of the document. The message SHALL
warn that all content after the fence renders as code.
*Rationale*: an unclosed fence silently swallows the rest of the document into a code block, which is
always unintentional.

<!--REQ-LTTCE-LNT-00016-->
**REQ-LTTCE-LNT-00016** — The linter SHALL emit an **error** diagnostic when a line has the shape of a
GFM[^gfm] task-list item (a bullet or ordered list marker, then `[`, one character, `]`) and an
**invisible character** occupies any of the three structural positions of that marker: between the list
marker and the opening bracket, inside the brackets, or directly after the closing bracket. *Invisible
character* means a character that is neither U+0020 (space) nor U+0009 (tab) and that has either no
glyph or a glyph indistinguishable from a space — U+00A0, U+2000–U+200D, U+202F, U+205F, U+2060,
U+3000, U+FEFF and the remaining members of that set. The diagnostic SHALL span exactly the offending
character and SHALL name it by code point and Unicode name (e.g. `U+00A0 NO-BREAK SPACE`).
*Rationale*: GFM accepts only space and tab in a task-list marker, so one such character silently
demotes the item to an ordinary list item that renders a literal `[ ]` instead of a checkbox. Author and
reviewer see two identical-looking lines rendering differently, with nothing in the editor to explain
it. The characters arrive by paste from word processors, mail and chat clients, and survive a copy
round-trip, so they cannot be found by re-copying the text.

<!--REQ-LTTCE-LNT-00017-->
**REQ-LTTCE-LNT-00017** — The linter SHALL emit a **warning** diagnostic when the leading whitespace of
a line contains an invisible character as defined in REQ-LTTCE-LNT-00016. A line consisting *only* of
whitespace SHALL NOT be flagged.
*Rationale*: indentation decides nesting, list continuation and code blocks, and only spaces and tabs
count as indentation. A line indented with U+00A0 does not nest as it is drawn. The exemption for
whitespace-only lines keeps the deliberate "U+00A0 as an empty paragraph" idiom usable.

---

## Chapter LNK — Preview Link Routing

The preview pane renders Markdown as HTML[^html] via ReactMarkdown. Clicking a link in the preview must be
intercepted and routed correctly — different link types require different handling to protect user privacy,
prevent WebView[^webview] navigation (which would discard editor state), and provide a consistent UX.

<!--REQ-LTTCE-LNK-00001-->
**REQ-LTTCE-LNK-00001** — The preview pane SHALL intercept all link clicks. No link click SHALL cause the
Tauri[^tauri] WebView[^webview] to navigate away from the application. This applies to all link types: external
URLs, local file paths, and in-page anchors.

<!--REQ-LTTCE-LNK-00002-->
**REQ-LTTCE-LNK-00002** — Links with an `https://` or `mailto:` scheme SHALL be opened in the user's default
system browser via the Tauri opener plugin. They SHALL NOT be opened inside the Lattice WebView[^webview].

<!--REQ-LTTCE-LNK-00003-->
**REQ-LTTCE-LNK-00003** — Links with a plain `http://` scheme (no TLS[^tls]) SHALL be visually rendered as
blocked: struck-through text with reduced opacity and a `not-allowed` cursor. A native hover tooltip SHALL
state that the link is intentionally blocked and recommend using HTTPS[^tls] instead. No navigation or
external request SHALL occur when such a link is clicked.

<!--REQ-LTTCE-LNK-00004-->
**REQ-LTTCE-LNK-00004** — In-page anchor links (hrefs beginning with `#`) SHALL scroll the preview pane
smoothly to the element with the matching heading ID. No new window SHALL be opened.

<!--REQ-LTTCE-LNK-00005-->
**REQ-LTTCE-LNK-00005** — Local relative file links whose target has a `.md`, `.markdown`, or `.txt`
extension SHALL open the resolved absolute path in a **new** Lattice window via `open_new_window`, leaving
the current window and its editor state untouched.

<!--REQ-LTTCE-LNK-00006-->
**REQ-LTTCE-LNK-00006** — The path resolution for local file links SHALL correctly handle relative segments
`./`, `../`, and nested subdirectories, and SHALL strip any `#fragment` suffix before resolving.
*Rationale*: markdown links always use forward slashes regardless of host platform; the resolver must
normalise separators to the platform convention detected from the current file path.

<!--REQ-LTTCE-LNK-00007-->
**REQ-LTTCE-LNK-00007** — Local file links whose target does NOT match the document extensions in
REQ-LTTCE-LNK-00005 (e.g. `.pdf`, `.png`) SHALL be silently ignored — no navigation, no new window.

---

## Chapter DVW — Dual-View Cursor Flash

In all dual view modes (`dual`, `dual-swap`, `dual-top`, `dual-bottom`) the editor and the preview pane are
visible simultaneously. While editing, the user needs immediate visual confirmation of *where* the line under
the editing cursor is located in the rendered preview. The Cursor Flash feature provides this by briefly
rendering the corresponding preview block with inverted colors.

<!--REQ-LTTCE-DVW-00001-->
**REQ-LTTCE-DVW-00001** — In any dual view mode, whenever the editor cursor moves to a different source
line (by keyboard, mouse click, or as a side effect of typing), the **innermost** preview block element whose
source-line range contains that cursor line SHALL be highlighted with **inverted colors** (color inversion of
the block's rendered content and background). If no preview element's source range contains the cursor line
(e.g. a blank separator line), no highlight SHALL be shown. Innermost means: of all containing elements, the
one spanning the smallest source-line range (ties resolved to the later-starting element).

<!--REQ-LTTCE-DVW-00002-->
**REQ-LTTCE-DVW-00002** — The inversion SHALL apply to the block's entire rendered inline content, expressly
including `==highlight==` `<mark>` spans, whose highlight background SHALL appear inverted as well. Display
mathematics (`$$...$$` blocks rendered by KaTeX[^katex]) SHALL react to the flash like any other block, and
the KaTeX output — including its internal SVG glyphs (root bars, stretchy braces) — SHALL invert together
with the text. Raster images and Mermaid[^mermaid] diagrams inside the flashed block SHALL be
counter-inverted so that they keep their natural colors.

<!--REQ-LTTCE-DVW-00003-->
**REQ-LTTCE-DVW-00003** — The inverted highlight SHALL appear without perceptible delay on cursor movement,
SHALL persist for approximately 2 seconds after the last cursor-line change, and SHALL then fade out
(approx. 400 ms). Any further cursor-line change SHALL restart the hold period and move the highlight to the
new block. The highlight SHALL NOT appear in the single `edit` or single `preview` view modes, and SHALL
survive a preview re-render (e.g. caused by typing) for the remainder of its hold period.

---

## Chapter PRV — Preview Code Syntax Highlighting

The edit pane already syntax-highlights fenced code blocks via CM6[^cm6] Lezer parsers. The preview
pane must give the user the same comprehension aid on the rendered side, with colors fitting the
preview's own (independent) light/dark theme.

<!--REQ-LTTCE-PRV-00001-->
**REQ-LTTCE-PRV-00001** — The preview pane SHALL syntax-highlight the content of every fenced code
block carrying a language tag, using the **same language registry** (names and aliases) the edit pane
uses for fence highlighting. A tag unknown to that registry, an untagged fence, and inline code SHALL
render as plain (unhighlighted) code. A `mermaid` tag keeps its existing diagram rendering.

<!--REQ-LTTCE-PRV-00002-->
**REQ-LTTCE-PRV-00002** — Highlight colors SHALL follow the preview pane's own light/dark theme
selection (GitHub-style palettes, consistent with the editor's GitHub themes), and highlighting SHALL
NOT alter the text content of the code block in any way.

<!--REQ-LTTCE-PRV-00003-->
**REQ-LTTCE-PRV-00003** — Language parser bundles SHALL be loaded lazily and asynchronously; while a
bundle loads (and if loading fails) the block SHALL be readable as plain code. Highlighting SHALL
never block or break preview rendering.

### Copying a code block

Selecting a code block by hand is fiddly — the selection easily misses the first or last character or
takes the surrounding paragraph along. Code hosting sites solve this with a copy button on each block;
users expect the same here.

<!--REQ-LTTCE-PRV-00004-->
**REQ-LTTCE-PRV-00004** — Every code block in the preview pane — fenced with or without a language
tag — SHALL offer a copy button at its top-right corner, visible while the pointer is over the block,
while the button has keyboard focus, and at all times on devices without a hovering pointer.
Activating it SHALL put the block's text content on the clipboard as plain text — exactly the text
between the fences, without the line break that ends the last line — and SHALL show for a short time
whether the copy succeeded or failed. While a copy has not completed yet, the button SHALL show that
it is in progress (tooltip and accessible name **"Copying…"**) and SHALL ignore further activation
until it has. Its tooltip and accessible name SHALL read **"Copy code"**. A
`mermaid` block, although rendered as a diagram, SHALL have the same button and SHALL copy its source
text in the same way; there its tooltip and accessible name SHALL read **"Copy Mermaid Code"**. Inline
code SHALL have no copy button.

*Rationale*: the text is taken from the Markdown source of the block, not from what is displayed or
selected, so highlighting (REQ-LTTCE-PRV-00002), a rendered diagram and the selection's boundaries
cannot change it. One button with one meaning on every block; copying the diagram as a picture or as
SVG has buttons of its own (REQ-LTTCE-PRV-00007 / 00006). Showing a failure as well as a
success matters because the clipboard is not visible: a silent failure leaves the user pasting stale
content.

<!--REQ-LTTCE-PRV-00005-->
**REQ-LTTCE-PRV-00005** — The copy buttons are part of the preview's user interface, not of the
document: they SHALL NOT appear in print, in a PDF or HTML export (Chapter XPT), or in the HTML of a
preview selection rewritten for the clipboard (REQ-LTTCE-MRC-00002), and SHALL NOT add text to any
copied preview selection.

<!--REQ-LTTCE-PRV-00006-->
**REQ-LTTCE-PRV-00006** — A `mermaid` block SHALL offer, next to its copy button of
REQ-LTTCE-PRV-00004 and with the same visibility and feedback, a second button with the tooltip
**"Copy SVG (Vector Graphics to be pasted to a txt file with extension .svg)"** and the shorter
accessible name **"Copy SVG"**. It
SHALL put the rendered diagram on the clipboard as plain text holding a standalone, well-formed SVG
document. Its colours SHALL follow the setting "Copy Diagrams On Light Background"
(REQ-LTTCE-MRC-00005) exactly as the diagram's raster copy does. When the diagram could not be
rendered, the button SHALL report a failed copy and leave the clipboard unchanged.

*Rationale*: the source text (REQ-LTTCE-PRV-00004) is what a Markdown user needs; the SVG is what a
user needs who takes the picture into another tool — a vector file, a slide, a design tool — at full
quality. Following the light-background setting keeps the two diagram copies (picture and SVG)
consistent with each other: a dark-theme SVG pasted into a white page would otherwise show
light lines on white.

<!--REQ-LTTCE-PRV-00007-->
**REQ-LTTCE-PRV-00007** — A `mermaid` block SHALL offer, before its "Copy SVG" button of
REQ-LTTCE-PRV-00006 and with the same visibility and feedback, a button with the tooltip **"Copy PNG
image (can be pasted anywhere)"** and the shorter accessible name **"Copy PNG image"**. It SHALL
put the rendered diagram on the clipboard as a picture — the same PNG raster, at the same on-screen
size and with the same background, that a copy of a preview selection carries for the diagram
(REQ-LTTCE-MRC-00001 / 00005) — as an image (`image/png`) where the WebView supports one, and as an
HTML image otherwise. When the diagram has no such raster — it could not be rendered or rasterised,
or has not been rasterised yet — the button SHALL report a failed copy and leave the clipboard
unchanged. When the system clipboard has not confirmed the picture within 20 seconds, the button
SHALL report a failed copy.

*Rationale*: SVG text pastes as text into most applications; a user who wants the diagram in a
document, slide, mail or chat needs a picture, and should not have to select the diagram to get one.
A clipboard service that stalls (seen with a Linux desktop forwarding its clipboard to the host
system) would otherwise leave the button with no feedback at all; once the limit has passed, what the
clipboard holds is unknown, so success is not claimed.
Reusing the selection copy's raster keeps every picture of the diagram identical. An image on the
clipboard is what image editors and chat applications accept; the HTML image is what Word and mail
clients accept, and is the fallback for a WebView that cannot put images on the clipboard.

---

## Chapter WSP — Show Whitespace

When editing whitespace-sensitive Markdown (indented list continuations, code blocks, trailing
double-space line breaks) the user needs to *see* spaces and tabs to understand the document
structure. The Show Whitespace feature visualizes them in the edit pane, in the subtle style
familiar from Word and VS Code.

<!--REQ-LTTCE-WSP-00001-->
**REQ-LTTCE-WSP-00001** — When the feature is enabled, the edit pane SHALL visualize whitespace
characters: each stretch of space characters SHALL be rendered with a faint centered dot per space,
and each tab character SHALL be rendered with a faint arrow. The visualization SHALL be subtle —
clearly dimmer than the surrounding text — yet perceivable in both the light and the dark editor
theme.

<!--REQ-LTTCE-WSP-00002-->
**REQ-LTTCE-WSP-00002** — The feature SHALL be controlled by a setting **"Show Whitespace"**
(persisted key `showWhitespace`) that is **OFF by default**, can be set and cleared from the
Settings panel, is persisted to the vault `settings.json`, and takes effect in the edit pane
immediately on toggle (no application restart or file reload).

<!--REQ-LTTCE-WSP-00003-->
**REQ-LTTCE-WSP-00003** — The visualization SHALL be purely decorative: it SHALL NOT modify the
document text, character metrics, line layout, cursor behaviour, or the saved file content in any
way, in either state of the setting.

<!--REQ-LTTCE-WSP-00004-->
**REQ-LTTCE-WSP-00004** — Pressing the **Tab** key in the edit pane SHALL insert a literal tab
character (`\t`) at the cursor when the selection is empty, and SHALL indent the selected lines when
a selection exists (Shift-Tab SHALL un-indent). The Tab key SHALL NOT move keyboard focus out of the
editor; the standard CM6[^cm6] escape sequence (Esc, then Tab) remains available for keyboard-only
focus navigation.

<!--REQ-LTTCE-WSP-00005-->
**REQ-LTTCE-WSP-00005** — A setting **"Tab Size"** (persisted key `tabSize`) SHALL control the
display width of a tab character in the edit pane, in columns. Valid values are the integers
**2 to 8**; the default is **2**. Out-of-range values in the hand-editable settings file SHALL be
clamped into the valid range on load. The setting SHALL be editable from the Settings panel and
SHALL take effect in the edit pane immediately. The editor's indent unit SHALL be one tab
character, so the indent width and the tab display width are always the same value.

<!--REQ-LTTCE-WSP-00006-->
**REQ-LTTCE-WSP-00006** — The editor SHALL provide **Tabify** and **Untabify** operations that
convert **only line-start (leading) whitespace**, column-accurately with respect to the Tab Size
setting: Tabify SHALL replace each full tab-stop of leading space width with one tab character,
keeping any remainder columns as spaces; Untabify SHALL replace leading tabs with the equivalent
number of space columns. The operations SHALL apply to the lines covered by the selection, or to
the **whole document** when the selection is empty, SHALL leave all non-leading text untouched,
SHALL preserve undo history, and SHALL be available both from the application menu and via the
keyboard shortcuts Ctrl/Cmd+Alt+T (Tabify) and Ctrl/Cmd+Alt+Shift+T (Untabify).

<!--REQ-LTTCE-WSP-00007-->
**REQ-LTTCE-WSP-00007** — When the feature is enabled, the edit pane SHALL additionally mark every
**invisible character** (the set defined in REQ-LTTCE-LNT-00016) with a visual clearly distinct from the
space dot and the tab arrow, and SHALL identify the character by code point and Unicode name on hover.
Characters that carry no advance width SHALL still be marked. The marking SHALL remain purely
decorative in the sense of REQ-LTTCE-WSP-00003.
*Rationale*: the built-in whitespace visualization knows only space and tab, which is precisely the
blind spot that lets a pasted U+00A0 hide in plain sight. The linter (REQ-LTTCE-LNT-00016 /
REQ-LTTCE-LNT-00017) flags only the positions where such a character changes the rendering; this
requirement covers the remainder, which are harmless to the render but still surprise the author on the
next edit. The distinct visual is deliberate: these characters are almost never intentional, unlike the
spaces and tabs shown in the neutral style.

---

## Chapter SET — Settings Robustness

The vault `settings.json` is a hand-editable file. Editing mistakes (a wrong type, an absurd
number) must degrade gracefully: the user should lose at most the mistyped setting, never the
whole configuration.

<!--REQ-LTTCE-SET-00001-->
**REQ-LTTCE-SET-00001** — When loading settings, a field whose value cannot be parsed (wrong JSON
type, numeric overflow, or any other per-field error) SHALL fall back to that field's default
value **without affecting any other field** in the file. Only a file that is not valid JSON at
all (or whose top level is not an object) MAY cause all settings to fall back to defaults.
Unknown keys SHALL continue to be tolerated (forward compatibility).

<!--REQ-LTTCE-SET-00002-->
**REQ-LTTCE-SET-00002** — When saving settings, the application SHALL (a) refuse to write to any
path that is not a `settings.json` file directly inside a `.lattice` directory, leaving the
target untouched and returning an error, and (b) clamp range-constrained numeric fields (such as
`tabSize`) into their valid range **before** persisting, so the settings file on disk never
holds an out-of-range value regardless of the value received over IPC[^ipc].

---

## Chapter CPY — Preview Copy Fidelity

Rich text copied from the preview pane is pasted into external applications — MS Word, Outlook,
mail clients, wikis. The clipboard carries the selected DOM subtree as HTML, but **not** the
application's stylesheets, so any styling that lives only in a CSS class is lost on paste.
Word-family applications additionally discard the HTML5 `<mark>` element together with its
attributes (their HTML reader predates HTML5 and has no default style for it), which silently
drops the `==highlight==` yellow background.

<!--REQ-LTTCE-CPY-00001-->
**REQ-LTTCE-CPY-00001** — The preview pane SHALL render each `==highlight==` as an element whose
highlight background is carried by an **inline CSS style** on a tag that legacy HTML readers
understand (`<span style="background-color:…">`), and SHALL NOT use the HTML5 `<mark>` element.
Consequently, copying any preview selection SHALL preserve the highlight background when pasted
into applications whose HTML readers predate HTML5 (MS Word) — WYSIWYG across the clipboard — for
**every** copy path offered by the WebView[^webview] (keyboard, context menu, drag-and-drop), and
without the application intercepting clipboard events.

*Rationale*: CSS class rules do not travel with the clipboard, and Word-family readers discard
unknown tags together with their attributes — so a highlight defined by a stylesheet rule on a
`<mark>` element is lost twice over. Placing the colour inline, on a `<span>`, removes both failure
modes at the source rather than patching the clipboard afterwards.

*Note*: the single exception to "without the application intercepting clipboard events" is a
selection containing a rendered diagram, which REQ-LTTCE-MRC-00002 rewrites. The guarantee above is
unaffected in either direction: selections without a diagram are never intercepted
(REQ-LTTCE-MRC-00003), and a rewritten selection is built by cloning the live nodes, inline styles
included.


<!--REQ-LTTCE-CPY-00002-->
**REQ-LTTCE-CPY-00002** — The inline highlight colour SHALL follow the active preview theme
(light/dark), matching the colour the user sees on screen, and SHALL be expressed as an **opaque
`#rrggbb` value** — not `rgba()`, `hsl()`, or a colour keyword.

*Rationale*: the value is parsed by the receiving application's CSS engine, which on the
Word/Outlook family is far older than any WebView's and may drop notations it does not recognise,
taking the highlight with them. The requirement is platform-neutral: it holds identically on
Windows and Android (Chromium), macOS and iOS (WebKit) and Linux (WebKitGTK), because the mechanism
is markup, not a platform clipboard API.

### Receiving-application constraints (outside Lattice's control)

Two behaviours of the *receiving* application can still discard a correctly emitted highlight.
Recorded here so they are not mistaken for defects in the requirements above.

1. **MS Word paste mode.** Word keeps the highlight only when the paste preserves source
   formatting. Under *Merge Formatting* it retains structure, bold and lists but drops background
   shading — which looks exactly like a Lattice bug. Users set *File → Options → Advanced → Cut,
   copy, and paste → Pasting from other programs* to **Keep Source Formatting**, or pick it from
   the paste-options button per paste.

2. **New Outlook for Windows — known limitation, not addressable from Lattice.** New Outlook
   replaced Word's rendering engine with a web editor whose paste sanitiser removes inline
   background styling outright. Measured 2026-08-02 by placing hand-built CF_HTML directly on the
   clipboard (bypassing the app): `<span style="background-color:…">`, bare `<mark>`,
   `<mark style="…">`, `<mark>` wrapping a styled `<span>`, the `background:yellow` keyword form,
   and Word's own `background:yellow;mso-highlight:yellow` export form were **all** stripped. Only
   `bgcolor` on a `<td>` survived, which is unusable for inline text — a table is block-level and
   would destroy text flow in the preview. The same loss applies to content copied out of Word
   itself, confirming this is an Outlook behaviour, not a Lattice one. User workarounds: classic
   Outlook, or paste as an image.


---

## Chapter SEL — Select All Scope

Lattice presents one WebView[^webview] document: the file-path display, the toolbar, the edit pane
and the preview pane are branches of a single DOM tree. The platform's own Select All has no notion
of panes — it selects the whole tree — so whenever focus is not on an editable surface (after a file
load, after clicking a toolbar control, after a dialog closes) Ctrl/Cmd+A selects the application
chrome along with the document, and the copy that follows carries the file path with it.

<!--REQ-LTTCE-SEL-00001-->
**REQ-LTTCE-SEL-00001** — Ctrl/Cmd+A SHALL select the **entire Markdown source as plain text in the
edit pane** whenever the edit pane holds the keyboard focus, and also whenever focus is on
application chrome (toolbar, file-path display, document body) while the edit pane is visible — that
is, in the edit view and in every dual view. The selection SHALL NOT include any element outside the
edit pane.
*Rationale*: in any view where the source is on screen it is the document the user is working in, so
it is the only defensible target for "select everything".

<!--REQ-LTTCE-SEL-00002-->
**REQ-LTTCE-SEL-00002** — Ctrl/Cmd+A SHALL select **exactly the rendered Markdown body of the
preview pane** whenever the preview pane holds the keyboard focus, and whenever focus is on
application chrome while the preview pane is the only visible pane. The resulting selection SHALL be
copyable as HTML through the existing preview copy path (REQ-LTTCE-CPY-00001, REQ-LTTCE-MRC-00002),
and SHALL NOT include the pane's scroll chrome or any element outside the preview body.

<!--REQ-LTTCE-SEL-00003-->
**REQ-LTTCE-SEL-00003** — Ctrl/Cmd+A SHALL retain its native meaning inside a genuine text-entry
control (`<textarea>`, or an `<input>` of a text-bearing type), selecting that field's own content.
The application SHALL NOT intercept the chord there.
*Rationale*: Select All inside a settings or dialog field means "this field". Redirecting it to the
document would replace one defect with a worse one.

<!--REQ-LTTCE-SEL-00004-->
**REQ-LTTCE-SEL-00004** — Selecting the document in the edit pane SHALL also give the edit pane the
keyboard focus, so the selection can immediately be typed over, extended or copied.

---

## Chapter IMP — Pasting Pictures

A picture on the clipboard — a screenshot, an image copied from a browser, a diagram copied with "Copy PNG
image" — can be pasted into the edit pane. Markdown keeps no pictures inside the text, so the picture is
saved as a file beside the document and linked from it.

<!--REQ-LTTCE-IMP-00001-->
**REQ-LTTCE-IMP-00001** — When a picture is pasted into the edit pane of a document saved to a file, Lattice
SHALL save it as a PNG file in a folder named `<document name>_assets` beside the document and SHALL insert
a Markdown image link to that file, relative to the document, at the cursor. When the document has no file
yet, Lattice SHALL insert nothing and SHALL tell the user that the picture needs a saved document to be
stored beside.

<!--REQ-LTTCE-IMP-00002-->
**REQ-LTTCE-IMP-00002** — Pasting a picture SHALL work on every desktop platform, including a host whose web
engine does not pass a pasted picture on to the page: there Lattice SHALL read the picture from the system
clipboard itself. A paste with nothing to insert SHALL leave the document unchanged.

*Rationale*: on Linux, WebKitGTK delivers the paste of a picture as an event with no content at all
(measured on WebKitGTK 2.52.6), so without the host's own read every picture paste on Linux does nothing.

---

## Chapter TBL — Spreadsheet Paste

Copying a range out of a spreadsheet (Excel, LibreOffice Calc, Google Sheets, Numbers) puts a TSV[^tsv]
grid on the clipboard: rows separated by newlines, cells separated by TAB. Pasted verbatim into a Markdown
document that grid is unreadable — nothing aligns and no renderer treats it as a table. Retyping it as a
GFM[^gfm] pipe table by hand is the manual step this chapter removes.

The conversion is offered, never imposed: the raw TSV is sometimes exactly what the user wants (a code
fence, a data snippet), and silently rewriting a paste is the kind of surprise that erodes trust in an
editor.

<!--REQ-LTTCE-TBL-00001-->
**REQ-LTTCE-TBL-00001** — When text pasted into the edit pane is recognised as a spreadsheet grid, Lattice
SHALL NOT insert it directly but SHALL first ask the user to choose between inserting it as a GFM[^gfm]
table and inserting the clipboard text verbatim.

*Rationale*: the conversion is lossy in one direction (TSV structure becomes Markdown markup) and the user
is the only one who knows which form they wanted.

<!--REQ-LTTCE-TBL-00002-->
**REQ-LTTCE-TBL-00002** — The choice SHALL be presented by an application-rendered dialog — not by a
platform dialog service — offering exactly three outcomes: insert as a Markdown table (the default action),
insert the clipboard text verbatim, and cancel. Cancel SHALL leave the document byte-identical to its state
before the paste. The dialog SHALL be operable from the keyboard alone.

*Rationale*: Lattice ships on Windows, macOS, Linux, Android and iOS. Platform dialog services differ in
availability, appearance and blocking behaviour across those five targets; markup rendered by the
application itself behaves identically on all of them and is reachable from the automated tests.

<!--REQ-LTTCE-TBL-00003-->
**REQ-LTTCE-TBL-00003** — In the converted table the **first grid row** SHALL become the header row,
followed by a generated alignment-separator row; the remaining rows SHALL become body rows. The column
count SHALL be that of the widest row, and shorter rows SHALL be extended with empty cells so every row
carries the same number of delimiters.

<!--REQ-LTTCE-TBL-00004-->
**REQ-LTTCE-TBL-00004** — Cell content SHALL be sanitised so that it cannot break the row it sits in:
a literal `|` SHALL be emitted as `\|`, a literal `\` as `\\`, and a line break inside a cell as `<br>`.
Leading and trailing whitespace SHALL be trimmed.

*Rationale*: a GFM[^gfm] table row is delimited by `|` and confined to one line; both characters are
common in spreadsheet data (units, paths, multi-line notes).

<!--REQ-LTTCE-TBL-00005-->
**REQ-LTTCE-TBL-00005** — Recognition SHALL honour the spreadsheet quoting dialect: a cell wrapped in
double quotes is read as one cell whose TABs and line breaks are content, and a doubled `""` inside such a
cell is one literal `"`.

*Rationale*: spreadsheets do not emit bare TSV[^tsv]. A naive split on TAB and newline turns any multi-line
cell into extra columns and rows, silently corrupting the pasted data.

<!--REQ-LTTCE-TBL-00006-->
**REQ-LTTCE-TBL-00006** — The emitted table SHALL be column-padded by the same rules the "Pad Tables"
command applies, so a pasted table is indistinguishable from one the user has already tidied.

<!--REQ-LTTCE-TBL-00007-->
**REQ-LTTCE-TBL-00007** — Pastes that are not spreadsheet grids SHALL be unaffected — no dialog, no
conversion, no change to the existing paste behaviour. This includes plain prose, single-column payloads,
payloads that are already GFM[^gfm] tables, and image pastes.

*Rationale*: the feature must be invisible until it is wanted; a false positive costs the user a dialog on
every ordinary paste.

<!--REQ-LTTCE-TBL-00008-->
**REQ-LTTCE-TBL-00008** — An inserted table SHALL occupy whole lines: when the insertion point sits inside
a line that already holds text, a line break SHALL be inserted on the affected side(s).

*Rationale*: GFM[^gfm] only recognises a table whose header row starts a line. Without the break the paste
renders as a paragraph full of pipes.


## Chapter MRC — Copying Rendered Diagrams

A Mermaid[^mermaid] diagram is rendered in the preview as an inline `<svg>`. Copying it appears to work —
the WebView[^webview] does put that markup in the clipboard's HTML flavour — and then the paste produces
nothing at all, because the applications people paste into (Word, Outlook, Gmail, Slack) do not render
inline SVG received from the clipboard. There is no image flavour on the clipboard either, so applications
that paste pictures have nothing to take. The user copies a diagram and pastes a hole.

<!--REQ-LTTCE-MRC-00001-->
**REQ-LTTCE-MRC-00001** — Each rendered diagram SHALL have a raster image of itself available, at the same
dimensions in CSS pixels as the diagram on screen, and flattened onto an opaque background so that no
transparency reaches the clipboard.

*Rationale*: a receiving application that cannot composite alpha renders transparency as black, which on a
diagram means an unreadable picture. Flattening at the source is the only place the correct background
colour is known.

<!--REQ-LTTCE-MRC-00005-->
**REQ-LTTCE-MRC-00005** — A setting **"Copy Diagrams On Light Background"** (persisted key
`copyDiagramsLight`, default **ON**) SHALL control the colours of that raster image. When ON, the image
SHALL be a light-themed diagram on the light background colour whatever theme the application is using;
when OFF, it SHALL match the diagram as displayed. The setting SHALL NOT change what is displayed.

*Rationale*: the documents people paste into are overwhelmingly white, so a dark-theme user pasting a
dark-theme picture gets something that does not fit the page — which is why the default is ON. It has to
be a re-render rather than a change of background, because Mermaid[^mermaid] draws dark-theme diagrams in
light colours: putting white behind those would yield white on white.

*Note*: colours a user has chosen explicitly SHALL be preserved. The light theme applies only as a
default, below the user's Default-Mermaid-Init and below any `%%{init:…}%%` written into the diagram
itself.

<!--REQ-LTTCE-MRC-00002-->
**REQ-LTTCE-MRC-00002** — When a copied preview selection contains a rendered diagram, the HTML flavour
placed on the clipboard SHALL carry that raster image in place of the diagram markup, and the plain-text
flavour SHALL carry the text of the selection as it would have without the substitution.

*Rationale*: the substitution is the whole feature; the plain-text clause is there because taking over a
clipboard event means taking over *every* flavour it would otherwise have filled.

<!--REQ-LTTCE-MRC-00003-->
**REQ-LTTCE-MRC-00003** — A copied preview selection that contains no rendered diagram SHALL be left
entirely to the WebView's own copy path, unmodified.

*Rationale*: REQ-LTTCE-CPY-00001 guarantees highlight fidelity across every copy path the WebView offers,
explicitly without the application intercepting clipboard events. Narrowing the interception to selections
that actually need it keeps that guarantee intact for everything else, rather than re-establishing it by
hand for each copy path.

<!--REQ-LTTCE-MRC-00004-->
**REQ-LTTCE-MRC-00004** — When a diagram's raster image is unavailable — not yet produced, or its
production failed — the copy SHALL proceed unmodified rather than being blocked, delayed, or failed.

*Rationale*: producing the image is opportunistic work. A copy is a user action with an immediate
expectation; degrading to today's behaviour is always better than making the user wait or lose the copy.


## Chapter XPT — Headless CLI Export (HTML and PDF)

Scripting and automation (a build step, a batch conversion, mailing a note) need Lattice's rendered
preview as a standalone file, without a person opening a window and using Copy or Ctrl-P. The
`lattice` binary already accepts file paths as CLI arguments to open on launch (Chapter — CLI file
association); this chapter adds flags that instead render each file's preview, save it, and exit.

Two output formats are covered. They are deliberately one feature with one shape — same flag
grammar, same batch semantics, same output-naming rule, same failure signal — so that learning one
teaches the other:

| Flag             | Output                              | Requirements                |
| :--------------- | :---------------------------------- | :-------------------------- |
| `--export-html`  | the rendered preview as HTML        | XPT-00001 … 00003           |
| `--export-pdf`   | the rendered preview as a paginated PDF | XPT-00004 … 00006       |
| both             | printer-free PDF, render budget, no partial output, no dependence on timers | XPT-00007 … 00010 |
| `--export-pdf`   | paper chosen with `--paper`; the same page on every platform | XPT-00011 … 00012 |
| `--export-html`  | a self-contained document that renders its math offline | XPT-00013 |
| `--export-html`  | the preview's look, syntax highlighting included          | XPT-00014 |

<!--REQ-LTTCE-XPT-00001-->
**REQ-LTTCE-XPT-00001** — Launching `lattice` with `--export-html <path> [<path> ...]` SHALL, for each
path in order: render that file's Markdown preview exactly as the interactive preview pane would
(including substituting each rendered diagram for its raster image, per REQ-LTTCE-MRC-00001/00002, and
every other preview rendering rule), then write that rendered HTML to disk. No editor window SHALL be
shown to the user during this mode.

*Rationale*: "as though copy/pasting from the preview pane" is the product's own working definition of
faithful output — reusing that rendering path (rather than a second, independent Markdown→HTML
converter) is the only way the exported file and an interactive copy cannot drift apart.

<!--REQ-LTTCE-XPT-00002-->
**REQ-LTTCE-XPT-00002** — The output file for a given input path SHALL be saved alongside it, named by
replacing (or, if absent, adding) the input's extension with `.html`, and SHALL overwrite an existing
file at that path without prompting.

*Rationale*: matches the predictable, scriptable behaviour of a CLI conversion tool; the user driving an
explicit export already intends the result to exist at that name.

<!--REQ-LTTCE-XPT-00003-->
**REQ-LTTCE-XPT-00003** — When `--export-html` is given with no file paths, or a given file cannot be
read or rendered within a bounded time, Lattice SHALL log the failure and continue with the remaining
paths (if any) rather than hanging; the process SHALL exit with a non-zero status if any path failed to
export.

*Rationale*: a batch export over many files must not let one bad or slow file (a missing diagram
dependency, a huge document) block every file after it, while still giving the invoking script a
detectable failure signal.

<!--REQ-LTTCE-XPT-00004-->
**REQ-LTTCE-XPT-00004** — Launching `lattice` with `--export-pdf <path> [<path> ...]` SHALL, for each
path in order: render that file's Markdown preview exactly as REQ-LTTCE-XPT-00001 requires for HTML,
then write that rendered document to disk as a paginated PDF. The pagination, page header and type
sizing SHALL be those an interactive print of the same document produces — same print stylesheet,
same running file-name header, same zoom-scaled body size. No editor window and no print dialog
SHALL be shown to the user during this mode.

*Rationale*: the same argument as REQ-LTTCE-XPT-00001, one step further. "As though the user pressed
Ctrl-P and chose Save as PDF" is the product's working definition of a faithful printed page, so the
export must go through that same rendering and pagination rather than a second, independent one —
otherwise the file a script produces and the file a person produces from the same document drift
apart, silently and unprovably.

<!--REQ-LTTCE-XPT-00005-->
**REQ-LTTCE-XPT-00005** — The output file for a given input path SHALL be saved alongside it, named by
replacing (or, if absent, adding) the input's extension with `.pdf`, and SHALL overwrite an existing
file at that path without prompting. An input path relative to the current directory (`lattice
--export-pdf demo.md`) SHALL work exactly like an absolute one.

*Rationale*: identical in spirit and in wording to REQ-LTTCE-XPT-00002 — the two export modes must not
require the caller to learn two different naming rules, and the differing extension is what keeps an
HTML and a PDF export of the same source from overwriting each other.

<!--REQ-LTTCE-XPT-00006-->
**REQ-LTTCE-XPT-00006** — When `--export-pdf` is given with no file paths, or a given file cannot be
read, rendered, or written as a PDF within a bounded time, Lattice SHALL log the failure and continue
with the remaining paths (if any) rather than hanging; the process SHALL exit with a non-zero status
if any path failed to export. Where the host platform offers no supported way to produce a PDF,
Lattice SHALL report that explicitly as such a failure rather than exiting successfully with no
output.

*Rationale*: the batch-robustness argument of REQ-LTTCE-XPT-00003, plus one case HTML does not have.
Producing a PDF depends on a host facility that may be absent; a script must be able to tell "this
platform cannot" from "this file failed", and neither may look like success.

<!--REQ-LTTCE-XPT-00007-->
**REQ-LTTCE-XPT-00007** — PDF export SHALL NOT require a printer to be configured on the host. On a host with no printer, and with no print queue or print service reachable, `--export-pdf` SHALL still
produce the PDF.

*Rationale*: the PDF is written to a file; a printer never enters into it. Depending on one was an implementation accident of driving the host's print pipeline — on Linux, GTK resolved the *default*
printer through its CUPS backend before it would honour the file output already requested, so a machine with no printer failed with "Printer not found" and produced nothing. Printer-less machines
are not an edge case: every CI runner is one, and so is any desktop or server that only ever exports documents. A user who has never owned a printer must still be able to export a PDF.

<!--REQ-LTTCE-XPT-00008-->
**REQ-LTTCE-XPT-00008** — The time allowed for a document's preview to render during an export SHALL
be sufficient for a **cold** start: the first export performed by a process SHALL be given a longer
render budget than the exports that follow it in the same process. A correct render SHALL NOT be
abandoned because the machine, the application or its WebView had not been used yet.

*Rationale*: only the first export pays for paging the executable and the WebView's frameworks in,
constructing the process's first WebView, and parsing the frontend bundle. Measured on a macOS arm64
CI runner (2026-09-26): application launch alone took 4 s cold against 1 s warm, and a cold render of
`docs/demo/demo.md` — four Mermaid diagrams and KaTeX — exceeded a 20 s budget, while the *warm*
render of the same document by the same binary completed in 17 s, inside that budget by three
seconds. The user who meets the cold case is the most ordinary one there is: install Lattice, export a
document. A budget a correct render can miss because nothing was warm yet is not a safety net, it is a
source of false failure. The budget's purpose is to bound a render that will never finish — the wait
itself ends on the frontend's settled signal, not on the clock, so a generous bound costs a healthy
export nothing. The reported error SHALL state the budget that elapsed, so "too slow" can be told
apart from "too tight".

<!--REQ-LTTCE-XPT-00009-->
**REQ-LTTCE-XPT-00009** — An export SHALL NOT write an output file for a document whose diagrams
have not all finished rendering (each one either rasterised or shown as a render error). Such a
document SHALL be treated as a failed path under REQ-LTTCE-XPT-00003 / REQ-LTTCE-XPT-00006 — logged,
skipped, non-zero exit — and the reported error SHALL state how many diagrams were still unrendered,
out of how many, and the budget that elapsed. The time the export waits for diagrams SHALL be
derived from the render budget of REQ-LTTCE-XPT-00008, not set independently of it.

*Rationale*: a partially rendered document that reports success is the worst outcome an export can
have — worse than a failure, because nothing tells the user or the invoking script that the file is
wrong. It happened (CI, macOS Intel, 2026-09-26): the render budget had been raised to 90 s for a
cold start, but the wait for diagrams still ran on a separate, fixed 8 s clock. The cold render took
about 9 s, the diagram wait gave up at 8, and the export wrote a file with at most 2 of its 4 diagrams and
exited 0. Two bounds on one wait will drift apart the next time either is changed; one bound,
derived in one place, cannot.

<!--REQ-LTTCE-XPT-00010-->
**REQ-LTTCE-XPT-00010** — Whether an export completes SHALL NOT depend on timer or idle scheduling
inside the export window. Specifically: (a) the host SHALL NOT throttle or suspend the export
window's rendering because that window is not visible, wherever the host lets an application opt
out of such throttling; (b) every diagram SHALL reach a final state — rasterised, shown as a render
error, or marked as not rasterisable — and the export SHALL notice each final state when it happens,
not at the next tick of a clock; (c) a diagram that could not be rasterised SHALL fail that path at
once under REQ-LTTCE-XPT-00003 / REQ-LTTCE-XPT-00006, with an error that says so rather than one
reporting an elapsed budget. The render budget of REQ-LTTCE-XPT-00008 then bounds only a renderer that
never answers.

*Rationale*: the export window is invisible by design, and to the WebView an invisible window is a
hidden page — which macOS WebKit throttles, delaying timers and idle callbacks and eventually
suspending them. The export depended on both: the diagram wait polled on a 100 ms timer, and each
diagram's PNG was produced in an idle callback. The same build then passed or failed by luck (CI,
macOS Intel, 2026-09-27: an export of `docs/demo/demo.md` that had taken ~9 s the day before produced
nothing in 90 s, and even the frontend's own 80 s deadline never reported — its timer did not fire
in time either). Separately, a diagram whose rasterisation returned nothing carried neither a PNG nor
an error block, so it could only ever end in a timeout. A wait that ends on events cannot be starved
this way, and a failure that is known immediately is reported immediately.

<!--REQ-LTTCE-XPT-00011-->
**REQ-LTTCE-XPT-00011** — `--export-pdf` SHALL accept `--paper <name>` (also written `--paper=<name>`)
anywhere on the command line, where `<name>` is `a4`, `a3` or `letter`, compared without regard to
case. Every PDF of the run SHALL be laid out on that paper; without `--paper` the paper SHALL be A4.
When `--paper` is given without a value, or with any other value, the run SHALL export nothing and
exit with a non-zero code, logging an error that names the accepted values — before any window is
opened. The value after `--paper` SHALL never be taken for a file to export. `--export-html` SHALL
ignore `--paper`.

*Rationale*: the paper is a property of the output a script asks for, and "whatever the host
defaults to" gave US Letter on Windows and A4 on Linux for the same command (v0.3.28 release PDFs,
2026-09-27). An unknown value fails loudly rather than falling back to the default: a script that
asked for A3 and quietly received A4 would find out only on paper. A4 is the default as the
international standard size.

<!--REQ-LTTCE-XPT-00012-->
**REQ-LTTCE-XPT-00012** — On every desktop platform a PDF export SHALL produce paginated portrait
pages of exactly the requested paper size (REQ-LTTCE-XPT-00011). The margins SHALL be the same for
every paper and SHALL depend only on whether the platform prints the running header and page-number
footer:

- where it does (Windows), 2 cm on every side — the margin of the print stylesheet, which holds them;
- where it does not (Linux, macOS), 1 cm at the top, right and bottom, and 2 cm on the left.

The page geometry SHALL NOT depend on the host WebView's defaults.

*Rationale*: three hosts produced three different pages from one document. WebView2 used US Letter;
WebKitGTK, which ignores the CSS `@page` margin, put the text within a few millimetres of the paper
edge; and on macOS the export was a window-sized snapshot — a single 800 × 568 pt landscape page
holding only what fitted in the window, which also broke the pagination REQ-LTTCE-XPT-00004
requires. The running file-name header and "Page X of Y" footer are **not** covered here: they are CSS
page-margin boxes, which WebKit (Linux, macOS) does not render at all — a platform limitation recorded
in `30-architecture.md`, not a behaviour this requirement promises. Where they are absent, 2 cm at the
top and bottom held nothing, so those margins shrink to 1 cm (2026-09-28); the left keeps 2 cm as room
for binding or punching.

<!--REQ-LTTCE-XPT-00013-->
**REQ-LTTCE-XPT-00013** — The file `--export-html` writes SHALL be a complete HTML document — a
`<!DOCTYPE html>` declaration, a head declaring UTF-8 and titled with the source file's name, and the
rendered preview of REQ-LTTCE-XPT-00001, unchanged, as the content of its body. Its head SHALL carry the stylesheet the
preview's mathematics is laid out with, and that stylesheet's fonts, inside the file itself, so that
opened in a current desktop browser with no network access every formula appears once, laid out as the
preview shows it. The file SHALL NOT refer to any other file or network resource for its styling.

*Rationale*: KaTeX writes each formula twice — a MathML copy for assistive technology and the visible
layout — and only its stylesheet hides the one and lays out the other. Up to v0.3.32 the export was
the preview's body alone, without that stylesheet, so a browser showed every formula twice (once as
MathML, once as a garbled line of text) and drew each square-root bar as a rule across the page
(v0.3.32 release demo, 2026-10-05). The PDF did not suffer, because it is printed from the live
preview, which has the sheet. Embedding rather than linking keeps the file portable: it can be
mailed, archived or opened offline, and opening it never makes the reader's browser contact a
server.

<!--REQ-LTTCE-XPT-00014-->
**REQ-LTTCE-XPT-00014** — The file `--export-html` writes SHALL look like the preview it was rendered
from, in the preview's theme: code blocks syntax-highlighted in the preview's token colours, and
headings, tables, block quotes and code blocks styled as the preview styles them. The stylesheets for
this SHALL be carried inside the file, under the same no-external-resource rule as REQ-LTTCE-XPT-00013.
An export SHALL NOT be written while any code block of the document is still waiting for its syntax
highlighting; a block that cannot be highlighted within the render budget of REQ-LTTCE-XPT-00008 SHALL
fail that file under REQ-LTTCE-XPT-00003, like an unsettled diagram under REQ-LTTCE-XPT-00009. A code
block whose language is unknown, or whose parser fails to load, counts as settled — it is shown as plain
text in the preview too.

*Rationale*: the preview colours code with CSS rules scoped to its themed `.markdown-body` root, and
takes its document look from github-markdown-css. The v0.3.32 export carried neither, nor the root's
class and theme, so the token markup was in the file but every token was drawn in the text colour, and
the document fell back to browser defaults (reported 2026-10-05). Highlighting is also asynchronous —
each language's parser loads on demand — so an export that waits only for diagrams can catch code still
uncoloured; a document without diagrams settles at once. "As the preview shows it" includes the theme:
the file is styled in the theme the preview was rendered in.



## Chapter CLU — Command-Line Usage

`lattice` is started from a terminal to open files or to export them (Chapter XPT). Until 2026-11-06 an
option it did not know was silently dropped: a mistyped `--exprot-pdf a.md` opened an editor window instead
of exporting, and a script waiting for it hung. This chapter makes a wrong command line say so.

An *option* is any argument starting with `-`, and the help option `/?`. Every other argument — `/home/…`
included — remains a file path.

<!--REQ-LTTCE-CLU-00001-->
**REQ-LTTCE-CLU-00001** — When the command line contains an option Lattice does not know, Lattice SHALL
write `lattice: unknown option '<option>'`, naming the first such option, followed by a short usage text,
to standard error, and SHALL exit with status 2 without opening any window and without exporting anything.
Arguments a host or tool injects without the user typing them SHALL NOT count as unknown — such as the
`-psn_…` argument older macOS versions add, macOS user-defaults overrides (`-NS…` / `-Apple…`, each with its
value, e.g. `-NSDocumentRevisionsDebugMode YES` from Xcode) and `--color` from `cargo tauri dev`; the value
of such an argument SHALL NOT be taken for a file. An option's value (`--paper a3`) is not an option; an
unknown *value* remains the error of the option it belongs to (REQ-LTTCE-XPT-00011). This applies to the
desktop platforms; Android and iOS have no command line of their own and SHALL NOT check their process
arguments.

*Rationale*: an unknown option is a mistake, and the cheapest moment to report it is before anything
happens. Status 2 is the usual "usage error" status and differs from the 1 an export failure returns
(REQ-LTTCE-XPT-00003), so a script can tell "called wrongly" from "export failed".

<!--REQ-LTTCE-CLU-00002-->
**REQ-LTTCE-CLU-00002** — When the command line contains `--help`, `-h` or `/?`, Lattice SHALL write the
same usage text to standard output and SHALL exit with status 0 without opening any window — also when the
command line contains an unknown option too. The usage text SHALL fit on one screen (at most 15 lines, none
wider than 80 columns) and SHALL name every option a user types — the export options, `--paper` with every
accepted value, and the help options. Host-injected arguments (REQ-LTTCE-CLU-00001) are not user options and
are not listed.

<!--REQ-LTTCE-CLU-00003-->
**REQ-LTTCE-CLU-00003** — On Windows, the text of REQ-LTTCE-CLU-00001/00002 SHALL appear in the console
`lattice` was started from, although the release build is a windowed program (`/SUBSYSTEM:WINDOWS`) that Windows
starts without a console, and SHALL go to the file or pipe instead when standard output or standard error
is redirected.

*Rationale*: without this the requirement above is met on paper and invisible in practice — the text is
written to no console at all. Note that `cmd` and PowerShell do not wait for a windowed program, so the text
can appear after the next prompt; piping (`lattice --help | more`) or `start /wait` avoid that.

<!--REQ-LTTCE-CLU-00004-->
**REQ-LTTCE-CLU-00004** — After an ordinary install, typing `lattice` in a terminal opened afterwards SHALL
start the installed Lattice, with no setup by the user: on Windows from the installer and from the Microsoft
Store, and on Linux from the `.deb` package. The Windows installer SHALL add only its install folder to the
current user's `PATH`, never to the system-wide one, and SHALL leave every other entry — its order, its spelling
and unexpanded variables such as `%USERPROFILE%` — unchanged; installing again SHALL NOT add it twice; and
uninstalling SHALL take it off again, restoring the user's `PATH` as it was before the install. Failing to change
the `PATH` SHALL NOT fail the install or the uninstall. The Store package SHALL provide the command as an app
execution alias. The command is `lattice` only. The Linux AppImage and macOS are not covered yet (AppImage: the
user places the file; macOS: a `.pkg` installer is planned), and running Lattice in a session without a desktop
(for example over SSH) is not required.

*Rationale*: the command-line export (Chapter XPT) and the help (REQ-LTTCE-CLU-00002) are only useful when
`lattice` can be typed without a full path. A `PATH` damaged by an installer breaks every other program of the
user, hence "only its own entry, everything else unchanged": a long `PATH` read into an installer's
fixed-length string and written back would lose its end. Decided by the product owner, 2026-11-09 and 2026-11-13.



## Chapter FWT — File Watching and External Reload

Lattice watches the open file so a change made by another program (a `git checkout`, a sync client, a
second Lattice window) can be picked up without the user reopening the document. That watch points at the
same file Lattice itself writes to, on every autosave and every save-on-blur — so the naive reading of a
filesystem notification is wrong most of the time: the change it reports is usually Lattice's own.

Acting on such a notification is not a cosmetic mistake. Loading a document replaces the editor's state,
and the editing state — undo history and caret position — dies with it. This chapter exists because that
outcome was reachable while the user was typing: the caret moved to the top of the file mid-sentence, the
undo stack emptied, and the keystrokes typed during the reload were silently discarded.

<!--REQ-LTTCE-FWT-00001-->
**REQ-LTTCE-FWT-00001** — A filesystem notification whose file content is unchanged since Lattice last
read or wrote that file SHALL NOT be reported to the editing session as an external change.

*Rationale*: every save makes the operating system notify Lattice about Lattice. Content — not the
notification itself, and not a timer — is the only sound test of whether anything actually changed.

<!--REQ-LTTCE-FWT-00002-->
**REQ-LTTCE-FWT-00002** — The document SHALL be replaced only as the result of an explicit load: opening a
file, restoring a session, or reloading a file that has demonstrably changed on disk. No other event —
including any repaint, re-render or stale copy of previously loaded text — SHALL replace the document.

*Rationale*: replacing the document is destructive and irreversible (the undo history that would reverse
it is exactly what gets destroyed). A destructive operation must be something the application asks for,
never something it can drift into.

<!--REQ-LTTCE-FWT-00003-->
**REQ-LTTCE-FWT-00003** — While the document holds unsaved changes, an external change SHALL NOT be
loaded. This SHALL hold for changes made at any point before the reload completes, including while the
file is being read.

*Rationale*: unsaved work outranks the disk copy. A check performed only at the start of an asynchronous
reload leaves a window in which the user's keystrokes lose to a copy that was already stale when it was
read.

<!--REQ-LTTCE-FWT-00004-->
**REQ-LTTCE-FWT-00004** — When the file being edited is reloaded, the caret SHALL be kept at its offset in
the document, clamped to the length of the newly loaded text. When a *different* file is opened, the caret
SHALL be placed at the start of the document. In both cases the loaded document SHALL be presented as
having no unsaved changes.

*Rationale*: a reload the user did not initiate should disturb them as little as the new content allows;
sending the caret to the top of a long document loses their place for no reason. A newly opened file is a
different document, in which the previous offset carries no meaning at all.

## Chapter DLN — Daily Note

A daily note is one Markdown file per calendar day, kept in the folder named by the setting **"Daily Notes
Path"**. The user reaches today's note with one action, from wherever they are, and finds it either freshly
started with a title or exactly as they left it.

<!--REQ-LTTCE-DLN-00001-->
**REQ-LTTCE-DLN-00001** — The application SHALL offer the command "open today's daily note" in two places:
as an entry of the application menu, and as a single toolbar button placed immediately to the left of the
font-size controls (`−` / `+`). Both SHALL carry the icon 🗒 (U+1F5D2 SPIRAL NOTE PAD) and SHALL behave
identically. After the command completes, today's daily note SHALL be the open document, loaded like any
other file.

<!--REQ-LTTCE-DLN-00002-->
**REQ-LTTCE-DLN-00002** — Today's daily note SHALL be the file `<prefix>-YYYY-MM-DD-ddd.md` directly inside
the Daily Notes Path folder, where `<prefix>` is the setting of REQ-LTTCE-DLN-00005, `YYYY-MM-DD` is the
local date, and `ddd` is the English three-letter weekday (`Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`, `Sun`)
regardless of the system language. Example: prefix `DLN` on Tuesday 4 August 2026 gives
`DLN-2026-08-04-Tue.md`. When the prefix is empty the name SHALL be `YYYY-MM-DD-ddd.md`, with no leading
hyphen. A missing Daily Notes Path folder SHALL be created, parent folders included.

<!--REQ-LTTCE-DLN-00003-->
**REQ-LTTCE-DLN-00003** — When today's daily note already exists, it SHALL be opened as it is: its content
SHALL NOT be changed, truncated, replaced or deleted, whatever the current settings. This SHALL also hold
when two application windows run the command at the same moment.

<!--REQ-LTTCE-DLN-00004-->
**REQ-LTTCE-DLN-00004** — When the command creates today's daily note, the new file SHALL contain exactly
one title line, chosen by the setting of REQ-LTTCE-DLN-00006:

- OFF: `# Daily Note: <name>`, where `<name>` is the file name without `.md`
  (e.g. `# Daily Note: DLN-2026-08-04-Tue`);
- ON: `# Daily Note: YYYY CWWW ddd`, where `WW` is the two-digit ISO 8601[^iso8601] calendar week (weeks
  start on Monday; week 1 is the week containing the year's first Thursday), `YYYY` is the year that
  calendar week belongs to, and `ddd` is as in REQ-LTTCE-DLN-00002 (e.g. `# Daily Note: 2026 CW42 Sun`).

A file that already existed SHALL NOT receive a title (REQ-LTTCE-DLN-00003).

*Rationale*: for a few days around New Year the calendar week belongs to the neighbouring year — Monday
29 December 2025 is week 1 of 2026, Friday 1 January 2027 is week 53 of 2026. Pairing the week number with
the calendar year instead would name a week that does not exist in the year shown.

<!--REQ-LTTCE-DLN-00005-->
**REQ-LTTCE-DLN-00005** — A setting **"Daily Note Prefix"** (persisted key `dailyNotePrefix`) SHALL hold
the prefix of REQ-LTTCE-DLN-00002: zero to three characters, each one a Latin letter (`A`–`Z`, `a`–`z`) or
a digit (`0`–`9`). The default SHALL be `DLN`; an empty value SHALL mean "no prefix" and SHALL be kept as
such, not replaced by the default. The Settings panel SHALL NOT accept any other character or a fourth
character. A value in the hand-editable settings file that breaks this rule SHALL fall back to the default
as described in REQ-LTTCE-SET-00001, and a value breaking it that arrives over IPC[^ipc] SHALL be refused
before any file or folder is created.

<!--REQ-LTTCE-DLN-00006-->
**REQ-LTTCE-DLN-00006** — A setting **"Use Calendar Week Title"** (persisted key `useCalendarWeekTitle`)
SHALL select the title of REQ-LTTCE-DLN-00004. It SHALL be **OFF by default**, SHALL be settable from the
Settings panel, and SHALL be persisted to the vault `settings.json`.

<!--REQ-LTTCE-DLN-00007-->
**REQ-LTTCE-DLN-00007** — When the command of REQ-LTTCE-DLN-00001 is used while the Daily Notes Path is not
known, the application SHALL tell the user so in a visible message that names where to set it
(Settings ▸ Daily Notes ▸ "Daily Notes Path"), and SHALL create nothing. It SHALL NOT silently do nothing.

<!--REQ-LTTCE-DLN-00008-->
**REQ-LTTCE-DLN-00008** — The Daily Notes Path folder SHALL be taken from the setting "Daily Notes Path"
(persisted key `dailyNotesPath`) of the selected vault (Chapter VLT), resolved against that vault's *notes
root* (REQ-LTTCE-DLN-00009):

- an empty or absent value SHALL mean the folder `daily` directly inside the notes root;
- the text `{notesRoot}` in the value SHALL stand for the notes root (e.g. `{notesRoot}/journal`);
- any other value SHALL be used as written.

When a path that begins with the notes root is saved from the Settings panel, it SHALL be stored with
`{notesRoot}` in place of the notes root, so that a vault that is moved or copied keeps its daily notes
inside itself. A path outside the notes root SHALL be stored as entered.

*Rationale*: written down 2026-10-29 from the existing behaviour. Because an empty value has a default, the
"not known" case of REQ-LTTCE-DLN-00007 arises only when no settings could be loaded at all.

<!--REQ-LTTCE-DLN-00009-->
**REQ-LTTCE-DLN-00009** — The notes root of a vault SHALL be the folder that holds its `.lattice` folder,
with one exception: the notes root of the home vault SHALL be the folder `lattice-notes` inside the home
vault's folder (on desktop the user's home folder, e.g. `<home>/lattice-notes/daily` for the default
setting), so that notes never land loose in the home folder.

## Chapter VLT — Vault Selection

A *vault* is a folder holding a `.lattice/settings.json`; its settings (theme, Daily Notes Path, …) apply to
the documents below it. A document opens in the nearest vault above it. There is always a *home vault*
under the user's home folder (on mobile: the app's data folder), created on first use, for documents outside
any vault.

<!--REQ-LTTCE-VLT-00001-->
**REQ-LTTCE-VLT-00001** — A window opened **without a document** SHALL select a vault and apply its settings
before the user's first action, exactly as a window opened with a document does. Every command that depends
on a setting — the daily note of Chapter DLN, the Settings panel — SHALL work in such a window from its
first moment, without a document or the Settings panel having to be opened first.

*Rationale*: before this requirement, a window started without a document ran with no vault at all until a
document or the Settings panel happened to select one; the daily-note button did nothing in the meantime.

<!--REQ-LTTCE-VLT-00002-->
**REQ-LTTCE-VLT-00002** — The application SHALL remember the **last vault** it selected other than the home
vault — through a document, "Initialize Vault Here", or a vault in the working directory — per user and per
device, in the operating system's standard per-user, per-device application data folder. A window opened
without a document SHALL select that remembered vault, unless its working directory itself holds a vault,
which then takes precedence. Selecting the home vault SHALL NOT replace the remembered vault, however its
path is spelled, and a headless export (Chapter XPT) SHALL NOT read or change the remembered vault.

<!--REQ-LTTCE-VLT-00003-->
**REQ-LTTCE-VLT-00003** — When the remembered vault no longer exists (moved, deleted, its drive not
connected), a window opened without a document SHALL select the home vault and SHALL record why in the
application log. A remembered value that does not name a vault's `.lattice/settings.json` SHALL be
ignored the same way, so that saving settings can never write to any other file.

## Chapter WIN — Editor Window

<!--REQ-LTTCE-WIN-00001-->
**REQ-LTTCE-WIN-00001** — On desktop, a new editor window SHALL open with a content area of **850 × 600**
logical pixels (width × height; the operating system's title bar and frame come on top, and display scaling
multiplies both).

<!--REQ-LTTCE-WIN-00002-->
**REQ-LTTCE-WIN-00002** — The application menu (the toolbar's **Menu** button) SHALL open three quarters of
the window's width wide, so that it narrows as the window narrows, and SHALL never be narrower than
250 logical pixels.

*Rationale*: written 2026-11-07. Until v0.3.55 the menu was 250 pixels wide whatever the window's size, so
long entries wrapped even in a wide window. The lower limit is that width, so a narrow window keeps the menu
as it was.

<!--REQ-LTTCE-WIN-00003-->
**REQ-LTTCE-WIN-00003** — Settings SHALL offer two choices of start view, **When Started With a File** and
**When Started Without a File**, each a dropdown of the six view modes of the toolbar (Edit, Preview, and the
four Dual modes), with the toolbar's labels. A window that opens with a document — given on the command line,
opened from the operating system, or opened in a new window — SHALL show the view chosen by the first; a window
that opens without one SHALL show the view chosen by the second. The defaults SHALL be **Preview** with a
document and **Edit** without one, also when the stored value is missing or not one of the six. The start view
SHALL be applied once, when the window opens: a change in Settings SHALL apply to windows opened afterwards, a
view the user picks SHALL NOT be replaced by it, and a headless export (Chapter XPT) SHALL be unaffected.

*Rationale*: written 2026-11-13, requested by the product owner. Until then every window opened in Edit. A
document opened from outside is usually opened to be read, a new empty window to be written in.

## Chapter RCT — Recent Files

The File menu's **Open Recent** lists the documents the user worked on last, to open one again with a click.

<!--REQ-LTTCE-RCT-00001-->
**REQ-LTTCE-RCT-00001** — Open Recent SHALL list the paths of the documents most recently opened or saved,
newest first, each path once, at most 20; choosing one SHALL open that document.

<!--REQ-LTTCE-RCT-00002-->
**REQ-LTTCE-RCT-00002** — When the chosen entry's file is not found, or its path now names a folder, the
application SHALL NOT try to open it; it SHALL ask the user, naming the path, whether to remove the entry from
Open Recent, and SHALL remove it only when the user agrees. When the entry cannot be checked for any other
reason (access denied, an invalid path), the application SHALL try to open the document as before and SHALL
keep the entry.

*Rationale*: written 2026-10-30. The list filled with paths that could not be opened — fixture files of the
automated tests, which shared the developer's WebView storage (fixed in the test harness) — and nothing ever
removed a dead entry. "Not found" is not proof that a file is gone: an unplugged stick, an unmounted volume or a
Windows path over 260 characters report it too. So the user decides; nothing is removed without asking (the
first design removed automatically; review, 2026-10-30).

<!--REQ-LTTCE-RCT-00003-->
**REQ-LTTCE-RCT-00003** — Each Open Recent entry SHALL show its document's full path. A path wider than the
menu SHALL wrap onto further lines and SHALL NOT be shortened.

*Rationale*: written 2026-11-07. Until v0.3.55 a path longer than 40 characters was shown as `.../<file name>`,
so two documents of the same name in different folders could not be told apart. The wider menu
(REQ-LTTCE-WIN-00002) was made for these paths.

## Chapter FOS — Third-Party Licence Compliance

Lattice is offered under the GNU Affero General Public License, version 3 or any later version
(AGPL-3.0-or-later), and alternatively under a commercial licence. It is built from several hundred
third-party open-source components. Their licences allow redistribution on conditions — most of them that
each copy carries the component's copyright notice and licence text. This chapter makes every copy of
Lattice meet those conditions, and keeps components out whose licence would conflict with either of
Lattice's own licences.

<!--REQ-LTTCE-FOS-00001-->
**REQ-LTTCE-FOS-00001** — Every distributed desktop package — Windows installer, Microsoft Store package,
Debian package, AppImage and macOS disk image — SHALL contain Lattice's `LICENSE` and the third-party
notices of REQ-LTTCE-FOS-00002, identical to those of the source tree it was built from.

*Deferred*: the Android and iOS packages do not carry them yet; neither can be tested where Lattice is
developed (follow-up FU-6).

<!--REQ-LTTCE-FOS-00002-->
**REQ-LTTCE-FOS-00002** — The third-party notices (`THIRD-PARTY-NOTICES.md`) SHALL list every third-party
component built into Lattice for any published target — Rust crates, the npm packages of the user
interface, and components no package manager reports, such as the Rust standard library — each with its
version, the licence under which Lattice uses it, its copyright notices, and the full licence text that
licence requires to accompany a copy; a component used under a copyleft licence SHALL also name where the
source code of that exact version can be obtained. They SHALL be generated from the dependency lock files, and the same
inputs SHALL always produce the same bytes. They SHALL open with a summary of the licences in use, each
with its type — permissive, public-domain dedication, weak copyleft or strong copyleft — and its number of
components, naming every component used under a copyleft licence. Each release SHALL publish them, together with one
machine-readable bill of materials (CycloneDX) per built target, next to its installers; the bills of
materials SHALL be published together in one archive, so that the release lists them as one download
beside the installers. Every pull request
into the development branch — an automated dependency update included — SHALL be checked against the
licence policy and the committed notices before it is merged, and so SHALL every change pushed to the
development branch directly, right after it arrives; a mismatch SHALL fail that check and state how to
regenerate the notices.

The system libraries the Linux AppImage carries from its Ubuntu build image are covered by
REQ-LTTCE-FOS-00006, in their own section of the same notices.

*Rationale*: before this chapter no package carried any third-party notice, so every release fell short of
the attribution condition of the MIT, BSD, ISC, Apache and similar licences of the components it contains.

<!--REQ-LTTCE-FOS-00003-->
**REQ-LTTCE-FOS-00003** — The Settings panel SHALL name Lattice's licence and offer "Open-source licences",
which opens the bundled third-party notices in an editor window. That window SHALL NOT let the user change
the document, and saving to any file inside the application's installed resources SHALL be refused.

*Rationale*: a per-user Windows installation puts the resources in a folder the user may write to; without
the refusal one keystroke and an autosave would alter the installed notices.

<!--REQ-LTTCE-FOS-00004-->
**REQ-LTTCE-FOS-00004** — A release SHALL NOT be published from a source tree in which any shipped
third-party component has no licence, a licence the licence policy denies, or a licence the policy does not
classify. The policy SHALL admit a licence only if it fits **both** of Lattice's licences, and SHALL be one
versioned file in the repository. A licence clarification for a single component SHALL be tied to the
content hash of the file that proves it, and an exception SHALL carry an expiry date.

<!--REQ-LTTCE-FOS-00005-->
**REQ-LTTCE-FOS-00005** — An HTML document exported by Lattice SHALL carry, inside the file itself, the
copyright notices and licence texts of every third-party component whose material the export copies into
it — today KaTeX's stylesheet and fonts and github-markdown-css — generated from the same inputs as the
notices of REQ-LTTCE-FOS-00002 and naming the version the export actually contains. It SHALL also point
to the permission under which Lattice's own styles may be used in exported documents.

*Rationale*: an exported file is a copy of that material, handed on by the user; the MIT licence asks
every copy to carry its notice, and the file travels without Lattice's bundled notices. Found while
rewriting the licensing statement (follow-up FU-11).

*Open*: a PDF export embeds subsets of the KaTeX fonts and carries no notice; whether one is needed, and
where a PDF could carry it, is a question for legal review. Diagrams are not affected — they reach an
export as rendered images, not as Mermaid's code.

<!--REQ-LTTCE-FOS-00006-->
**REQ-LTTCE-FOS-00006** — Every file the Linux AppImage carries SHALL be Lattice's own, written by the
build, a reviewed bundler part (the AppImage runtime, AppRun and its hooks), or come from a package whose
licence was reviewed for what it ships, recorded in one versioned file with the content hash of the
package's copyright file; any other file, a package not reviewed, a changed copyright file, a runtime of
another commit than the reviewed one, or a licence the policy does not admit SHALL fail the build of that
AppImage. A GPL-only library SHALL NOT be carried. The LGPL and similar licences SHALL be admitted only for
libraries loaded at run time as separate, replaceable files, and for programs of their own that Lattice's
code does not link with — never for code linked into Lattice's own executable or bundle. The AppImage SHALL
carry the Debian copyright file of every package it carries a file from, and every licence text those files
refer to; a missing one SHALL fail the build. The third-party notices SHALL list every reviewed package with
its licence and source package and every bundler part, and carry a written offer of the corresponding source
code for every library under the LGPL, the GPL or the MPL, valid for at least three years. Each release
SHALL publish, per AppImage, a machine-readable bill of materials (CycloneDX) with the exact package
versions it contains, in the release's archive of bills of materials (REQ-LTTCE-FOS-00002).

*Rationale*: until v0.3.37 every AppImage carried about 170 libraries from about 110 Ubuntu packages that no
lock file lists — among them libjbig (GPL-2.0-or-later only), pulled in solely by GTK's TIFF image loader,
which conflicts with Lattice's commercial licence. Found and removed under follow-up FU-1.

*Open*: whether pointing to Ubuntu's source archive in addition to the written offer suffices, and whether a
library inside the read-only AppImage counts as "replaceable" (it does once the AppImage is unpacked), are
questions for legal review. The commercial licence must not forbid reverse engineering for debugging a
replaced LGPL library (LGPL-2.1 section 6). Also for legal review: the AppImage runtime links libfuse
(LGPL-2.1-only) statically; Lattice treats it as a separate program whose public source allows a rebuild
with a modified libfuse.

<!--REQ-LTTCE-FOS-00007-->
**REQ-LTTCE-FOS-00007** — Every CI run, every pull request into the development branch and every change
pushed to it SHALL check the third-party components of both lock files against public vulnerability
advisories — the GitHub advisory
database for the npm packages, the RustSec database for the Rust crates — and report each finding with its
advisory, its severity where the database gives one, and whether a published target ships the component. A
release SHALL NOT be published while a component shipped for any published target has a known
vulnerability, unless one versioned file in the repository records an exception for that advisory and that
package, with a reason and an expiry date; an expired exception SHALL NOT count, and an audit that could not
run SHALL block the release as well. Outside a release, findings SHALL only be reported. Advisories that
report no vulnerability — an unmaintained or unsound crate, a yanked version — and vulnerabilities of
components no published target ships SHALL be reported and SHALL NOT block.

*Rationale*: the licence gate (REQ-LTTCE-FOS-00004) says nothing about known vulnerabilities, and
Dependabot alerts do not stop a release. The block sits where a vulnerable component would reach users: a
new advisory appears without any change to the code, and failing every pull request on it would stop
unrelated work until the dependency is fixed (follow-up FU-9).

<!--REQ-LTTCE-FOS-00008-->
**REQ-LTTCE-FOS-00008** — Where a component contains material under a licence it does not declare — code
taken from another project with its own licence header, fonts under their own licence — and a person has
decided that finding of a scan of the component sources, the third-party notices of REQ-LTTCE-FOS-00002
SHALL carry it under that component: the licence, the copyright lines found with it, the text as found in
the component where it can be quoted, and the licence's standard text where one exists. The decisions SHALL
come from one versioned file in the repository that names, per decision, the files and lines it covers and
the content hash of each file; a file that differs from the one decided on, or a licence the policy of
REQ-LTTCE-FOS-00004 does not admit, SHALL fail the licence check and the notices. A decision for a component
version that is no longer shipped SHALL be reported, and SHALL block a release. An exported document (REQ-LTTCE-FOS-00005) SHALL also
carry the decisions that concern the material it copies.

*Rationale*: the notices of REQ-LTTCE-FOS-00002 come from each component's declared licence. A scan of
Lattice v0.3.50 (Legattice, 2026-10-28) found 28 decisions' worth of material that licence does not cover —
among them dav1d and x264 assembly, W3C text, the Sun and FreeBSD maths code, KaTeX's fonts under the SIL OFL
and the Alliance for Open Media Patent License, whose section 1.2.1(b) asks for its text with every binary.

<!--REQ-LTTCE-FOS-00009-->
**REQ-LTTCE-FOS-00009** — Builds, their licence check and the release gate.

*Starting and publishing.* A build SHALL start only from a pushed tag or by hand ("Run workflow"); a push to a
branch SHALL NOT start one. A release SHALL be published only from a tag of exactly the form `vX.Y.Z` (a
**final release**). Every other tag (a **candidate**, e.g. `vX.Y.Za`, `vX.Y.Z-rc1`) SHALL build and check
exactly like a final release and SHALL NOT be published; a build by hand on a branch SHALL NOT be published.

*Parameters.* Which licence check runs SHALL depend on these parameters only:

| Parameter | Where it is set | Default |
| --- | --- | --- |
| `LEGATTICE_URL` | repository variable: **where** Legattice is | — |
| USE_LEGATTICE (`use_legattice`) | the form of a build by hand: **whether** Legattice is used | FALSE |
| ForceDeepScan (`force_deep_scan`) | the form of a build by hand | FALSE |

A pushed tag has no form; its parameters have their defaults. Every tag build, final release or candidate,
SHALL use Legattice: USE_LEGATTICE SHALL be TRUE for it whatever the form says, and when the form said FALSE
(or there was none) the build summary SHALL say **in bold** that the tag is the reason. On a branch,
USE_LEGATTICE SHALL be the form's value. ForceDeepScan SHALL always be the form's value.

| Build | USE_LEGATTICE |
| --- | --- |
| final release tag `vX.Y.Z`, pushed or by hand | TRUE (bold note when the form said FALSE) |
| candidate tag, pushed or by hand | TRUE (bold note when the form said FALSE) |
| by hand on a branch | the form's value |

*The licence check.*

| USE_LEGATTICE | `LEGATTICE_URL` | ForceDeepScan | Licence check | Results of earlier scans |
| --- | --- | --- | --- | --- |
| FALSE | empty or the supported Legattice | any | **lightweight** (REQ-LTTCE-FOS-00002); a ticked ForceDeepScan is ignored with a warning | — |
| TRUE | the supported Legattice | FALSE | **Legattice, optimal** | used |
| TRUE | the supported Legattice | TRUE | **Legattice, deep** | ignored; the scan summary says it was asked for by this run |
| TRUE | empty | any | the build SHALL stop at once: "Legattice is to be used, but LEGATTICE_URL is empty" | — |
| any | anything else | any | the build SHALL stop at once, naming the supported Legattice | — |

A **Legattice scan** SHALL list every component Lattice ships and Lattice itself at the build's commit, and
SHALL decide the licence topics from all of them. An **optimal** scan SHALL scan the sources only of what no
usable earlier scan of this repository has scanned (a new component, a new version, Lattice's own changed
code), and SHALL take the rest from the newest usable earlier scan, from any branch or tag; a component no longer
shipped SHALL drop out of the results. A **deep** scan SHALL scan the sources of everything again. Whenever a
scan uses no earlier results, its summary SHALL say so and why. Every scan that completes its scanning SHALL keep
its results for later scans, also when the build's publication is then blocked.

*Building.* The build SHALL NOT wait for the Legattice scan: the installers SHALL carry the committed notices,
and the scan runs at the same time. The committed notices SHALL first be checked to be up to date with the
committed notice additions and the shipped components; then the notices generated from the scan SHALL be
compared with the committed ones **in content**: which scan and which ledger commit made them is not a difference.

*Release gate.* Publication of a **final release** SHALL be blocked if, and only if, the build failed (a build
leg, the MSIX bundle, or a licence check of REQ-LTTCE-FOS-00002/00004/00007 on the scan's notices), or the
Legattice scan failed or reports a finding without a current decision (open, reopened or pending removal,
REQ-LTTCE-FOS-00008), or the notices generated from the scan differ in content from the committed ones. When blocked, the
build SHALL still complete and keep its installers, and its summary SHALL say why publication was blocked and
what to correct (which topics to decide in the ledger, or which part of the scan failed). Once the missing
decisions are made, re-running the stopped parts of the same build SHALL let it publish. For a
**candidate**, a finding without a current decision SHALL fail its Legattice scan exactly as for a final
release, so that a candidate shows in advance what the release would hit; different notices SHALL only be
reported, and a candidate is never published either way. For a build by hand on a branch, findings without a
decision and different notices SHALL be reported in the summary and SHALL NOT fail the build. Whenever the scan
fails, the summary SHALL say step by step how to correct it: where the topics to decide are listed, where the
scan's ready drafts for them are, that they are signed in the ledger, that the ledger's main is pushed (the scan
reads the ledger from there), and that the stopped parts are then re-run. Whenever the build reports something
to correct, its summary SHALL end with a cheat sheet: the terminal, the folder and each command needed, with the
build's own values (run, repository, commit) filled in, ready to copy — no placeholder a person must replace. A published release SHALL
attach the scan's report and the notice additions it used.

*Private ledger.* The ledger SHALL be kept in a repository of its own, which may be private. The build SHALL
read it without naming that repository in its public files or logs, and SHALL NOT publish why a finding was
decided or who decided it — not in the scan's report, its summary, its drafts or the notice additions, nor in
anything built from them; what was decided (the outcome, the licence and the date) MAY be published.

*Notices back by pull request.* For every build that used Legattice — final release, candidate or a build by hand
— whose scan succeeded (no finding without a current decision, no scan failure) and whose scan's notices differ
in content from the committed ones, the build SHALL open a pull request that brings the scan's notices: into
the development branch for a tag, into the branch that was built for a build by hand. It SHALL open at most one
per built commit, and a re-run SHALL reuse it. For a final release, publication is then blocked by the
difference alone; merging the pull request and building again from a new tag SHALL let that build publish.
When the scan did not succeed, the build SHALL NOT open a pull request: it SHALL only report the results and
what to correct.

*Rationale*: until v0.3.51 the scan of the sources ran only by hand, so a release could ship with an undecided
finding, and notices made for older dependency versions. From v0.3.52 every tag scanned first and the build
waited for it (decided by the product owner, 2026-10-29/30). From 2026-11-12 (product owner): the scan keeps
its results across tags, so a release scans only what changed; the build no longer waits for it, and the gate
moves from "before building" to "before publishing" — a release is still never published undecided or with
notices other than the scan's, and a blocked release brings the right notices to dev through a pull request, so
the next tag passes. The scan is decided by explicit parameters instead of by the tag's name, so a build by hand
can run it too (for example to fill the store of scan results before a release); "only exactly vX.Y.Z
publishes" stays the one rule tied to the name. A deep scan stays possible, by hand, when the earlier results
must not be trusted. The trigger on branch names (`*build*`) is removed: it was never used.

## Chapter APT — Installing with apt

<!--REQ-LTTCE-APT-00001-->
**REQ-LTTCE-APT-00001** — Every published release SHALL be installable and updatable on Debian and Ubuntu,
x86-64 and ARM64, with `apt` from a package repository on the release site, under either package name
`lattice` or `lattice-md`. Setting the repository up SHALL take installing one package,
`lattice-md-keyring`, which carries the signing key and the package source entry. The repository SHALL be
signed, so that apt refuses a modified index or package. A renewed or replaced signing key SHALL reach
users as an ordinary update of that package, in one release: while a key is replaced, the index SHALL be
signed by both the old and the new key and the package SHALL carry both. A release SHALL NOT publish
that package with changed content unless its version is higher. The release page SHALL show how to install. While no
signing key is configured for the repository, releases SHALL be published as before, without the
repository; every build SHALL still build the repository from its own Debian package and check it with
apt.

*Rationale*: until v0.3.56 a Linux user downloaded the `.deb` by hand and got no updates. A repository on
the existing release site needs no new account or service, and `apt` checks every download against the
key — which a downloaded `.deb` does not. Shipping the key in a package removes the manual key step from
renewal and rotation, which, done once in years, would otherwise go wrong (decided by the product owner,
2026-11-08). During a replacement the old key stays trusted, so after a leak the next release must drop it.
`lattice` stays the package name: Tauri derives it from the product name, which also names
the other installers; `lattice-md` is the declared alias.

---

[^mermaid]: Mermaid — a JavaScript diagramming library rendering text definitions inside fenced code blocks
    as SVG diagrams. <https://mermaid.js.org>

[^katex]: KaTeX — a fast math typesetting library rendering TeX notation to HTML/SVG in the browser.
    <https://katex.org>

---

[^html]: HTML — HyperText Markup Language.

[^webview]: WebView — the embedded browser rendering engine used by Tauri to display the application UI
    (WebView2 on Windows, WKWebView on macOS).

[^tauri]: Tauri — the Rust-based framework used to build Lattice as a native desktop and mobile application.
    <https://tauri.app>

[^tls]: TLS — Transport Layer Security. `https://` uses TLS to encrypt traffic; `http://` does not.
    Plain HTTP leaks request content and headers to any network observer.

---

[^gfm]: GFM — GitHub Flavored Markdown. The Markdown dialect specified by GitHub, extending CommonMark
    with tables, task lists, strikethrough, and autolinks. Specification: <https://github.github.com/gfm/>

[^cm6]: CM6 — CodeMirror 6. The sixth major version of the CodeMirror browser-based code-editor library,
    used in Lattice as the editing surface. <https://codemirror.net>

[^atx]: ATX heading style — headings prefixed with one or more `#` characters (e.g. `## Heading`).
    Named after Aaron Swartz's *atx* plain-text formatting tool (2002).

[^wcag]: WCAG — Web Content Accessibility Guidelines. Published by the W3C, WCAG defines success criteria
    for making web content accessible to people with disabilities. <https://www.w3.org/WAI/standards-guidelines/wcag/>

[^spice]: SPICE — Software Process Improvement and Capability dEtermination (ISO/IEC 15504). A framework
    for assessing and improving software development processes.

[^toc]: TOC — Table of Contents.

[^tsv]: TSV — Tab-Separated Values. A plain-text tabular format: one record per line, fields separated by
    TAB. It is the `text/plain` clipboard flavour every major spreadsheet application writes when a cell
    range is copied.

[^ipc]: IPC — Inter-Process Communication. In Lattice: the Tauri command channel between the
    WebView frontend and the Rust backend (`invoke`).

[^iso8601]: ISO 8601 — the International Organization for Standardization's standard for representing
    dates and times, including the week-numbering ("calendar week") scheme used in Europe.

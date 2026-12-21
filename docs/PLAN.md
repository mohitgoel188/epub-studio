# EPUB Studio plan

Goal: open `.epub` files in a PyCharm editor tab with a proper reading view, and an image
viewer you can select, zoom and pan. Nothing on the JetBrains Marketplace does this (checked
2026-12-21): the ~20 EPUB plugins are tool-window "read novels while coding" readers; the closest,
AnyReader, deliberately avoids editor tabs and has only a basic lightbox.

## Stack

Kotlin plugin (sinceBuild 263, JDK 25) + Vite/TypeScript webview in JCEF, like DBML Studio.
Books render with foliate-js (MIT, pinned git commit). The page runs at a fake
`https://epub-studio.local` origin served entirely by `ReaderRequestHandler`, with a CSP that
blocks book scripts and all network access.

## Phases

0. **Feasibility — done.** `.epub` opens in a reader tab and renders (verified in the sandbox
   IDE and in a browser under the same CSP). Pages/scroll toggle, keyboard turns, IDE theme sync.
1. **Basic reader — done (0.2.0).** TOC sidebar, remember position per book (CFI in IDE state), font / size /
   line spacing / margins settings, progress bar, go-to-percent, link handling (internal links,
   external links open in the system browser after confirmation).
2. **Images — done (0.2.0, hand-rolled zoom maths in `webview/src/viewport.ts` instead of a library).** Hover outline on images; click → full-screen viewer: wheel/pinch zoom to cursor,
   drag pan, fit / 1:1, double-click zoom, ←/→ through the chapter's images, Esc to close;
   right-click copy image / save as. SVG and fixed-layout books. Library: @panzoom/panzoom (MIT).
3. **Extras — done (0.3.0), plus reading themes (Light/Paper/Sepia/Mint/Dusk/Night).** Full-book search, bookmarks and highlights in a `<book>.epub.reader.json` sidecar,
   copy passage with citation.
4. **Release.** README media, GitHub release, Marketplace later (signing + token).

## Risks

- JCEF disabled → the tab shows a message instead of the book.
- DRM-protected books are out of scope.
- Very large, image-heavy books may need memory care (foliate-js already loads per section).

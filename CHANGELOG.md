<!-- Keep a Changelog guide -> https://keepachangelog.com -->

# EPUB Studio Changelog

## [Unreleased]

## [0.3.1] - 2026-12-23

### Fixed

- Arrow keys stopped turning pages (stuck, looping or going backwards) after the progress slider
  had been clicked: the slider kept keyboard focus and moved itself instead. Page keys now always
  turn pages, and the slider only moves the book when it is dragged
- Clicking back into the book after using the slider no longer jumps to the slider's position
- Key presses during a page turn were dropped; they now queue (a held key keeps turning pages)
- Toolbar buttons no longer keep keyboard focus after a click
- If a page is ever left between two page positions, it is snapped back and the IDE log says so

## [0.3.0] - 2026-12-21

First public release. Requires a JetBrains IDE 2026.3 (build 263) or newer.

### Added

- `.epub` files open in a reader editor tab: pages in one or two columns or scrolling,
  keyboard page turns, contents sidebar, progress slider, position remembered per book
- Image viewer: wheel/pinch zoom to the cursor, drag to pan, fit/1:1, step through images,
  copy and save
- Reading settings: font, size, line spacing, width, justification
- Reading themes: Light, Paper, Sepia, Mint, Dusk, Night (all ≥ 7:1 contrast) or follow the IDE
- Full-book search (`/` or ⌘F) with results by chapter, outlined in the page
- Highlights in four colours and bookmarks (`b`), listed in a Notes tab; saved next to the book
  in `<book>.epub.reader.json`
- Copy a selection, or copy it with a citation (“passage” — Book, Chapter)

## [0.2.0] - 2026-12-21 (local builds only)

### Added

- Image viewer: click a picture to open it full screen; wheel/pinch zoom to the cursor, drag to
  pan, double-click fit/2×, Fit and 1:1 buttons, ←/→ between images, copy and save
- Table of contents sidebar that tracks the current chapter; progress slider
- Reading position saved per book across restarts; reading settings (font, size, line spacing,
  width, columns, justification) saved across books
- External links open in the browser after confirmation (http, https and mailto only)

## [0.1.0] - 2026-12-21 (local builds only)

### Added

- `.epub` files open in a reader editor tab (JCEF + foliate-js)
- Paginated and scrolled reading, keyboard page turns, IDE theme sync
- Content-Security-Policy that blocks book scripts and network loads

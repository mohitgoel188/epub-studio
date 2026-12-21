# Marketplace media

Upload on the plugin page › Edit › Media, in this order:

1. `1-overview.png` — reading in the IDE theme, contents sidebar
2. `2-image-viewer.png` — the image viewer zoomed into small print
3. `3-reading-themes.png` — Sepia with the settings panel
4. `4-search.png` — full-book search (Paper theme)
5. `5-highlights-and-notes.png` — highlights, bookmark, selection menu
6. `6-night-theme.png` — Night theme, one column

All 2400×1520 (1200×760 at 2×).

Video: `epub-studio-demo.mp4` (52 s, H.264, no audio). The Marketplace takes a YouTube URL only:
upload it to YouTube (unlisted is fine) and paste the link.

Regenerate: the capture scripts drive `webview/scripts-harness.mjs` with
`docs/demo/lighthouse-handbook.epub` through Playwright (1200×760; screenshots at
deviceScaleFactor 2, clips recorded at 1 and converted with ffmpeg).

# EPUB Studio

Read EPUB books in a JetBrains IDE editor tab, with a proper reading view and (soon) an image
viewer you can zoom and pan.

<!-- Plugin description -->
**EPUB Studio** opens `.epub` files in an editor tab, like any other file in your project.

- **Real reading view**: one or two columns of pages, or continuous scrolling, rendered by foliate-js
- **Image viewer**: click any picture for a full-screen view. Wheel or pinch zooms toward the cursor, drag pans, double-click toggles fit and 2×, ←/→ steps through the chapter's images, and you can copy or save the image
- **Reading themes**: Light, Paper, Sepia, Mint, Dusk and Night, all with comfortable contrast, or follow your IDE colours
- **Search** the whole book, with every match listed by chapter and outlined on the page
- **Highlights** in four colours and **bookmarks**, listed in a Notes panel; copy a passage with or without a citation
- **Table of contents** sidebar that follows where you are, plus a progress slider to jump anywhere
- **Remembers your place** in every book, across restarts
- **Reading settings**: font (the book's own, serif or sans), text size, line spacing, text width, justification
- Keyboard page turns: ←/→, Page Up/Down, Space and Shift+Space
- **Safe by default**: scripts inside books never run, the reader cannot load anything from the network, and links that leave the book open in your browser only after you confirm
<!-- Plugin description end -->

## Status

Phases 0–3 done: reader tab, reading features, image viewer, search, highlights and bookmarks,
reading themes. Next: release. See [docs/PLAN.md](docs/PLAN.md).

Bookmarks and highlights are saved next to the book as `<book>.epub.reader.json`, so they travel
with it. Reading positions and settings are saved in the IDE (`epub-studio.xml`).

## Install from the local channel

Every commit rebuilds the plugin into `dist/` (git hooks; run `scripts/install-git-hooks.sh` once).
In the IDE: **Settings | Plugins | ⚙ | Manage Plugin Repositories**, add
`file:///<path to repo>/dist/updatePlugins.xml`, then install **EPUB Studio** from the Marketplace tab.

## Develop

Needs JDK 25 (`export JAVA_HOME=$(/usr/libexec/java_home -v 25)`) and Node on `PATH`.

```bash
./gradlew check          # Kotlin tests + webview Vitest suite
./gradlew runIde         # sandbox IDE with the plugin
./gradlew buildPlugin    # build/distributions/*.zip
python3 scripts/make_sample_epub.py   # regenerate src/test/testData/sample.epub
```

The reader page lives in `webview/` (Vite + TypeScript). To try it in a browser exactly as the
plugin serves it (same paths, same Content-Security-Policy):

```bash
(cd webview && npm run build) && node webview/scripts-harness.mjs   # http://localhost:5180/app/index.html
```

## How it works

The editor tab holds a JCEF browser pointed at `https://epub-studio.local/app/index.html`. That
origin never touches the network: `ReaderRequestHandler` answers every request for it, serving
the bundled page from the plugin jar and `/book.epub` from the file in the tab. The page gets no
`file://` access, and its CSP allows only its own scripts, so script in a book cannot run.

## Credits

- [foliate-js](https://github.com/johnfactotum/foliate-js) (MIT) renders the books.

# EPUB Studio

Read EPUB books in a JetBrains IDE editor tab, with a proper reading view and (soon) an image
viewer you can zoom and pan.

<!-- Plugin description -->
**EPUB Studio** opens `.epub` files in an editor tab, like any other file in your project.

- Real reading view: two-column pages or continuous scrolling, rendered by foliate-js
- Follows your IDE colour scheme, light or dark
- Keyboard page turns: ←/→, Page Up/Down, Space and Shift+Space
- Safe by default: scripts inside books never run, and the reader cannot load anything from the network

Coming next: table of contents, remembering your place, and a full-screen image viewer with zoom and pan.
<!-- Plugin description end -->

## Status

Phase 0 (feasibility): a `.epub` opens in its own editor tab and renders. See [docs/PLAN.md](docs/PLAN.md).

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

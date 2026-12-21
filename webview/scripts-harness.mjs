// Serves webview/dist exactly as the plugin does (same paths, same CSP), for browser checks:
//   node webview/scripts-harness.mjs [book.epub] [port]  ->  http://localhost:<port>/app/index.html
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const dist = resolve(here, "dist");
const book = resolve(process.argv[2] ?? join(here, "../src/test/testData/sample.epub"));
const port = Number(process.argv[3] ?? 5180);

// Keep in sync with ReaderRoutes.CONTENT_SECURITY_POLICY.
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' blob:; img-src 'self' blob: data:; " +
  "font-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob:; frame-src 'self' blob:; " +
  "worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".epub": "application/epub+zip" };

createServer(async (req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  let file = null;
  if (path === "/book.epub") file = book;
  else if (path.startsWith("/app/")) {
    const candidate = normalize(join(dist, path.slice(5)));
    if (candidate.startsWith(dist + "/")) file = candidate;
  }
  try {
    if (!file) throw new Error("not found");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Content-Security-Policy": CSP });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, () => console.log(`http://localhost:${port}/app/index.html`));

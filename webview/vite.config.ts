/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const pdfStub = fileURLToPath(new URL("./src/pdf-stub.ts", import.meta.url));

/** foliate-js lazy-loads PDF.js from pdf.js; we never open PDFs, so it is swapped for a stub. */
function stubFoliatePdf(): Plugin {
  return {
    name: "stub-foliate-pdf",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "./pdf.js" && importer?.includes("/foliate-js/")) return pdfStub;
      return null;
    },
  };
}

export default defineConfig({
  plugins: [stubFoliatePdf()],
  // Relative asset URLs: the plugin serves the bundle under https://epub-studio.local/app/.
  base: "./",
  // Dev server only: open a local book with ?book=/@fs/<absolute path to .epub>.
  server: { fs: { allow: [".."] } },
  build: {
    target: "esnext",
    // No inline scripts: the page's CSP allows only 'self'.
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts"],
  },
});

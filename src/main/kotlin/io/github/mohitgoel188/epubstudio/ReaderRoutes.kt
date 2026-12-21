package io.github.mohitgoel188.epubstudio

import java.net.URI

/**
 * What the reader page may load. The page runs at [ORIGIN], a made-up https origin that never
 * reaches the network: [ReaderRequestHandler] answers every request for it from here. https makes
 * the page a secure context (Web Crypto, which foliate-js needs for obfuscated fonts).
 *
 * - `/app/<path>` is the bundled webview, read from the plugin jar under `/webview/`.
 * - `/book.epub` is the file this editor tab shows.
 * Anything else, including any path that tries to climb out of `/app/`, is [Route.NotFound].
 */
object ReaderRoutes {
    const val HOST = "epub-studio.local"
    const val ORIGIN = "https://$HOST"
    const val INDEX_URL = "$ORIGIN/app/index.html"
    const val BOOK_PATH = "/book.epub"

    private const val APP_PREFIX = "/app/"
    private const val RESOURCE_ROOT = "/webview/"

    /**
     * Book content cannot run scripts: only the bundled app's own modules may execute. The book
     * itself is shown from blob: URLs, which inherit this policy. Remote resources are refused.
     */
    const val CONTENT_SECURITY_POLICY =
        "default-src 'none'; " +
            "script-src 'self'; " +
            "style-src 'self' 'unsafe-inline' blob:; " +
            "img-src 'self' blob: data:; " +
            "font-src 'self' blob: data:; " +
            "media-src 'self' blob:; " +
            "connect-src 'self' blob:; " +
            "frame-src 'self' blob:; " +
            "worker-src 'self' blob:; " +
            "object-src 'none'; base-uri 'none'; form-action 'none'"

    sealed interface Route {
        data class App(val resourcePath: String, val mimeType: String) : Route
        data object Book : Route
        data object NotFound : Route
    }

    fun resolve(url: String): Route {
        val uri = runCatching { URI(url) }.getOrNull() ?: return Route.NotFound
        if (uri.scheme != "https" || uri.host != HOST) return Route.NotFound
        val path = uri.path ?: return Route.NotFound
        if (path == BOOK_PATH) return Route.Book
        if (!path.startsWith(APP_PREFIX)) return Route.NotFound
        val relative = path.removePrefix(APP_PREFIX)
        if (relative.isEmpty() || relative.split('/').any { it.isEmpty() || it == "." || it == ".." || '\\' in it }) {
            return Route.NotFound
        }
        return Route.App(RESOURCE_ROOT + relative, mimeTypeOf(relative))
    }

    fun mimeTypeOf(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"
        "js", "mjs" -> "text/javascript"
        "css" -> "text/css"
        "json" -> "application/json"
        "svg" -> "image/svg+xml"
        "png" -> "image/png"
        "woff2" -> "font/woff2"
        "wasm" -> "application/wasm"
        "epub" -> "application/epub+zip"
        else -> "application/octet-stream"
    }
}

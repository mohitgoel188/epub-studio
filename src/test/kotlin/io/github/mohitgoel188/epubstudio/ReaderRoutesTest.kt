package io.github.mohitgoel188.epubstudio

import io.github.mohitgoel188.epubstudio.ReaderRoutes.Route
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderRoutesTest {

    @Test
    fun servesBundledAppFilesFromTheWebviewFolder() {
        assertEquals(Route.App("/webview/index.html", "text/html"), ReaderRoutes.resolve(ReaderRoutes.INDEX_URL))
        assertEquals(
            Route.App("/webview/assets/index-abc.js", "text/javascript"),
            ReaderRoutes.resolve("${ReaderRoutes.ORIGIN}/app/assets/index-abc.js"),
        )
    }

    @Test
    fun servesTheBook() {
        assertEquals(Route.Book, ReaderRoutes.resolve("${ReaderRoutes.ORIGIN}/book.epub"))
        assertEquals(Route.Book, ReaderRoutes.resolve("${ReaderRoutes.ORIGIN}/book.epub?x=1"))
    }

    @Test
    fun refusesPathsThatClimbOutOfTheApp() {
        listOf(
            "/app/../META-INF/plugin.xml",
            "/app/assets/../../META-INF/plugin.xml",
            "/app/./index.html",
            "/app//index.html",
            "/app/",
            "/app/a%2F..%2F..%2Fplugin.xml",
        ).forEach { path ->
            assertEquals(path, Route.NotFound, ReaderRoutes.resolve(ReaderRoutes.ORIGIN + path))
        }
    }

    @Test
    fun refusesOtherOriginsAndSchemes() {
        assertEquals(Route.NotFound, ReaderRoutes.resolve("http://${ReaderRoutes.HOST}/app/index.html"))
        assertEquals(Route.NotFound, ReaderRoutes.resolve("https://example.com/app/index.html"))
        assertEquals(Route.NotFound, ReaderRoutes.resolve("file:///etc/passwd"))
        assertEquals(Route.NotFound, ReaderRoutes.resolve("not a url"))
        assertEquals(Route.NotFound, ReaderRoutes.resolve("${ReaderRoutes.ORIGIN}/secret.txt"))
    }

    @Test
    fun policyBlocksBookScriptsAndRemoteLoads() {
        val csp = ReaderRoutes.CONTENT_SECURITY_POLICY
        assertTrue(csp.contains("script-src 'self';"))
        assertTrue(csp.startsWith("default-src 'none';"))
        assertTrue(!csp.contains("unsafe-eval"))
    }
}

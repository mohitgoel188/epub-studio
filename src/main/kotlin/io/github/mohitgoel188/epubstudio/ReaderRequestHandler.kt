package io.github.mohitgoel188.epubstudio

import com.intellij.openapi.Disposable
import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.jcef.utils.JBCefStreamResourceHandler
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.handler.CefRequestHandlerAdapter
import org.cef.handler.CefResourceHandler
import org.cef.handler.CefResourceRequestHandler
import org.cef.handler.CefResourceRequestHandlerAdapter
import org.cef.misc.BoolRef
import org.cef.network.CefRequest
import java.io.ByteArrayInputStream
import java.io.IOException
import java.io.InputStream

/**
 * Serves the reader page and the book from memory: the page never gets a file:// URL, so it can
 * read nothing on disk but this one book. Requests for any other origin get no handler here and
 * are left to the page's Content-Security-Policy, which refuses them.
 */
class ReaderRequestHandler(
    private val book: VirtualFile,
    private val parent: Disposable,
) : CefRequestHandlerAdapter() {

    private val resourceHandler = object : CefResourceRequestHandlerAdapter() {
        override fun getResourceHandler(browser: CefBrowser?, frame: CefFrame?, request: CefRequest): CefResourceHandler? =
            handlerFor(request.url)
    }

    override fun getResourceRequestHandler(
        browser: CefBrowser?,
        frame: CefFrame?,
        request: CefRequest,
        isNavigation: Boolean,
        isDownload: Boolean,
        requestInitiator: String?,
        disableDefaultHandling: BoolRef?,
    ): CefResourceRequestHandler? =
        if (request.url.startsWith(ReaderRoutes.ORIGIN)) resourceHandler else null

    private fun handlerFor(url: String): CefResourceHandler = when (val route = ReaderRoutes.resolve(url)) {
        is ReaderRoutes.Route.App -> {
            val stream = javaClass.getResourceAsStream(route.resourcePath)
            if (stream == null) notFound(url) else respond(stream, route.mimeType)
        }
        ReaderRoutes.Route.Book -> try {
            respond(book.inputStream, ReaderRoutes.mimeTypeOf(book.name))
        } catch (e: IOException) {
            thisLogger().warn("Could not read ${book.path}", e)
            notFound(url)
        }
        ReaderRoutes.Route.NotFound -> notFound(url)
    }

    private fun respond(stream: InputStream, mimeType: String): CefResourceHandler =
        JBCefStreamResourceHandler(
            stream,
            mimeType,
            parent,
            mapOf(
                "Content-Security-Policy" to ReaderRoutes.CONTENT_SECURITY_POLICY,
                "Cache-Control" to "no-store",
            ),
        )

    private fun notFound(url: String): CefResourceHandler {
        thisLogger().info("EPUB Studio refused $url")
        return respond(ByteArrayInputStream(ByteArray(0)), "text/plain")
    }
}

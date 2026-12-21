package io.github.mohitgoel188.epubstudio

import java.net.URI

/** Which links from a book may be opened outside the IDE (after the user confirms). */
object LinkPolicy {
    private val ALLOWED_SCHEMES = setOf("http", "https", "mailto")

    fun isAllowed(href: String): Boolean {
        val uri = runCatching { URI(href.trim()) }.getOrNull() ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false
        if (scheme !in ALLOWED_SCHEMES) return false
        return scheme == "mailto" || !uri.host.isNullOrBlank()
    }
}

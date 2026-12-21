package io.github.mohitgoel188.epubstudio

import java.util.Base64

/** Decodes the data: URLs the page sends for "Copy image" and "Save image". */
object ImageData {
    const val MAX_BYTES = 64 * 1024 * 1024

    private val EXTENSIONS = mapOf(
        "image/png" to "png",
        "image/jpeg" to "jpg",
        "image/gif" to "gif",
        "image/webp" to "webp",
        "image/svg+xml" to "svg",
    )
    private val DATA_URL = Regex("^data:([a-z0-9.+/-]+);base64,", RegexOption.IGNORE_CASE)
    private val UNSAFE_NAME_CHARS = Regex("[\\\\/:*?\"<>|\\p{Cntrl}]")

    class Decoded(val mimeType: String, val extension: String, val bytes: ByteArray)

    /** Null for anything that is not a base64 data: URL of a known image type within [MAX_BYTES]. */
    fun decode(dataUrl: String): Decoded? {
        val match = DATA_URL.find(dataUrl) ?: return null
        val mimeType = match.groupValues[1].lowercase()
        val extension = EXTENSIONS[mimeType] ?: return null
        val payload = dataUrl.substring(match.range.last + 1)
        if (payload.length / 4L * 3 > MAX_BYTES) return null
        val bytes = runCatching { Base64.getDecoder().decode(payload) }.getOrNull() ?: return null
        return Decoded(mimeType, extension, bytes)
    }

    /** A plain file name (no folders, no reserved characters) ending in [extension]. */
    fun safeFileName(suggested: String, extension: String): String {
        val base = suggested.substringAfterLast('/').substringAfterLast('\\')
            .replace(UNSAFE_NAME_CHARS, "_").trim().trimStart('.').take(120)
        val stem = base.substringBeforeLast('.', base).ifBlank { "image" }
        return "$stem.$extension"
    }
}

package io.github.mohitgoel188.epubstudio

import com.google.gson.JsonObject
import com.google.gson.JsonParser

/**
 * Messages the reader page sends to the IDE through `window.__host(...)`. The page shows book
 * content, so everything here is treated as untrusted input: unknown or malformed messages are
 * dropped, and sizes are capped.
 */
sealed interface HostMessage {
    /** The page has loaded its scripts and waits for `start`. */
    data object Ready : HostMessage

    /** The book is open and its first page is shown. */
    data class Opened(val title: String) : HostMessage

    /** The book could not be opened or shown. */
    data class Error(val message: String) : HostMessage

    /** The reading position changed (an EPUB CFI) and how far through the book it is. */
    data class Relocate(val cfi: String, val fraction: Double) : HostMessage

    /** The reader settings changed; [json] is the page's settings object, stored as-is. */
    data class Settings(val json: String) : HostMessage

    /** The reader clicked a link that leads outside the book. */
    data class OpenLink(val href: String) : HostMessage

    /** "Copy image": a PNG data: URL. */
    data class CopyImage(val dataUrl: String) : HostMessage

    /** "Save image": the original image bytes as a data: URL, and a suggested file name. */
    data class SaveImage(val name: String, val dataUrl: String) : HostMessage

    /** "Copy" / "Copy with citation" on selected text. */
    data class CopyText(val text: String) : HostMessage

    /** Bookmarks and highlights changed; [json] is the page's whole annotations object. */
    data class Annotations(val json: String) : HostMessage

    /** Something the page noticed and corrected; logged for diagnosis only. */
    data class Diagnostic(val message: String) : HostMessage

    companion object {
        const val MAX_COPY_TEXT_LENGTH = 200_000
        const val MAX_ANNOTATIONS_LENGTH = 4 * 1024 * 1024
        const val MAX_CFI_LENGTH = 4_000
        const val MAX_SETTINGS_LENGTH = 4_000
        const val MAX_HREF_LENGTH = 4_000

        fun parse(payload: String): HostMessage? {
            val json = runCatching { JsonParser.parseString(payload) }.getOrNull()
            val obj = json?.takeIf { it.isJsonObject }?.asJsonObject ?: return null
            return when (obj.string("type")) {
                "ready" -> Ready
                "opened" -> Opened(obj.string("title").orEmpty().take(500))
                "error" -> Error((obj.string("message") ?: "Unknown error").take(2_000))
                "relocate" -> relocate(obj)
                "settings" -> obj.get("settings")
                    ?.takeIf { it.isJsonObject }
                    ?.toString()
                    ?.takeIf { it.length <= MAX_SETTINGS_LENGTH }
                    ?.let(::Settings)
                "open-link" -> obj.string("href")?.takeIf { it.length <= MAX_HREF_LENGTH }?.let(::OpenLink)
                "copy-image" -> obj.string("dataUrl")?.let(::CopyImage)
                "save-image" -> obj.string("dataUrl")?.let { SaveImage(obj.string("name").orEmpty(), it) }
                "diagnostic" -> obj.string("message")?.take(500)?.let(::Diagnostic)
                "copy-text" -> obj.string("text")?.takeIf { it.isNotEmpty() && it.length <= MAX_COPY_TEXT_LENGTH }?.let(::CopyText)
                "annotations" -> obj.get("annotations")
                    ?.takeIf { it.isJsonObject }
                    ?.toString()
                    ?.takeIf { it.length <= MAX_ANNOTATIONS_LENGTH }
                    ?.let(::Annotations)
                else -> null
            }
        }

        private fun relocate(obj: JsonObject): Relocate? {
            val cfi = obj.string("cfi")?.takeIf { it.startsWith("epubcfi(") && it.length <= MAX_CFI_LENGTH }
                ?: return null
            val fraction = obj.get("fraction")?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isNumber }
                ?.asDouble?.takeIf { it.isFinite() }?.coerceIn(0.0, 1.0) ?: 0.0
            return Relocate(cfi, fraction)
        }

        private fun JsonObject.string(key: String): String? =
            get(key)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString
    }
}

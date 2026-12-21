package io.github.mohitgoel188.epubstudio

import com.google.gson.JsonObject
import com.google.gson.JsonParser

/** Messages the reader page sends to the IDE through `window.__host(...)`. */
sealed interface HostMessage {
    /** The page has loaded its scripts and can take calls. */
    data object Ready : HostMessage

    /** The book is open and its first page is shown. */
    data class Opened(val title: String) : HostMessage

    /** The book could not be opened or shown. */
    data class Error(val message: String) : HostMessage

    companion object {
        fun parse(payload: String): HostMessage? {
            val json = runCatching { JsonParser.parseString(payload) }.getOrNull()
            val obj = json?.takeIf { it.isJsonObject }?.asJsonObject ?: return null
            return when (obj.string("type")) {
                "ready" -> Ready
                "opened" -> Opened(obj.string("title").orEmpty())
                "error" -> Error(obj.string("message") ?: "Unknown error")
                else -> null
            }
        }

        private fun JsonObject.string(key: String): String? =
            get(key)?.takeIf { it.isJsonPrimitive && it.asJsonPrimitive.isString }?.asString
    }
}

package io.github.mohitgoel188.epubstudio

import com.intellij.openapi.components.PersistentStateComponent
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.State
import com.intellij.openapi.components.Storage
import com.intellij.openapi.components.service

/**
 * Remembers, across IDE restarts and projects, where each book was left (by file URL) and the
 * reader settings. Stored in `epub-studio.xml` in the IDE's options folder.
 */
@Service(Service.Level.APP)
@State(name = "EpubStudioReader", storages = [Storage("epub-studio.xml")])
class ReaderStateService : PersistentStateComponent<ReaderStateService.ReaderState> {

    data class ReaderState(
        var settingsJson: String = "",
        var positions: MutableMap<String, String> = mutableMapOf(),
        var lastRead: MutableMap<String, Long> = mutableMapOf(),
    )

    // Written from the JCEF thread, read by the settings saver: swap whole copies, under a lock.
    @Volatile
    private var current = ReaderState()

    override fun getState(): ReaderState = current

    @Synchronized
    override fun loadState(state: ReaderState) {
        current = state
    }

    fun position(bookUrl: String): String? = current.positions[bookUrl]

    @Synchronized
    fun rememberPosition(bookUrl: String, cfi: String, now: Long = System.currentTimeMillis()) {
        val (positions, lastRead) = Positions.remember(current.positions, current.lastRead, bookUrl, cfi, now)
        current = current.copy(positions = positions.toMutableMap(), lastRead = lastRead.toMutableMap())
    }

    fun settingsJson(): String? = current.settingsJson.ifBlank { null }

    @Synchronized
    fun rememberSettings(json: String) {
        current = current.copy(settingsJson = json)
    }

    companion object {
        fun getInstance(): ReaderStateService = service()
    }
}

/** Book positions, capped so the state file cannot grow without bound: the least recently read go first. */
object Positions {
    const val MAX_BOOKS = 300

    fun remember(
        positions: Map<String, String>,
        lastRead: Map<String, Long>,
        bookUrl: String,
        cfi: String,
        now: Long,
        cap: Int = MAX_BOOKS,
    ): Pair<Map<String, String>, Map<String, Long>> {
        val read = lastRead + (bookUrl to now)
        val keep = read.entries.sortedByDescending { it.value }.take(cap).map { it.key }.toSet()
        val nextPositions = (positions + (bookUrl to cfi)).filterKeys { it in keep }
        return nextPositions to read.filterKeys { it in keep }
    }
}

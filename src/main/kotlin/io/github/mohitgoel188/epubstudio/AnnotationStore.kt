package io.github.mohitgoel188.epubstudio

import com.google.gson.JsonObject
import com.google.gson.JsonParser
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import java.io.File
import java.io.IOException
import java.nio.file.AtomicMoveNotSupportedException
import java.nio.file.Files
import java.nio.file.StandardCopyOption

/**
 * Bookmarks and highlights live next to the book as `<book>.epub.reader.json`, so they travel with
 * it (and can be committed with it). The page owns the format; this class only checks that the
 * content is a JSON object of sane size, and writes it atomically.
 */
class AnnotationStore(private val sidecar: File?) {

    fun describe(): String = sidecar?.name ?: "the notes file (the book is not on the local disk)"

    /** The stored annotations, or null when there are none or the file is not usable. */
    fun read(): JsonObject? {
        val file = sidecar?.takeIf { it.isFile && it.length() in 1..MAX_BYTES } ?: return null
        return runCatching { JsonParser.parseString(file.readText()) }.getOrNull()?.takeIf { it.isJsonObject }?.asJsonObject
    }

    fun write(json: String): Result<Unit> = runCatching {
        val target = sidecar ?: throw IOException("the book is not on the local disk")
        require(json.length <= MAX_BYTES) { "annotations are too large" }
        val temp = File(target.parentFile, ".${target.name}.tmp")
        temp.writeText(json)
        try {
            Files.move(temp.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE)
        } catch (_: AtomicMoveNotSupportedException) {
            Files.move(temp.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING)
        }
        LocalFileSystem.getInstance().refreshIoFiles(listOf(target), true, false, null)
    }

    companion object {
        const val SUFFIX = ".reader.json"
        const val MAX_BYTES = 4L * 1024 * 1024

        fun forBook(book: VirtualFile): AnnotationStore =
            AnnotationStore(if (book.isInLocalFileSystem) File(book.path + SUFFIX) else null)
    }
}

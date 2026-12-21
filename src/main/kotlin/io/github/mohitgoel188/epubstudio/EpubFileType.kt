package io.github.mohitgoel188.epubstudio

import com.intellij.icons.AllIcons
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.vfs.VirtualFile
import javax.swing.Icon

/** `.epub` files: binary, read-only, opened by [EpubEditorProvider] instead of a text editor. */
object EpubFileType : FileType {
    override fun getName(): String = "EPUB"
    override fun getDescription(): String = "EPUB e-book"
    override fun getDefaultExtension(): String = "epub"
    override fun getIcon(): Icon = AllIcons.FileTypes.Text
    override fun isBinary(): Boolean = true
    override fun isReadOnly(): Boolean = true
    override fun getCharset(file: VirtualFile, content: ByteArray): String? = null
}

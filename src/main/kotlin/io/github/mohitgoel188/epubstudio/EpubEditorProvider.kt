package io.github.mohitgoel188.epubstudio

import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorPolicy
import com.intellij.openapi.fileEditor.FileEditorProvider
import com.intellij.openapi.project.DumbAware
import com.intellij.openapi.project.Project
import com.intellij.openapi.vfs.VirtualFile

/** Opens `.epub` files in a reader tab, replacing the default (binary) editor. */
class EpubEditorProvider : FileEditorProvider, DumbAware {

    override fun accept(project: Project, file: VirtualFile): Boolean = isEpub(file)

    override fun createEditor(project: Project, file: VirtualFile): FileEditor = EpubReaderEditor(project, file)

    override fun getEditorTypeId(): String = EDITOR_TYPE_ID

    override fun getPolicy(): FileEditorPolicy = FileEditorPolicy.HIDE_DEFAULT_EDITOR

    companion object {
        const val EDITOR_TYPE_ID = "epub-studio-reader"

        fun isEpub(file: VirtualFile): Boolean =
            !file.isDirectory && file.extension.equals(EpubFileType.defaultExtension, ignoreCase = true)
    }
}

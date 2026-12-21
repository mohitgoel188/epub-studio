package io.github.mohitgoel188.epubstudio

import com.intellij.openapi.fileTypes.FileTypeManager
import com.intellij.testFramework.LightVirtualFile
import com.intellij.testFramework.fixtures.BasePlatformTestCase

class EpubEditorProviderTest : BasePlatformTestCase() {

    fun testEpubExtensionMapsToTheEpubFileType() {
        assertEquals(EpubFileType, FileTypeManager.getInstance().getFileTypeByFileName("book.epub"))
        assertEquals(EpubFileType, FileTypeManager.getInstance().getFileTypeByFileName("BOOK.EPUB"))
    }

    fun testAcceptsEpubFilesOnly() {
        val provider = EpubEditorProvider()
        assertTrue(provider.accept(project, LightVirtualFile("book.epub")))
        assertTrue(provider.accept(project, LightVirtualFile("Book.EPUB")))
        assertFalse(provider.accept(project, LightVirtualFile("book.pdf")))
        assertFalse(provider.accept(project, LightVirtualFile("epub")))
    }
}

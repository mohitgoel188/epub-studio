package io.github.mohitgoel188.epubstudio

import com.intellij.testFramework.fixtures.BasePlatformTestCase
import java.io.File
import java.nio.file.Files

class AnnotationStoreTest : BasePlatformTestCase() {

    private fun tempDir(): File = Files.createTempDirectory("epub-studio").toFile().apply { deleteOnExit() }

    fun testWritesAndReadsTheSidecar() {
        val dir = tempDir()
        val store = AnnotationStore(File(dir, "book.epub.reader.json"))
        assertNull(store.read())
        assertTrue(store.write("""{"version":1,"bookmarks":[],"highlights":[{"cfi":"epubcfi(/6/2)"}]}""").isSuccess)
        assertEquals("epubcfi(/6/2)", store.read()!!.getAsJsonArray("highlights")[0].asJsonObject["cfi"].asString)
        assertFalse("no temp file left behind", File(dir, ".book.epub.reader.json.tmp").exists())
    }

    fun testIgnoresFilesThatAreNotAJsonObject() {
        val dir = tempDir()
        val file = File(dir, "book.epub.reader.json")
        file.writeText("[1,2,3]")
        assertNull(AnnotationStore(file).read())
        file.writeText("not json")
        assertNull(AnnotationStore(file).read())
    }

    fun testFailsCleanlyWhenThereIsNowhereToWrite() {
        val store = AnnotationStore(null)
        assertTrue(store.write("{}").isFailure)
        assertNull(store.read())
    }

    fun testBooksOutsideTheLocalDiskGetNoSidecar() {
        val store = AnnotationStore.forBook(com.intellij.testFramework.LightVirtualFile("book.epub"))
        assertNull(store.read())
        assertTrue(store.write("{}").isFailure)
        assertTrue(store.describe().contains("not on the local disk"))
    }
}

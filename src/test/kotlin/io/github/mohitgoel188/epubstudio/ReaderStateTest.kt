package io.github.mohitgoel188.epubstudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReaderStateTest {

    @Test
    fun remembersPositionsPerBook() {
        val service = ReaderStateService()
        service.rememberPosition("file:///a.epub", "epubcfi(/6/2)", now = 1)
        service.rememberPosition("file:///b.epub", "epubcfi(/6/4)", now = 2)
        service.rememberPosition("file:///a.epub", "epubcfi(/6/8)", now = 3)
        assertEquals("epubcfi(/6/8)", service.position("file:///a.epub"))
        assertEquals("epubcfi(/6/4)", service.position("file:///b.epub"))
        assertNull(service.position("file:///c.epub"))
    }

    @Test
    fun dropsTheLeastRecentlyReadBooksPastTheCap() {
        var positions: Map<String, String> = emptyMap()
        var lastRead: Map<String, Long> = emptyMap()
        for (i in 1..5) {
            val (p, r) = Positions.remember(positions, lastRead, "book$i", "epubcfi($i)", now = i.toLong(), cap = 3)
            positions = p
            lastRead = r
        }
        assertEquals(setOf("book3", "book4", "book5"), positions.keys)
        assertEquals(positions.keys, lastRead.keys)
    }

    @Test
    fun rememberingDoesNotMutateTheInputs() {
        val positions = mapOf("a" to "epubcfi(1)")
        val lastRead = mapOf("a" to 1L)
        Positions.remember(positions, lastRead, "b", "epubcfi(2)", now = 2)
        assertEquals(mapOf("a" to "epubcfi(1)"), positions)
    }

    @Test
    fun settingsRoundTrip() {
        val service = ReaderStateService()
        assertNull(service.settingsJson())
        service.rememberSettings("""{"fontScale":120}""")
        assertEquals("""{"fontScale":120}""", service.settingsJson())
        val restored = ReaderStateService().apply { loadState(service.state) }
        assertEquals("""{"fontScale":120}""", restored.settingsJson())
    }
}

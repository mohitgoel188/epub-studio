package io.github.mohitgoel188.epubstudio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.awt.Color

class HostMessageTest {

    @Test
    fun parsesKnownMessages() {
        assertEquals(HostMessage.Ready, HostMessage.parse("""{"type":"ready"}"""))
        assertEquals(HostMessage.Error("bad zip"), HostMessage.parse("""{"type":"error","message":"bad zip"}"""))
        assertEquals(HostMessage.Opened("Alice"), HostMessage.parse("""{"type":"opened","title":"Alice"}"""))
        assertEquals(HostMessage.Error("Unknown error"), HostMessage.parse("""{"type":"error"}"""))
    }

    @Test
    fun ignoresAnythingElse() {
        assertNull(HostMessage.parse("""{"type":"launch-missiles"}"""))
        assertNull(HostMessage.parse("""[1,2]"""))
        assertNull(HostMessage.parse("not json"))
        assertNull(HostMessage.parse("""{"type":42}"""))
    }

    @Test
    fun themeJsonDescribesTheScheme() {
        val dark = ReaderTheme.themeJson(Color(0x1e, 0x1f, 0x22), Color(0xbc, 0xbe, 0xc4))
        assertEquals("""{"dark":true,"background":"#1e1f22","foreground":"#bcbec4"}""", dark.toString())
        val light = ReaderTheme.themeJson(Color.WHITE, Color.BLACK)
        assertEquals(false, light.get("dark").asBoolean)
    }
}

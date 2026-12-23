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
        assertEquals(HostMessage.OpenLink("https://a.test"), HostMessage.parse("""{"type":"open-link","href":"https://a.test"}"""))
        assertEquals(HostMessage.CopyImage("data:x"), HostMessage.parse("""{"type":"copy-image","dataUrl":"data:x"}"""))
        assertEquals(
            HostMessage.SaveImage("grid.png", "data:x"),
            HostMessage.parse("""{"type":"save-image","name":"grid.png","dataUrl":"data:x"}"""),
        )
    }

    @Test
    fun relocateNeedsACfiAndClampsTheFraction() {
        assertEquals(
            HostMessage.Relocate("epubcfi(/6/4!/4)", 1.0),
            HostMessage.parse("""{"type":"relocate","cfi":"epubcfi(/6/4!/4)","fraction":3}"""),
        )
        assertEquals(
            HostMessage.Relocate("epubcfi(/6/4!/4)", 0.0),
            HostMessage.parse("""{"type":"relocate","cfi":"epubcfi(/6/4!/4)","fraction":"x"}"""),
        )
        assertNull(HostMessage.parse("""{"type":"relocate","cfi":"javascript:alert(1)","fraction":0.5}"""))
        val huge = "epubcfi(" + "x".repeat(HostMessage.MAX_CFI_LENGTH) + ")"
        assertNull(HostMessage.parse("""{"type":"relocate","cfi":"$huge"}"""))
    }

    @Test
    fun settingsMustBeASmallObject() {
        assertEquals(
            HostMessage.Settings("""{"fontScale":120}"""),
            HostMessage.parse("""{"type":"settings","settings":{"fontScale":120}}"""),
        )
        assertNull(HostMessage.parse("""{"type":"settings","settings":"x"}"""))
        val big = "a".repeat(HostMessage.MAX_SETTINGS_LENGTH)
        assertNull(HostMessage.parse("""{"type":"settings","settings":{"k":"$big"}}"""))
    }

    @Test
    fun copyTextAndAnnotations() {
        assertEquals(HostMessage.CopyText("“a” — B"), HostMessage.parse("""{"type":"copy-text","text":"“a” — B"}"""))
        assertNull(HostMessage.parse("""{"type":"copy-text","text":""}"""))
        assertEquals(
            HostMessage.Annotations("""{"version":1,"bookmarks":[]}"""),
            HostMessage.parse("""{"type":"annotations","annotations":{"version":1,"bookmarks":[]}}"""),
        )
        assertNull(HostMessage.parse("""{"type":"annotations","annotations":[]}"""))
        assertEquals(HostMessage.Diagnostic("page misaligned"), HostMessage.parse("""{"type":"diagnostic","message":"page misaligned"}"""))
    }

    @Test
    fun ignoresAnythingElse() {
        assertNull(HostMessage.parse("""{"type":"launch-missiles"}"""))
        assertNull(HostMessage.parse("""[1,2]"""))
        assertNull(HostMessage.parse("not json"))
        assertNull(HostMessage.parse("""{"type":42}"""))
        assertNull(HostMessage.parse("""{"type":"open-link"}"""))
    }

    @Test
    fun themeJsonDescribesTheScheme() {
        val dark = ReaderTheme.themeJson(Color(0x1e, 0x1f, 0x22), Color(0xbc, 0xbe, 0xc4))
        assertEquals("""{"dark":true,"background":"#1e1f22","foreground":"#bcbec4"}""", dark.toString())
        val light = ReaderTheme.themeJson(Color.WHITE, Color.BLACK)
        assertEquals(false, light.get("dark").asBoolean)
    }
}

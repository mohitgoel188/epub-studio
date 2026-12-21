package io.github.mohitgoel188.epubstudio

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64

class ImageDataAndLinksTest {

    private fun dataUrl(mime: String, bytes: ByteArray) = "data:$mime;base64," + Base64.getEncoder().encodeToString(bytes)

    @Test
    fun decodesKnownImageTypes() {
        val decoded = ImageData.decode(dataUrl("image/png", byteArrayOf(1, 2, 3)))
        assertNotNull(decoded)
        assertEquals("png", decoded!!.extension)
        assertArrayEquals(byteArrayOf(1, 2, 3), decoded.bytes)
        assertEquals("svg", ImageData.decode(dataUrl("image/svg+xml", byteArrayOf(1)))!!.extension)
        assertEquals("jpg", ImageData.decode(dataUrl("IMAGE/JPEG", byteArrayOf(1)))!!.extension)
    }

    @Test
    fun refusesEverythingElse() {
        assertNull(ImageData.decode(dataUrl("text/html", byteArrayOf(1))))
        assertNull(ImageData.decode("data:image/png,notbase64"))
        assertNull(ImageData.decode("data:image/png;base64,***"))
        assertNull(ImageData.decode("https://example.com/x.png"))
    }

    @Test
    fun fileNamesStayPlain() {
        assertEquals("grid.png", ImageData.safeFileName("grid.png", "png"))
        assertEquals("passwd.jpg", ImageData.safeFileName("../../etc/passwd", "jpg"))
        assertEquals("a_b.png", ImageData.safeFileName("a:b.gif", "png"))
        assertEquals("image.png", ImageData.safeFileName("", "png"))
        assertEquals("hidden.png", ImageData.safeFileName(".hidden", "png"))
    }

    @Test
    fun onlyWebAndMailLinksMayOpen() {
        assertTrue(LinkPolicy.isAllowed("https://example.com/page"))
        assertTrue(LinkPolicy.isAllowed("http://example.com"))
        assertTrue(LinkPolicy.isAllowed("mailto:someone@example.com"))
        assertFalse(LinkPolicy.isAllowed("file:///etc/passwd"))
        assertFalse(LinkPolicy.isAllowed("javascript:alert(1)"))
        assertFalse(LinkPolicy.isAllowed("https://"))
        assertFalse(LinkPolicy.isAllowed("ch2.xhtml"))
        assertFalse(LinkPolicy.isAllowed("not a url"))
    }
}

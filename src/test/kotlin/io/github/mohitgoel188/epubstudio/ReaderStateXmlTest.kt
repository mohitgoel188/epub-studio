package io.github.mohitgoel188.epubstudio

import com.intellij.testFramework.fixtures.BasePlatformTestCase
import com.intellij.util.xmlb.XmlSerializer

/** The state must survive the IDE's XML settings round trip, not just live in memory. */
class ReaderStateXmlTest : BasePlatformTestCase() {

    fun testStateSurvivesXmlSerialisation() {
        val service = ReaderStateService()
        service.rememberPosition("file:///books/a.epub", "epubcfi(/6/2!/4/2,/2,/12/1:233)", now = 42)
        service.rememberSettings("""{"fontScale":120,"font":"sans"}""")

        val element = XmlSerializer.serialize(service.state)
        val restored = XmlSerializer.deserialize(element, ReaderStateService.ReaderState::class.java)

        assertEquals("epubcfi(/6/2!/4/2,/2,/12/1:233)", restored.positions["file:///books/a.epub"])
        assertEquals(42L, restored.lastRead["file:///books/a.epub"])
        assertEquals("""{"fontScale":120,"font":"sans"}""", restored.settingsJson)
    }

    fun testServiceIsRegisteredAsAnApplicationService() {
        assertNotNull(ReaderStateService.getInstance())
    }
}

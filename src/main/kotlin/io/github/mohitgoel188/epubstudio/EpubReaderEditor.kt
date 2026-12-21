package io.github.mohitgoel188.epubstudio

import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.application.ApplicationManager
import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.editor.colors.EditorColorsListener
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.fileEditor.FileEditor
import com.intellij.openapi.fileEditor.FileEditorState
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.util.UserDataHolderBase
import com.intellij.openapi.vfs.VirtualFile
import com.intellij.ui.components.JBLabel
import com.intellij.ui.jcef.JBCefApp
import com.intellij.ui.jcef.JBCefBrowser
import com.intellij.ui.jcef.JBCefBrowserBase
import com.intellij.ui.jcef.JBCefJSQuery
import org.cef.browser.CefBrowser
import org.cef.browser.CefFrame
import org.cef.handler.CefLoadHandlerAdapter
import java.beans.PropertyChangeListener
import javax.swing.JComponent
import javax.swing.SwingConstants

/**
 * The reader tab: a JCEF browser showing the bundled webview at [ReaderRoutes.INDEX_URL], which
 * fetches this tab's book from [ReaderRoutes.BOOK_PATH]. Both are served by [ReaderRequestHandler].
 */
class EpubReaderEditor(
    private val project: Project,
    private val file: VirtualFile,
) : UserDataHolderBase(), FileEditor {

    private val browser: JBCefBrowser? = if (JBCefApp.isSupported()) JBCefBrowser() else null
    private val fallback = JBLabel(
        "EPUB Studio needs the IDE's built-in browser (JCEF), which is not available in this IDE.",
        SwingConstants.CENTER,
    )

    init {
        browser?.let(::install)
    }

    private fun install(b: JBCefBrowser) {
        Disposer.register(this, b)
        b.jbCefClient.addRequestHandler(ReaderRequestHandler(file, this), b.cefBrowser)

        val hostQuery = JBCefJSQuery.create(b as JBCefBrowserBase)
        hostQuery.addHandler { payload ->
            HostMessage.parse(payload)?.let(::handle)
            null
        }

        // Install the bridge after each load; the ready flag/event pair wins the race either way.
        b.jbCefClient.addLoadHandler(
            object : CefLoadHandlerAdapter() {
                override fun onLoadEnd(cefBrowser: CefBrowser, frame: CefFrame, httpStatusCode: Int) {
                    if (!frame.isMain) return
                    cefBrowser.executeJavaScript(
                        "window.__host = (m) => { ${hostQuery.inject("JSON.stringify(m)")} };" +
                            "(function(){var f=function(){ window.__host({type:'ready'}) };" +
                            "if(window.__epubReady){f();}else{" +
                            "window.addEventListener('epub-webview-ready',f,{once:true});}})();",
                        cefBrowser.url,
                        0,
                    )
                }
            },
            b.cefBrowser,
        )

        project.messageBus.connect(this).subscribe(EditorColorsManager.TOPIC, EditorColorsListener { pushTheme() })
        b.loadURL(ReaderRoutes.INDEX_URL)
    }

    private fun handle(message: HostMessage) {
        when (message) {
            HostMessage.Ready -> pushTheme()
            is HostMessage.Opened -> thisLogger().info("EPUB Studio opened ${file.path} (\"${message.title}\")")
            is HostMessage.Error -> reportError(message.message)
        }
    }

    private fun pushTheme() = call("setTheme", ReaderTheme.current().toString())

    /** Calls `window.epubStudio.<function>(<jsonArgument>)` in the page, on the EDT. */
    private fun call(function: String, jsonArgument: String) {
        val b = browser ?: return
        ApplicationManager.getApplication().invokeLater {
            if (project.isDisposed) return@invokeLater
            b.cefBrowser.executeJavaScript("window.epubStudio?.$function($jsonArgument);", b.cefBrowser.url, 0)
        }
    }

    private fun reportError(message: String) {
        thisLogger().warn("EPUB Studio could not show ${file.path}: $message")
        ApplicationManager.getApplication().invokeLater {
            if (project.isDisposed) return@invokeLater
            NotificationGroupManager.getInstance().getNotificationGroup(NOTIFICATION_GROUP)
                .createNotification("Could not open ${file.name}", message, NotificationType.ERROR)
                .notify(project)
        }
    }

    override fun getComponent(): JComponent = browser?.component ?: fallback
    override fun getPreferredFocusedComponent(): JComponent? = browser?.component
    override fun getName(): String = "Reader"
    override fun setState(state: FileEditorState) {}
    override fun isModified(): Boolean = false
    override fun isValid(): Boolean = file.isValid
    override fun addPropertyChangeListener(listener: PropertyChangeListener) {}
    override fun removePropertyChangeListener(listener: PropertyChangeListener) {}
    override fun getFile(): VirtualFile = file
    override fun dispose() {}

    private companion object {
        const val NOTIFICATION_GROUP = "EPUB Studio"
    }
}

package io.github.mohitgoel188.epubstudio

import com.google.gson.JsonObject
import com.google.gson.JsonParser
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
 *
 * Bridge: the page posts [HostMessage]s to `window.__host`; the IDE calls `window.epubStudio.*`.
 * On `ready` the IDE sends `start` with the theme, the stored settings and the saved position.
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
    private val actions = ReaderActions(project, file)
    private val store get() = ReaderStateService.getInstance()
    private val annotations = AnnotationStore.forBook(file)

    @Volatile
    private var annotationWriteFailed = false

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
        b.loadURL(ReaderRoutes.INDEX_URL + "?host")
    }

    /** Runs on a JCEF thread: state updates are cheap; anything with UI goes to the EDT. */
    private fun handle(message: HostMessage) {
        when (message) {
            HostMessage.Ready -> {
                val options = startOptions()
                thisLogger().info("EPUB Studio starting ${file.name} (saved position: ${options.has("lastLocation")})")
                call("start", options.toString())
            }
            is HostMessage.Opened -> thisLogger().info("EPUB Studio opened ${file.path} (\"${message.title}\")")
            is HostMessage.Relocate -> store.rememberPosition(file.url, message.cfi)
            is HostMessage.Settings -> store.rememberSettings(message.json)
            is HostMessage.Error -> onEdt { actions.reportError(message.message) }
            is HostMessage.OpenLink -> onEdt { actions.openLink(message.href) }
            is HostMessage.CopyImage -> onEdt { actions.copyImage(message.dataUrl) }
            is HostMessage.SaveImage -> onEdt { actions.saveImage(message.name, message.dataUrl) }
            is HostMessage.CopyText -> onEdt { actions.copyText(message.text) }
            is HostMessage.Diagnostic -> thisLogger().info("EPUB Studio reader (${file.name}): ${message.message}")
            is HostMessage.Annotations -> saveAnnotations(message.json)
        }
    }

    private fun startOptions(): JsonObject = JsonObject().apply {
        add("theme", ReaderTheme.current())
        store.settingsJson()
            ?.let { runCatching { JsonParser.parseString(it) }.getOrNull() }
            ?.takeIf { it.isJsonObject }
            ?.let { add("settings", it) }
        store.position(file.url)?.let { addProperty("lastLocation", it) }
        annotations.read()?.let { add("annotations", it) }
    }

    /** Writes off the EDT; a failure is reported once per tab, not on every highlight. */
    private fun saveAnnotations(json: String) {
        ApplicationManager.getApplication().executeOnPooledThread {
            val result = annotations.write(json)
            if (result.isFailure && !annotationWriteFailed) {
                annotationWriteFailed = true
                onEdt { actions.reportAnnotationsNotSaved(annotations.describe(), result.exceptionOrNull()?.message) }
            }
        }
    }

    private fun pushTheme() = call("setTheme", ReaderTheme.current().toString())

    /** Calls `window.epubStudio.<function>(<jsonArgument>)` in the page, on the EDT. */
    private fun call(function: String, jsonArgument: String) {
        val b = browser ?: return
        onEdt { b.cefBrowser.executeJavaScript("window.epubStudio?.$function($jsonArgument);", b.cefBrowser.url, 0) }
    }

    private fun onEdt(action: () -> Unit) {
        ApplicationManager.getApplication().invokeLater {
            if (!project.isDisposed) action()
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
}

package io.github.mohitgoel188.epubstudio

import com.intellij.ide.BrowserUtil
import com.intellij.notification.NotificationGroupManager
import com.intellij.notification.NotificationType
import com.intellij.openapi.diagnostic.thisLogger
import com.intellij.openapi.fileChooser.FileChooserFactory
import com.intellij.openapi.fileChooser.FileSaverDescriptor
import com.intellij.openapi.ide.CopyPasteManager
import com.intellij.openapi.project.Project
import com.intellij.openapi.ui.Messages
import com.intellij.openapi.vfs.LocalFileSystem
import com.intellij.openapi.vfs.VirtualFile
import java.awt.datatransfer.StringSelection
import java.io.ByteArrayInputStream
import java.io.IOException
import javax.imageio.ImageIO

/** What the reader page asks the IDE to do on the user's behalf. Every method runs on the EDT. */
class ReaderActions(private val project: Project, private val book: VirtualFile) {

    fun copyImage(dataUrl: String) {
        val decoded = ImageData.decode(dataUrl)
        val image = decoded?.let { runCatching { ImageIO.read(ByteArrayInputStream(it.bytes)) }.getOrNull() }
        if (image == null) {
            notify("Could not copy the image", "The image data was not a readable picture.", NotificationType.WARNING)
            return
        }
        CopyPasteManager.getInstance().setContents(ImageTransferable(image))
    }

    fun copyText(text: String) {
        CopyPasteManager.getInstance().setContents(StringSelection(text))
    }

    fun saveImage(suggestedName: String, dataUrl: String) {
        val decoded = ImageData.decode(dataUrl)
        if (decoded == null) {
            notify("Could not save the image", "The image is not a supported type or is too large.", NotificationType.WARNING)
            return
        }
        val name = ImageData.safeFileName(suggestedName, decoded.extension)
        val descriptor = FileSaverDescriptor("Save Image", "Save the image from ${book.name}", decoded.extension)
        val target = FileChooserFactory.getInstance().createSaveFileDialog(descriptor, project)
            .save(book.parent, name) ?: return
        try {
            target.file.writeBytes(decoded.bytes)
            LocalFileSystem.getInstance().refreshAndFindFileByIoFile(target.file)
        } catch (e: IOException) {
            thisLogger().warn("Saving an image to ${target.file} failed", e)
            Messages.showErrorDialog(project, "Could not save the image: ${e.message}", "Save Image")
        }
    }

    fun openLink(href: String) {
        if (!LinkPolicy.isAllowed(href)) {
            notify("Link not opened", "EPUB Studio only opens web and mail links: $href", NotificationType.INFORMATION)
            return
        }
        val answer = Messages.showYesNoDialog(
            project,
            "This link leads outside the book:\n\n$href\n\nOpen it in your browser?",
            "Open Link",
            "Open",
            "Cancel",
            Messages.getQuestionIcon(),
        )
        if (answer == Messages.YES) BrowserUtil.browse(href)
    }

    fun reportAnnotationsNotSaved(where: String, reason: String?) {
        notify(
            "Bookmarks and highlights not saved",
            "Could not write $where${reason?.let { ": $it" }.orEmpty()}",
            NotificationType.WARNING,
        )
    }

    fun reportError(message: String) {
        thisLogger().warn("EPUB Studio could not show ${book.path}: $message")
        notify("Could not open ${book.name}", message, NotificationType.ERROR)
    }

    private fun notify(title: String, content: String, type: NotificationType) {
        NotificationGroupManager.getInstance().getNotificationGroup(NOTIFICATION_GROUP)
            .createNotification(title, content, type)
            .notify(project)
    }

    companion object {
        const val NOTIFICATION_GROUP = "EPUB Studio"
    }
}

package io.github.mohitgoel188.epubstudio

import com.google.gson.JsonObject
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.ui.ColorUtil
import java.awt.Color

/** The editor colour scheme, as the reader page's `setTheme` call takes it. */
object ReaderTheme {
    fun current(): JsonObject {
        val scheme = EditorColorsManager.getInstance().globalScheme
        return themeJson(scheme.defaultBackground, scheme.defaultForeground)
    }

    fun themeJson(background: Color, foreground: Color): JsonObject = JsonObject().apply {
        addProperty("dark", ColorUtil.isDark(background))
        addProperty("background", "#" + ColorUtil.toHex(background))
        addProperty("foreground", "#" + ColorUtil.toHex(foreground))
    }
}

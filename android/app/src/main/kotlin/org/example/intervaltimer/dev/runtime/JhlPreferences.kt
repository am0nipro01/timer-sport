package org.example.intervaltimer.dev.runtime

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

internal enum class JhlLanguage(val tag: String) {
    FRENCH("fr"), ENGLISH("en"), SPANISH("es");

    companion object {
        fun fromTag(tag: String?) = entries.firstOrNull { it.tag == tag }
    }
}

internal fun shouldRequestNotificationPermission(api: Int, granted: Boolean, alreadyAsked: Boolean): Boolean =
    api >= 33 && !granted && !alreadyAsked

internal class JhlPreferences(context: Context) {
    private val values = context.getSharedPreferences("jhl_preferences", Context.MODE_PRIVATE)

    var language: JhlLanguage
        get() = JhlLanguage.fromTag(values.getString("language", null)) ?: JhlLanguage.FRENCH
        set(value) {
            if (language != value) values.edit().putString("language", value.tag).apply()
        }

    var notificationAsked: Boolean
        get() = values.getBoolean("notification_asked", false)
        set(value) { values.edit().putBoolean("notification_asked", value).apply() }
}

internal fun Context.jhlStrings(): Context {
    val language = JhlPreferences(this).language
    val config = Configuration(resources.configuration).apply { setLocale(Locale.forLanguageTag(language.tag)) }
    return createConfigurationContext(config)
}

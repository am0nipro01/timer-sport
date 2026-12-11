package org.example.intervaltimer.dev.runtime

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class JhlPreferencesTest {
    @Test fun resolvesOnlySupportedJhlLanguages() {
        assertEquals(JhlLanguage.FRENCH, JhlLanguage.fromTag("fr"))
        assertEquals(JhlLanguage.ENGLISH, JhlLanguage.fromTag("en"))
        assertEquals(JhlLanguage.SPANISH, JhlLanguage.fromTag("es"))
        assertNull(JhlLanguage.fromTag("en-GB"))
        assertNull(JhlLanguage.fromTag(null))
    }

    @Test fun notificationPromptAppliesOnceStartingOnAndroid13() {
        assertFalse(shouldRequestNotificationPermission(32, granted = false, alreadyAsked = false))
        assertTrue(shouldRequestNotificationPermission(33, granted = false, alreadyAsked = false))
        assertFalse(shouldRequestNotificationPermission(36, granted = true, alreadyAsked = false))
        assertFalse(shouldRequestNotificationPermission(36, granted = false, alreadyAsked = true))
    }
}

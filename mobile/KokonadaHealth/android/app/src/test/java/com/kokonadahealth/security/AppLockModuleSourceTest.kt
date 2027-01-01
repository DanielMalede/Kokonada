package com.kokonadahealth.security

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * RA-B4: the module itself cannot run on the JVM, so what keeps the lock from jamming is pinned in its source: a question is
 * kept in [OneQuestion] (tested separately), the UI thread checks the activity's saved state before it opens a prompt, and it
 * checks that the library's fragment really exists afterwards (biometric 1.1.0 returns silently otherwise). The Gradle
 * unit-test working directory is the app module.
 */
class AppLockModuleSourceTest {
  private val src = File("src/main/java/com/kokonadahealth/security/AppLockModule.kt").readText()

  @Test fun theQuestionLivesInOneQuestion_notInAField() {
    assertTrue(src.contains("OneQuestion()"))
    assertTrue("a bare pending promise is how the lock jammed", !Regex("""var\s+pending\s*:\s*Promise""").containsMatchIn(src))
  }

  @Test fun aSavedStateIsAnsweredHere_beforeThePromptIsOpened() {
    val saved = src.indexOf("supportFragmentManager.isStateSaved")
    assertTrue(saved > 0)
    assertTrue(src.indexOf("prompt.authenticate(info)") > saved)
  }

  @Test fun thePromptFragmentIsLookedForAfterAuthenticate_andItsTagIsTheLibrarys() {
    assertTrue(src.indexOf("findFragmentByTag(PROMPT_FRAGMENT)") > src.indexOf("prompt.authenticate(info)"))
    assertTrue(src.contains("\"androidx.biometric.BiometricFragment\""))
  }
}

package com.kokonadahealth.security

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** MB-749: Android destroyed the activity under an open prompt; no answer comes, so the question ends with it. */
class AppLockHostGoneTest {
  @Test fun aPromptWhoseActivityIsGone_isAnsweredError_andTheNextTryOpens() {
    val answers = mutableListOf<String>()
    val q = OneQuestion()
    val first = q.begin { answers += "first:$it" }
    assertTrue(q.opened(first))
    q.settle("error") // onHostDestroy
    val second = q.begin { answers += "second:$it" }
    assertTrue(second > first)
    q.settle(first, "ok") // the old prompt answers after all: not this question's
    assertEquals(listOf("first:error"), answers)
    assertTrue(q.opened(second))
  }

  @Test fun theModuleSettlesTheQuestion_whenTheHostIsDestroyed() {
    val src = File("src/main/java/com/kokonadahealth/security/AppLockModule.kt").readText()
    assertTrue(Regex("""override fun onHostDestroy\(\)\s*\{\s*question\.settle\("error"\)\s*\}""").containsMatchIn(src))
  }
}

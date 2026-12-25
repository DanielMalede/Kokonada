package com.kokonadahealth.security

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * RA-B4: the Kokonada lock must never jam shut. A question whose prompt never opened (biometric 1.1.0 returns without a
 * callback when the activity has saved its state) frees the next call; a prompt that is really on screen is protected.
 */
class OneQuestionTest {
  private val answers = mutableListOf<String>()
  private fun ask(q: OneQuestion, tag: String = "") = q.begin { answers += tag + it }

  @Test fun aQuestionAnsweredByThePrompt_isAnsweredOnce_andFreesTheNext() {
    val q = OneQuestion()
    val t = ask(q)
    assertTrue(q.opened(t))
    q.settle("ok")
    q.settle("cancel")
    assertEquals(listOf("ok"), answers)
    assertTrue(ask(q) > t)
  }

  @Test fun aPromptThatNeverOpened_freesTheNextCall_andItsOwnQuestionIsAnsweredError() {
    val q = OneQuestion()
    val first = ask(q, "first:")
    // no opened(): the UI thread found the activity's state saved, or the library returned without a callback
    val second = ask(q, "second:")
    assertTrue(second > first)
    assertEquals(listOf("first:error"), answers)
    assertFalse(q.isCurrent(first))
    assertTrue(q.isCurrent(second))
  }

  @Test fun aPromptOnScreen_refusesASecondQuestion_andKeepsTheFirst() {
    val q = OneQuestion()
    val t = ask(q, "first:")
    assertTrue(q.opened(t))
    assertEquals(0L, ask(q, "second:"))
    assertEquals(emptyList<String>(), answers)
    q.settle("ok")
    assertEquals(listOf("first:ok"), answers)
  }

  @Test fun theDeferredWorkOfAnOldQuestion_cannotOpenOrAnswerTheNewOne() {
    val q = OneQuestion()
    val old = ask(q, "old:")
    val fresh = ask(q, "new:")
    assertFalse(q.opened(old))
    q.settle(old, "error")
    assertEquals(listOf("old:error"), answers) // only the replacement answer, nothing for the new question
    assertTrue(q.isCurrent(fresh))
    assertTrue(q.opened(fresh))
  }

  @Test fun settlingTheCurrentTurn_answersIt() {
    val q = OneQuestion()
    val t = ask(q)
    q.settle(t, "error")
    assertEquals(listOf("error"), answers)
    assertFalse(q.isCurrent(t))
    assertTrue(ask(q) > t)
  }

  @Test fun settlingWithNothingOpen_isHarmless() {
    OneQuestion().settle("error")
    assertEquals(emptyList<String>(), answers)
  }

  @Test fun aPromptThatAnsweredBeforeItWasMarkedOpen_isNotMarkedOpenAfterwards() {
    val q = OneQuestion()
    val t = ask(q)
    q.settle("error") // a callback that fires inside authenticate()
    assertFalse(q.opened(t))
    assertTrue(ask(q) > t)
  }
}

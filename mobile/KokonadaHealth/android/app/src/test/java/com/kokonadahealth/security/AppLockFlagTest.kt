package com.kokonadahealth.security

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** SP-1: "the Kokonada lock is on" as one plain boolean outside the encrypted store, readable in the first frame. */
class AppLockFlagTest {
  private class Store(var value: Any? = null) {
    val flag = AppLockFlag(
      load = { value as Boolean? },
      save = { value = it },
    )
  }

  @Test fun neverWrittenIsNull() {
    assertNull(Store().flag.atStart())
  }

  @Test fun whatWasWrittenComesBackAsTheSameBoolean() {
    val s = Store()
    s.flag.set(true)
    assertEquals(true, AppLockFlag({ s.value as Boolean? }, { s.value = it }).atStart())
    s.flag.set(false)
    assertEquals(false, AppLockFlag({ s.value as Boolean? }, { s.value = it }).atStart())
  }

  @Test fun itHoldsNothingButTheBoolean() {
    val s = Store()
    s.flag.set(true)
    assertEquals(true, s.value)
  }

  @Test fun aStoredValueOfAnotherTypeReadsAsNeverWritten() {
    assertNull(Store("yes").flag.atStart())
  }

  @Test fun aStoreThatCannotBeReadReadsAsNeverWritten() {
    assertNull(AppLockFlag({ throw IllegalStateException("x") }, { }).atStart())
  }
}

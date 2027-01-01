package com.kokonadahealth.strap

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/** RA-B11: the module cannot run on the JVM; its lifecycle and its honest answer are pinned in the source. */
class StrapModuleSourceTest {
  private val src = File("src/main/java/com/kokonadahealth/strap/StrapModule.kt").readText()

  @Test fun theActivityListenerIsRemovedAndAnOpenPickerAnswered_whenTheModuleGoes() {
    val inv = src.indexOf("override fun invalidate()")
    assertTrue(inv > 0)
    val body = src.substring(inv, src.indexOf("super.invalidate()", inv))
    assertTrue(body.contains("removeActivityEventListener(results)"))
    assertTrue(body.contains("settle(null)"))
  }

  @Test fun disassociateAnswersWhetherTheStrapIsReallyGone() {
    val at = src.indexOf("fun disassociate(")
    val body = src.substring(at, src.indexOf("private fun settle", at))
    assertTrue(body.contains("promise.resolve(list(ctx).none"))
    assertTrue("a failure must not read as success", !body.contains("promise.resolve(null)"))
  }
}

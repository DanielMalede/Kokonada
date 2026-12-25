package com.kokonadahealth.background

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The parts of the set's service no JVM test can run (a Service, a receiver, React's context), pinned in the source
 * as NativeSourcesTest does. The Gradle unit-test working directory is the app module.
 */
class SetServiceSourcesTest {
  private fun code(name: String) = File("src/main/java/com/kokonadahealth/background/$name.kt").readText()
    .replace(Regex("""/\*[\s\S]*?\*/"""), "").replace(Regex("""//[^\n]*"""), "")

  /** The function's text from its header to the next member at the same indent. */
  private fun body(src: String, header: String): String {
    val at = src.indexOf(header)
    assertTrue("no '$header'", at >= 0)
    val end = src.indexOf("\n  }\n", at)
    return src.substring(at, if (end < 0) src.length else end)
  }

  private val service = code("SetService")

  // MB-721 (RA-B3): the Bluetooth process is neither root nor the system uid, so an unexported receiver is refused
  // its broadcasts (ActivityManager.checkComponentPermission). Both actions are protected broadcasts.
  @Test fun theStrapReceiver_isExported_andTheScreenReceiverIsNot() {
    assertTrue(service.contains("registerReceiver(this, strap, acl, ContextCompat.RECEIVER_EXPORTED)"))
    assertTrue(service.contains("registerReceiver(this, screen, filter, ContextCompat.RECEIVER_NOT_EXPORTED)"))
    assertEquals(1, Regex("""ContextCompat\.RECEIVER_EXPORTED""").findAll(service).count())
  }

  @Test fun theExportedFilter_holdsOnlyTheTwoProtectedActions_andTheReceiverChecksTheActionFirst() {
    val filter = service.lines().single { it.contains("val acl = ") }
    assertEquals(
      listOf("BluetoothDevice.ACTION_ACL_DISCONNECTED", "BluetoothDevice.ACTION_ACL_CONNECTED"),
      Regex("""\w+\.ACTION_\w+""").findAll(filter).map { it.value }.toList(),
    )
    val receiver = service.substring(service.indexOf("private val strap = object"))
    val check = receiver.indexOf("if (action != BluetoothDevice.ACTION_ACL_CONNECTED && action != BluetoothDevice.ACTION_ACL_DISCONNECTED) return")
    assertTrue(check >= 0)
    assertTrue(check < receiver.indexOf("deviceOf(i)"))
  }

  // MB-720 (RA-B2).
  @Test fun theJsTask_isHeldAfterTheStartIsAccepted_andEveryEndReleasesIt() {
    val start = body(service, "override fun onStartCommand")
    assertTrue(start.indexOf("jsTask.hold(") > start.indexOf("Settle.LATE"))
    assertTrue(body(service, "private fun enterForeground").contains("jsTask.release()"))
    assertTrue(body(service, "override fun onDestroy").contains("jsTask.release()"))
    val finish = body(service, "private fun finish")
    assertTrue(finish.contains("jsTask.release()"))
    // stopSetService resets SetState before the STOP arrives: the release must not wait for `wasRunning`.
    assertTrue(finish.indexOf("jsTask.release()") < finish.indexOf("if (wasRunning)"))
  }

  @Test fun theJsTask_hasNoTimeLimit_andIsAllowedInTheForeground() {
    val task = code("SetJsTask")
    assertTrue(task.contains("HeadlessJsTaskConfig(KEY, Arguments.createMap(), NO_TIME_LIMIT, true)"))
    assertTrue(task.contains("NO_TIME_LIMIT = 0L"))
    assertFalse(task.contains("WakeLock"))
  }

  @Test fun theJsTasksKey_isTheOneJsRegisters() {
    val key = Regex("""const val KEY = "(\w+)"""").find(code("SetJsTask"))!!.groupValues[1]
    assertTrue(File("../../src/native/background.ts").readText().contains("SET_TASK = '$key'"))
  }

  @Test fun jsGone_stopsTheService() {
    assertTrue(body(code("BackgroundModule"), "override fun invalidate").contains("SetService.ACTION_STOP"))
  }

  // MB-723 (RA-B12).
  @Test fun noNotificationIsPosted_forAServiceThatStopped() {
    assertTrue(body(service, "private fun refresh").contains("if (!SetState.running) return"))
    assertTrue(body(service, "private fun report(").contains("OfferOutcome.afterShown("))
  }
}

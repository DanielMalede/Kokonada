package com.kokonadahealth.background

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * No heart-rate value, track name or state word reaches a log from these packages, nor a key, a signature, a token, a
 * picture or an export: they do not log at all. A source that starts to has to say why here (and in review), not in a log line nobody reads.
 * The Gradle unit-test working directory is the app module.
 */
class NativeSourcesTest {
  private val roots = listOf("background", "outbox", "installation", "share", "net", "power", "signals", "mail", "glass").map { "src/main/java/com/kokonadahealth/$it" }
  private val banned = listOf("android.util.Log", "Log.d(", "Log.i(", "Log.w(", "Log.e(", "Log.v(", "println(", "Timber.", "printStackTrace")

  private fun sources(): List<File> =
    roots.flatMap { File(it).walkTopDown().filter { f -> f.isFile && f.extension == "kt" }.toList() }

  @Test fun theSourcesAreFound() {
    assertTrue("no Kotlin source found from ${File(".").absolutePath}", sources().size >= 10)
  }

  // SP-28: a folder that is renamed or emptied would leave its new sources unscanned; each listed one has to hold a source.
  @Test fun everyListedFolderHoldsASource() {
    for (r in roots) assertTrue("$r holds no Kotlin source", File(r).walkTopDown().any { it.isFile && it.extension == "kt" })
  }

  @Test fun nothingInThemLogs() {
    for (f in sources()) {
      val text = f.readText()
      for (b in banned) assertTrue("${f.name} contains '$b'", !text.contains(b))
    }
  }

  @Test fun noNotificationEverNamesATrackOrAValue() {
    // A notification builder takes its words from NotifTexts or the poster's fixed catalog strings, never from
    // a track, an artist or a number: these fields do not exist on the notification path.
    val forbidden = listOf("trackName", "artist", "bpm", "heartRate", "stateWord")
    for (f in sources()) {
      val text = f.readText()
      for (b in forbidden) assertTrue("${f.name} mentions '$b'", !text.contains(b, ignoreCase = true))
    }
  }
}

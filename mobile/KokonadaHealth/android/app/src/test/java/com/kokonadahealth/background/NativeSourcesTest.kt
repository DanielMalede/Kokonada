package com.kokonadahealth.background

import java.io.File
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * No heart-rate value, track name or state word reaches a log from the background or outbox packages: they do not
 * log at all. A source that starts to has to say why here (and in review), not in a log line nobody reads.
 * The Gradle unit-test working directory is the app module.
 */
class NativeSourcesTest {
  private val roots = listOf("src/main/java/com/kokonadahealth/background", "src/main/java/com/kokonadahealth/outbox",
    "src/main/java/com/kokonadahealth/net", "src/main/java/com/kokonadahealth/power")
  private val banned = listOf("android.util.Log", "Log.d(", "Log.i(", "Log.w(", "Log.e(", "Log.v(", "println(", "Timber.", "printStackTrace")

  private fun sources(): List<File> =
    roots.flatMap { File(it).walkTopDown().filter { f -> f.isFile && f.extension == "kt" }.toList() }

  @Test fun theSourcesAreFound() {
    assertTrue("no Kotlin source found from ${File(".").absolutePath}", sources().size >= 10)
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

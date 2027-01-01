package com.kokonadahealth.signals

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * What leaves the module is a yes or no, and in a debug build alone a count of players for the 3 s after a link to Spotify ended
 * (MB-857): never whose players they are.
 */
class SignalsModuleSourceTest {
  private val src = File("src/main/java/com/kokonadahealth/signals/SignalsModule.kt").readText()
    .replace(Regex("""/\*[\s\S]*?\*/"""), "").replace(Regex("""//.*"""), "")

  @Test fun theCountOfPlayers_isToldOnlyByADebugBuild_forThreeSeconds() {
    val lines = src.lines().filter { it.contains("phonePlayers") }
    assertEquals(1, lines.size)
    assertTrue(lines[0].trim().startsWith("if (BuildConfig.DEBUG) for (ms in 0..3_000 step 100) "))
  }

  @Test fun nothingButTheseIsEverSent() {
    val puts = Regex("""\bput[A-Z]\w*\([^)]*\)""").findAll(src).map { it.value }.sorted().toList()
    assertEquals(listOf("putBoolean(\"on\", on)", "putInt(\"ms\", ms)", "putInt(\"players\", n)"), puts)
    assertEquals(1, Regex("""\.emit\(""").findAll(src).count())
    assertEquals(emptyList<String>(), listOf("clientUid", "clientPid", "getClient", "packageName", "contentType", ".toString()").filter { src.contains(it) })
  }
}

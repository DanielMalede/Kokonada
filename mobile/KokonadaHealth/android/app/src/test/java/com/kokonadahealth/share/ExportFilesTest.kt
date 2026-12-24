package com.kokonadahealth.share

import java.io.File
import org.json.JSONException
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** The export's file on this phone: kept privately, completed with the words that live only here, shared from its own folder. */
class ExportFilesTest {
  @get:Rule val tmp = TemporaryFolder()

  private val hour = 60L * 60L * 1000L
  private var now = 0L
  private lateinit var cache: File
  private lateinit var files: ExportFiles
  private val server = """{"exportedAt":"2026-12-24","user":{"displayName":"דנה"},"collections":{"moments":[]}}"""
  private val words = """[{"momentId":"m1","at":"2026-12-20T10:00:00.000Z","words":"יום \"ארוך\" }"}]"""

  @Before fun setUp() {
    cache = tmp.newFolder("cache")
    files = ExportFiles(cache) { now }
    now = System.currentTimeMillis() + 5_000
  }

  private fun everything() = cache.walkTopDown().filter { it.isFile }.map { it.relativeTo(cache).invariantSeparatorsPath }.toList()

  private fun text(bytes: ByteArray?) = bytes!!.toString(Charsets.UTF_8)

  @Test fun keepsTheServersAnswerAsItCame_andSaysItsRealSize() {
    val kept = files.keep(server)
    assertEquals(server.toByteArray(Charsets.UTF_8).size.toLong(), kept.size)
    assertEquals(server, text(files.whole(kept.handle, "[]")))
  }

  @Test fun theWaitingCopyIsNotInAFolderTheProviderServes() {
    files.keep(server)
    assertEquals(1, everything().size)
    assertTrue(everything().single().startsWith("export-kept/"))
  }

  @Test fun theWordsOfThisPhoneAreAddedOnThisPhone_andTheServersPartIsUnchanged() {
    val kept = files.keep(server)
    val whole = JSONObject(text(files.whole(kept.handle, words)))
    val row = whole.getJSONObject(ExportFiles.ON_PHONE).getJSONArray("journal").getJSONObject(0)
    assertEquals("m1", row.getString("momentId"))
    assertEquals("יום \"ארוך\" }", row.getString("words"))
    whole.remove(ExportFiles.ON_PHONE)
    assertTrue(whole.similar(JSONObject(server)))
    // The waiting copy itself never holds them.
    assertFalse(File(cache, everything().single()).readText().contains("ארוך"))
  }

  @Test fun anEmptyAnswerWithWordsIsStillJson() {
    val kept = files.keep("{ }")
    assertEquals(1, JSONObject(text(files.whole(kept.handle, words))).length())
  }

  @Test fun whatIsNotAnObjectIsRefused_andLeavesNothing() {
    for (bad in listOf("", "null", "[1]", "{")) assertThrows(IllegalArgumentException::class.java) { files.keep(bad) }
    assertEquals(emptyList<String>(), everything())
  }

  @Test fun wordsThatCannotBeRead_areNeverDroppedInSilence() {
    val kept = files.keep(server)
    assertThrows(JSONException::class.java) { files.whole(kept.handle, "not json") }
  }

  @Test fun aHandleNamesTheOneKeptFile_andNothingElse() {
    val kept = files.keep(server)
    File(cache, "data.json").writeText("{}")
    for (bad in listOf("", "..", "../data.json", kept.handle + "/..", "0".repeat(16))) assertNull(bad, files.whole(bad, "[]"))
  }

  @Test fun aNewExportRemovesTheOneBefore_keptAndShared() {
    val first = files.keep(server)
    val shared = files.shareable(files.whole(first.handle, words)!!)
    val second = files.keep(server)
    assertNotEquals(first.handle, second.handle)
    assertNull(files.whole(first.handle, "[]"))
    assertFalse(shared.exists())
    assertEquals(1, everything().size)
  }

  @Test fun theSharedCopyHasItsOwnFolder_aRandomPlaceAndAPlainName() {
    val kept = files.keep(server)
    val a = files.shareable(files.whole(kept.handle, "[]")!!)
    val b = files.shareable(files.whole(kept.handle, "[]")!!)
    assertEquals("Kokonada-export.json", a.name)
    assertTrue(a.canonicalPath.startsWith(File(cache, "export").canonicalPath + File.separator))
    assertNotEquals(a.path, b.path)
    assertFalse(a.exists())
  }

  @Test fun anHourEndsBoth_andSoDoesASignOut() {
    val kept = files.keep(server)
    files.shareable(files.whole(kept.handle, "[]")!!)
    now += hour - 60_000
    files.wipeStale()
    assertEquals(2, everything().size)
    now += 2 * 60_000
    files.wipeStale()
    assertEquals(emptyList<String>(), everything())
    files.shareable(files.whole(files.keep(server).handle, "[]")!!)
    files.wipe()
    assertEquals(emptyList<String>(), everything())
  }

  @Test fun theSharedPictureAndTheExportDoNotRemoveEachOther() {
    val picture = ShareFiles(cache, nowMs = { now }).write(byteArrayOf(1))
    files.keep(server)
    files.wipe()
    assertTrue(picture.exists())
  }
}

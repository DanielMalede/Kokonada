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

/** The export's two files on this phone: kept unreadable, completed with the words that live only here, each shared from its own folder. */
class ExportFilesTest {
  @get:Rule val tmp = TemporaryFolder()

  private val hour = 60L * 60L * 1000L
  private var now = 0L
  private lateinit var noBackup: File
  private lateinit var cache: File
  private lateinit var files: ExportFiles
  private val server = """{"exportedAt":"2026-12-24","user":{"displayName":"דנה"},"collections":{"moments":[]}}"""
  private val page = "<!doctype html>\n<html><body><p>דנה</p><ul>${ExportFiles.ON_PHONE_MARK}</ul></body></html>\n"
  private val words = """[{"momentId":"m1","at":"2026-12-20T10:00:00.000Z","words":"יום \"ארוך\" }"}]"""
  private val rows = "<li>יום &quot;ארוך&quot; }</li>"

  @Before fun setUp() {
    noBackup = tmp.newFolder("no_backup")
    cache = tmp.newFolder("cache")
    files = ExportFiles(noBackup, cache) { now }
    now = System.currentTimeMillis() + 5_000
  }

  private fun of(root: File) = root.walkTopDown().filter { it.isFile }.toList()
  private fun everything() = of(noBackup) + of(cache)
  private fun size(s: String) = s.toByteArray(Charsets.UTF_8).size.toLong()
  private fun texts(handle: String, journal: String = "[]", html: String = "") =
    files.whole(handle, journal, html)!!.associate { it.name to it.bytes.toString(Charsets.UTF_8) }
  private fun keepAndShare(): List<File> = files.shareable(files.whole(files.keep(server, page).handle, "[]", "")!!)

  @Test fun bothFilesAreKept_andTheSizeIsTheirRealSum() {
    val kept = files.keep(server, page)
    assertEquals(size(server) + size(page), kept.size)
    assertEquals(mapOf("Kokonada-export.json" to server, "Kokonada-export.html" to page.replace(ExportFiles.ON_PHONE_MARK, "")), texts(kept.handle))
    assertEquals(listOf("application/json", "text/html"), files.whole(kept.handle, "[]", "")!!.map { it.mime })
  }

  @Test fun theWaitingCopyIsOutOfEveryBackup_andOutOfWhatTheProviderServes() {
    files.keep(server, page)
    assertEquals(2, of(noBackup).size)
    assertEquals(emptyList<File>(), of(cache))
  }

  @Test fun theWaitingCopyCannotBeReadWithoutTheHandle() {
    val kept = files.keep(server, page)
    for (f in of(noBackup)) {
      val raw = f.readText(Charsets.UTF_8)
      assertFalse(raw.contains("exportedAt") || raw.contains("html") || raw.contains("דנה"))
      assertFalse("the key lies beside the file", f.path.contains(kept.handle) || raw.contains(kept.handle.takeLast(64)))
    }
    val last = if (kept.handle.last() == '0') '1' else '0'
    assertNull(files.whole(kept.handle.dropLast(1) + last, "[]", ""))
  }

  @Test fun aFileThatWasChangedIsRefused() {
    val kept = files.keep(server, page)
    val f = of(noBackup).first()
    val time = f.lastModified()
    f.writeBytes(f.readBytes().also { it[it.size / 2] = (it[it.size / 2] + 1).toByte() })
    f.setLastModified(time)
    assertNull(files.whole(kept.handle, "[]", ""))
  }

  @Test fun theWordsOfThisPhoneAreInBothFiles_andTheServersPartIsUnchanged() {
    val kept = files.keep(server, page)
    val both = texts(kept.handle, words, rows)
    val json = JSONObject(both["Kokonada-export.json"]!!)
    val row = json.getJSONObject(ExportFiles.ON_PHONE).getJSONArray("journal").getJSONObject(0)
    assertEquals("m1", row.getString("momentId"))
    assertEquals("יום \"ארוך\" }", row.getString("words"))
    assertTrue(both["Kokonada-export.json"]!!.startsWith(server.dropLast(1) + ","))
    assertEquals(page.replace(ExportFiles.ON_PHONE_MARK, rows), both["Kokonada-export.html"])
    // The waiting copy itself never holds them.
    assertFalse(texts(kept.handle).values.any { it.contains("ארוך") })
  }

  @Test fun anEmptyAnswerWithWordsIsStillJson() {
    val kept = files.keep("{ }", page)
    assertEquals(1, JSONObject(texts(kept.handle, words, rows)["Kokonada-export.json"]!!).length())
  }

  @Test fun whatIsNotAnObject_orAPageWithoutTheOnePlaceForTheWords_isRefusedAndLeavesNothing() {
    for (bad in listOf("", "null", "[1]", "{")) assertThrows(IllegalArgumentException::class.java) { files.keep(bad, page) }
    for (bad in listOf("", "<html></html>", page + page)) assertThrows(IllegalArgumentException::class.java) { files.keep(server, bad) }
    assertEquals(emptyList<File>(), everything())
  }

  @Test fun wordsThatCannotBeRead_areNeverDroppedInSilence() {
    val kept = files.keep(server, page)
    assertThrows(JSONException::class.java) { files.whole(kept.handle, "not json", rows) }
    // Words in one file and not in the other is the same silence.
    assertThrows(IllegalArgumentException::class.java) { files.whole(kept.handle, words, "") }
    assertThrows(IllegalArgumentException::class.java) { files.whole(kept.handle, "[]", rows) }
  }

  @Test fun aHandleNamesTheOneKeptExport_andNothingElse() {
    val kept = files.keep(server, page)
    val place = kept.handle.take(16)
    for (bad in listOf("", "..", "../data", place, "$place/..", kept.handle + "0", "0".repeat(80))) assertNull(bad, files.whole(bad, "[]", ""))
  }

  @Test fun aNewExportRemovesTheOneBefore_keptAndShared() {
    val first = files.keep(server, page)
    val shared = files.shareable(files.whole(first.handle, words, rows)!!)
    val second = files.keep(server, page)
    assertNotEquals(first.handle, second.handle)
    assertNull(files.whole(first.handle, "[]", ""))
    assertTrue(shared.none { it.exists() })
    assertEquals(2, everything().size)
  }

  @Test fun eachSharedFileHasARandomFolderOfItsOwn_andAPlainName() {
    val a = keepAndShare()
    assertEquals(listOf("Kokonada-export.json", "Kokonada-export.html"), a.map { it.name })
    assertTrue(a.all { it.canonicalPath.startsWith(File(cache, "export").canonicalPath + File.separator) })
    assertEquals(2, a.map { it.parentFile }.toSet().size)
    val b = keepAndShare()
    assertEquals(4, (a + b).map { it.path }.toSet().size)
    assertTrue(a.none { it.exists() })
  }

  @Test fun theWaitingCopyLives24Hours_acrossARestart_theSharedOneAnHour() {
    val kept = files.keep(server, page)
    files.shareable(files.whole(kept.handle, "[]", "")!!)
    now += hour + 60_000
    files.wipeStale()
    assertEquals(emptyList<File>(), of(cache))
    now += 23 * hour - 2 * 60_000
    files = ExportFiles(noBackup, cache) { now }
    files.wipeStale()
    assertEquals(2, files.whole(kept.handle, "[]", "")!!.size)
    now += 2 * 60_000
    assertNull("an old copy is refused even before the wipe ran", files.whole(kept.handle, "[]", ""))
    files.wipeStale()
    assertEquals(emptyList<File>(), everything())
  }

  /** RA-B7: the screen says 24 hours. */
  @Test fun after23HoursTheWaitingCopyCanBeSaved_after25ItIsGone() {
    val kept = files.keep(server, page)
    now += 23 * hour
    files.wipeStale()
    assertEquals(server, texts(kept.handle)["Kokonada-export.json"])
    now += 2 * hour
    files.wipeStale()
    assertEquals(emptyList<File>(), everything())
    assertNull(files.whole(kept.handle, "[]", ""))
  }

  @Test fun aSignOutRemovesBothAtOnce() {
    keepAndShare()
    files.wipe()
    assertEquals(emptyList<File>(), everything())
  }

  @Test fun theSharedPictureAndTheExportDoNotRemoveEachOther() {
    val picture = ShareFiles(cache, nowMs = { now }).write(byteArrayOf(1))
    files.keep(server, page)
    files.wipe()
    assertTrue(picture.exists())
  }
}

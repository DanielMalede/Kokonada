package com.kokonadahealth.share

import java.io.File
import java.io.IOException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** RA-B10: both files in the folder the person picked, or none, also when the process is killed on the way. */
class ExportSavingTest {
  @get:Rule val tmp = TemporaryFolder()

  /** A folder that keeps what is written, numbers a name that is taken, and can refuse. */
  private class Folder(var files: LinkedHashMap<String, Pair<String, ByteArray>> = LinkedHashMap()) : SaveFolder {
    var next = 1
    var room = Long.MAX_VALUE
    var failAt = 0
    var deletes = true
    var reachable = true
    var held = false
    var writes = 0
    var onStep: () -> Unit = {}

    override fun hold() { held = true }
    override fun release() { held = false }
    override fun list(): List<SaveFolder.Doc> {
      if (!reachable) throw IOException("away")
      return files.map { SaveFolder.Doc(it.key, it.value.first) }
    }
    override fun create(name: String, mime: String): String {
      val taken = files.values.map { it.first }
      val free = if (name in taken) name.replace(".", " (1).") else name
      val id = "doc-${next++}"
      files[id] = free to ByteArray(0)
      onStep()
      return id
    }
    override fun write(id: String, bytes: ByteArray, needed: Long) {
      if (room < needed) throw SaveFolder.NoRoom()
      files[id] = files[id]!!.first to bytes.copyOf(bytes.size / 2)
      onStep()
      if (++writes == failAt) throw IOException("the disk is gone")
      files[id] = files[id]!!.first to bytes
      onStep()
    }
    override fun delete(id: String): Boolean = deletes && files.remove(id) != null
    override fun empty(id: String) { files[id] = files[id]!!.first to ByteArray(0) }
    fun names() = files.values.map { it.first }
  }

  private val parts = listOf(
    ExportFiles.Part("Kokonada-export.json", "application/json", "{\"a\":1}".toByteArray()),
    ExportFiles.Part("Kokonada-export.html", "text/html", "<html></html>".toByteArray()),
  )
  private val both = listOf("Kokonada-export.json", "Kokonada-export.html")
  private lateinit var noBackup: File
  private lateinit var folder: Folder
  private var now = System.currentTimeMillis() + 5_000

  @Before fun setUp() {
    noBackup = tmp.newFolder("no_backup")
    folder = Folder()
  }

  private fun saving(over: SaveFolder = folder, dir: File = noBackup) = ExportSaving(dir, { now }) { over }
  private fun notes(dir: File = noBackup) = dir.walkTopDown().filter { it.isFile }.toList()

  @Test fun bothFilesAreSaved_andNothingIsKeptAfter() {
    assertEquals("ok", saving().save("tree", parts))
    assertEquals(both, folder.names())
    assertEquals("{\"a\":1}", folder.files.values.first().second.toString(Charsets.UTF_8))
    assertEquals(emptyList<File>(), notes())
    assertTrue(!folder.held)
    saving().recover()
    assertEquals(both, folder.names())
  }

  @Test fun aFailedWrite_ofTheFirstOrTheSecond_leavesNeither() {
    for (at in 1..2) {
      folder = Folder().apply { failAt = at }
      assertEquals("failed", saving().save("tree", parts))
      assertEquals(emptyList<String>(), folder.names())
      assertEquals(emptyList<File>(), notes())
    }
  }

  @Test fun withoutRoomForBoth_nothingIsWritten() {
    folder.room = parts.sumOf { it.bytes.size.toLong() } - 1
    assertEquals("no_space", saving().save("tree", parts))
    assertEquals(0, folder.writes)
    assertEquals(emptyList<String>(), folder.names())
  }

  @Test fun aFolderThatRefusesToDelete_isSaid_andTheFileIsEmptied() {
    folder.deletes = false
    folder.failAt = 2
    assertEquals("left_behind", saving().save("tree", parts))
    assertEquals(both, folder.names())
    assertTrue(folder.files.values.all { it.second.isEmpty() })
    folder = Folder().apply { deletes = false; room = 0 }
    assertEquals("left_behind", saving().save("tree", parts))
  }

  /** The process ends at each step there is; the next start finds the folder and the note as they were. */
  @Test fun aProcessKilledAtAnyStep_leavesNothingBehindAfterTheNextStart() {
    folder.files["mine"] = "Kokonada-export.json" to byteArrayOf(7)
    folder.files["other"] = "holiday.jpg" to byteArrayOf(8)
    val moments = ArrayList<Pair<LinkedHashMap<String, Pair<String, ByteArray>>, File>>()
    folder.onStep = {
      val dir = tmp.newFolder()
      noBackup.copyRecursively(dir, overwrite = true)
      moments += LinkedHashMap(folder.files) to dir
    }
    assertEquals("ok", saving().save("tree", parts))
    assertEquals(6, moments.size)
    for ((files, dir) in moments) {
      val after = Folder(files).apply { held = true }
      assertTrue(after.names().size > 2)
      saving(after, dir).recover()
      assertEquals(listOf("mine", "other"), after.files.keys.toList())
      assertEquals(emptyList<File>(), notes(dir))
      assertTrue(!after.held)
    }
  }

  @Test fun aFolderThatIsAwayAtTheNextStart_isTriedAgainForADay() {
    val dir = tmp.newFolder()
    var at = LinkedHashMap<String, Pair<String, ByteArray>>()
    folder.onStep = { noBackup.copyRecursively(dir, overwrite = true); at = LinkedHashMap(folder.files); folder.onStep = {} }
    saving().save("tree", parts)
    val away = Folder(at).apply { reachable = false; held = true }
    saving(away, dir).recover()
    assertEquals(1, notes(dir).size)
    away.reachable = true
    saving(away, dir).recover()
    assertEquals(emptyList<String>(), away.names())

    noBackup.resolve("export-saving").mkdirs()
    noBackup.resolve("export-saving/n").writeText("""{"tree":"t","before":[]}""")
    val gone = Folder().apply { reachable = false; held = true }
    now += 25L * 60L * 60L * 1000L
    saving(gone).recover()
    assertEquals(emptyList<File>(), notes())
    assertTrue(!gone.held)
  }

  @Test fun aFolderThatDoesNotAnswer_getsNoFile() {
    folder.reachable = false
    assertEquals("failed", saving().save("tree", parts))
    assertEquals(emptyList<String>(), folder.names())
    assertEquals(emptyList<File>(), notes())
  }
}

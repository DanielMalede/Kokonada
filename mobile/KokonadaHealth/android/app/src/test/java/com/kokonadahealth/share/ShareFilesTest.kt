package com.kokonadahealth.share

import java.io.File
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/** The one file a share leaves for the receiving app, in cache/share and nowhere else. */
class ShareFilesTest {
  @get:Rule val tmp = TemporaryFolder()

  private val hour = 60L * 60L * 1000L
  private var now = 0L
  private lateinit var cache: File
  private lateinit var files: ShareFiles

  @Before fun setUp() {
    cache = tmp.newFolder("cache")
    files = ShareFiles(cache, nowMs = { now })
    now = System.currentTimeMillis() + 5_000 // after every file this test writes, whatever the disk rounds a time to
  }

  private fun everything() = File(cache, "share").walkTopDown().filter { it.isFile }.toList()

  @Test fun theFileIsAlwaysCalledKokonada_andSaysNothingElse() {
    val f = files.write(byteArrayOf(1, 2, 3))
    assertEquals("Kokonada.png", f.name)
    assertArrayEquals(byteArrayOf(1, 2, 3), f.readBytes())
    assertTrue(f.canonicalPath.startsWith(File(cache, "share").canonicalPath + File.separator))
  }

  @Test fun aNewShareRemovesThePreviousFile() {
    val first = files.write(byteArrayOf(1))
    val second = files.write(byteArrayOf(2))
    assertFalse(first.exists())
    assertEquals(listOf(second), everything())
  }

  @Test fun aNewShareHasANewPlace_soTheAppThatGotTheFirstNeverReadsTheSecond() {
    assertNotEquals(files.write(byteArrayOf(1)).path, files.write(byteArrayOf(2)).path)
  }

  @Test fun aFileOlderThanAnHourIsRemoved_aFreshOneStays() {
    val f = files.write(byteArrayOf(1))
    files.wipeStale()
    assertTrue(f.exists())
    now += hour - 60_000
    files.wipeStale()
    assertTrue(f.exists())
    now += 2 * 60_000
    files.wipeStale()
    assertEquals(emptyList<File>(), everything())
  }

  @Test fun aFileFromTheFutureIsRemoved_becauseItsAgeCannotBeTold() {
    val f = files.write(byteArrayOf(1))
    now -= 2 * hour // the phone's clock was moved back
    files.wipeStale()
    assertFalse(f.exists())
  }

  @Test fun wipeRemovesTheFileWhateverItsAge_andTwiceIsHarmless() {
    files.wipe()
    files.write(byteArrayOf(1))
    files.wipe()
    assertEquals(emptyList<File>(), everything())
    files.wipe()
    files.wipeStale()
  }

  @Test fun nothingOutsideCacheShareIsTouched() {
    val beside = File(cache, "image_cache").apply { mkdirs() }
    val others = listOf(File(beside, "a.png"), File(cache, "share.txt"), File(tmp.root, "journal.db"))
    others.forEach { it.writeText("keep"); it.setLastModified(now - 48 * hour) }
    files.write(byteArrayOf(1))
    now += 2 * hour
    files.wipeStale()
    files.write(byteArrayOf(2))
    files.wipe()
    others.forEach { assertEquals("keep", it.readText()) }
  }

  @Test fun theNamesTriedForAPhoto_startWithKokonada_thenDifferByANumberAlone() {
    val names = ShareFiles.photoNames()
    assertEquals("Kokonada.png", names.first())
    assertEquals(3, names.size)
    assertEquals(3, names.toSet().size)
    names.drop(1).forEach { assertTrue(it, Regex("Kokonada-[0-9]{6}\\.png").matches(it)) }
  }
}

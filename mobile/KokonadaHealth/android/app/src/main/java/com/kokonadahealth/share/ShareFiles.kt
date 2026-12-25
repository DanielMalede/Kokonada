package com.kokonadahealth.share

import java.io.File
import java.io.IOException
import java.nio.file.FileVisitResult
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.SimpleFileVisitor
import java.nio.file.attribute.BasicFileAttributes
import java.security.SecureRandom

/**
 * The file a share leaves in cache/share for the receiving app. That app may read it after the share sheet closed, so it
 * is not deleted at once: the next share, the first resume more than an hour later, a sign-out and an account deletion
 * remove it. Saving to photos writes no file here.
 *
 * Each share gets a folder of its own with a random name. An app keeps the read grant it was given, so with one fixed
 * path the app that received the first picture could read the next one, sent to someone else.
 *
 * [ExportFiles] keeps the export the same way, in folders of its own; the waiting copy for longer ([maxAgeMs]).
 */
class ShareFiles(
  root: File,
  folder: String = DIR,
  private val maxAgeMs: Long = HOUR_MS,
  private val nowMs: () -> Long = System::currentTimeMillis,
) {
  private val dir = File(root, folder)

  /** Removes what an earlier share left and writes the new picture. */
  @Throws(IOException::class)
  fun write(bytes: ByteArray): File = write(listOf(mapOf(FILE_NAME to bytes))).single()

  /** Removes what was there and writes these files by name, each group in a folder of its own; all of them, or none. */
  @Throws(IOException::class)
  fun write(groups: List<Map<String, ByteArray>>): List<File> = synchronized(LOCK) {
    wipe()
    try {
      groups.flatMap { group ->
        val place = File(dir, random(16) { "0123456789abcdef"[it.nextInt(16)] })
        if (!place.mkdirs()) throw IOException("no folder for the file")
        group.map { (name, bytes) -> File(place, name).apply { writeBytes(bytes) } }
      }
    } catch (e: IOException) {
      wipe() // no room: half of it is of no use
      throw e
    }
  }

  /** The file [name] in the folder [place] which [write] made; null for any other place, once it is too old, and once it was removed. */
  fun read(place: String, name: String): ByteArray? = synchronized(LOCK) {
    if (PLACE.matches(place)) File(dir, place).takeIf { fresh(it) }?.let { File(it, name) }?.takeIf { it.isFile }?.readBytes() else null
  }

  fun wipe() = synchronized(LOCK) { dir.listFiles()?.forEach { remove(it) } ?: Unit }

  /** Removes what is older than its time, and what lies ahead of the clock: its age cannot be told. */
  fun wipeStale() = synchronized(LOCK) { dir.listFiles()?.forEach { if (!fresh(it)) remove(it) } ?: Unit }

  private fun fresh(entry: File): Boolean {
    val written = (entry.listFiles().orEmpty().toList() + entry).map { it.lastModified() }.filter { it > 0L }.minOrNull() ?: 0L
    return nowMs() - written in 0L..maxAgeMs
  }

  /** Deletes one entry of the folder. The walk does not follow links, so it can reach nothing outside it. */
  private fun remove(entry: File) {
    try {
      Files.walkFileTree(entry.toPath(), object : SimpleFileVisitor<Path>() {
        override fun visitFile(file: Path, attrs: BasicFileAttributes): FileVisitResult {
          Files.deleteIfExists(file)
          return FileVisitResult.CONTINUE
        }

        override fun postVisitDirectory(folder: Path, exc: IOException?): FileVisitResult {
          Files.deleteIfExists(folder)
          return FileVisitResult.CONTINUE
        }
      })
    } catch (e: IOException) {
      // Still there: the next wipe tries again.
    }
  }

  companion object {
    /** Also a path of res/xml/share_paths.xml. */
    const val DIR = "share"
    /** Always the same: no moment id and no date. */
    const val FILE_NAME = "Kokonada.png"
    private val PLACE = Regex("[0-9a-f]{16}")
    private const val HOUR_MS = 60L * 60L * 1000L
    /** The module and the provider each hold a ShareFiles over the same folder. */
    private val LOCK = Any()
    private val RANDOM = SecureRandom()

    private fun random(length: Int, pick: (SecureRandom) -> Char) = String(CharArray(length) { pick(RANDOM) })

    /**
     * The names to try for a saved photo, in order. Android numbers a repeated name itself ("Kokonada (1).png"), but only
     * up to a limit (32 in AOSP) and then refuses it, so a refused name is followed by one with a random number.
     */
    fun photoNames(): List<String> = generateSequence { "Kokonada-${random(6) { '0' + it.nextInt(10) }}.png" }
      .distinct().take(2).toList().let { listOf(FILE_NAME) + it }
  }
}

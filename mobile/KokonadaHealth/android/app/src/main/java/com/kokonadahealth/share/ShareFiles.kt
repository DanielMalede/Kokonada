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
 */
class ShareFiles(cacheDir: File, private val nowMs: () -> Long = System::currentTimeMillis) {
  private val dir = File(cacheDir, DIR)

  /** Removes what an earlier share left and writes the new picture. */
  @Throws(IOException::class)
  fun write(png: ByteArray): File = synchronized(LOCK) {
    wipe()
    val place = File(dir, random(16) { "0123456789abcdef"[it.nextInt(16)] })
    if (!place.mkdirs()) throw IOException("no folder for the shared picture")
    File(place, FILE_NAME).also { it.writeBytes(png) }
  }

  fun wipe() = synchronized(LOCK) { dir.listFiles()?.forEach { remove(it) } ?: Unit }

  /** Removes a picture older than an hour, and one whose time lies ahead of the clock: its age cannot be told. */
  fun wipeStale() = synchronized(LOCK) {
    dir.listFiles()?.forEach { entry ->
      val written = File(entry, FILE_NAME).lastModified().takeIf { it > 0L } ?: entry.lastModified()
      if (nowMs() - written !in 0L..MAX_AGE_MS) remove(entry)
    } ?: Unit
  }

  /** Deletes one entry of cache/share. The walk does not follow links, so it can reach nothing outside it. */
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
    /** Also the only path res/xml/share_paths.xml lets the provider serve. */
    const val DIR = "share"
    /** Always the same: no moment id and no date. */
    const val FILE_NAME = "Kokonada.png"
    private const val MAX_AGE_MS = 60L * 60L * 1000L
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

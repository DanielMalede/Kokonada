package com.kokonadahealth.share

import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

/** The folder the person picked. The ids are the folder owner's own. */
interface SaveFolder {
  class Doc(val id: String, val name: String)

  /** There is no room for the files. */
  class NoRoom : IOException("no room")

  /** Keeps the right to the folder past the end of this process, and gives it back. */
  fun hold()
  fun release()

  @Throws(IOException::class)
  fun list(): List<Doc>

  /** The new, empty document; null when the folder took none. */
  @Throws(IOException::class)
  fun create(name: String, mime: String): String?

  /** [needed]: the room for this file and those after it, checked before the first byte. */
  @Throws(IOException::class)
  fun write(id: String, bytes: ByteArray, needed: Long)

  fun delete(id: String): Boolean

  /** For a document that cannot be deleted. */
  fun empty(id: String)
}

/**
 * Saves the export's files in a folder, all of them or none, also when the process is killed on the way: before the first file
 * is made, a note in [noBackup]/export-saving says which folder it is and which files of that name were in it. A note that is
 * still there at a later start is a save that never ended, and what it added to the folder is removed. The note has no word of
 * the export.
 */
class ExportSaving(
  noBackup: File,
  private val nowMs: () -> Long = System::currentTimeMillis,
  private val folderOf: (tree: String) -> SaveFolder,
) {
  private val notes = File(noBackup, "export-saving")

  /**
   * "ok", "no_space", "failed" (nothing stayed in the folder) or "left_behind" (a file that is empty or not whole may have
   * stayed: the folder refused to delete it).
   */
  fun save(tree: String, parts: List<ExportFiles.Part>): String = synchronized(LOCK) {
    val folder = folderOf(tree)
    val note = File(notes, UUID.randomUUID().toString())
    val before = try {
      ours(folder).also { write(note, tree, it); folder.hold() }
    } catch (e: Exception) {
      end(note, folder)
      return "failed" // nothing was made yet
    }
    val made = LinkedHashSet<String>()
    var answer = try { fill(folder, parts, made) } catch (e: SaveFolder.NoRoom) { "no_space" } catch (e: Exception) { "failed" }
    if (answer != "ok") {
      val listed = try { ours(folder) - before } catch (e: Exception) { emptySet<String>() }
      if (!removed(folder, made + listed)) answer = "left_behind"
    }
    end(note, folder)
    answer
  }

  /** Removes what a save that never ended left. A folder that cannot be reached is tried again for a day. */
  fun recover() = synchronized(LOCK) {
    for (note in notes.listFiles().orEmpty()) {
      try {
        val o = JSONObject(note.readText())
        val before = o.getJSONArray("before").let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
        val folder = folderOf(o.getString("tree"))
        try {
          removed(folder, ours(folder) - before)
          end(note, folder)
        } catch (e: Exception) {
          if (nowMs() - note.lastModified() !in 0L..DAY_MS) end(note, folder)
        }
      } catch (e: Exception) {
        note.delete() // not a whole note: the process ended before any file was made
      }
    }
  }

  private fun fill(folder: SaveFolder, parts: List<ExportFiles.Part>, made: MutableSet<String>): String {
    var left = parts.sumOf { it.bytes.size.toLong() }
    for (part in parts) {
      val id = folder.create(part.name, part.mime) ?: return "failed"
      made += id
      folder.write(id, part.bytes, left)
      left -= part.bytes.size
    }
    return "ok"
  }

  /** The folder's files that could be this export's: a taken name gets a number ("Kokonada-export (1).json"). */
  private fun ours(folder: SaveFolder): Set<String> = folder.list().filter { it.name.startsWith(NAME) }.map { it.id }.toSet()

  /** True when all of them are gone. */
  private fun removed(folder: SaveFolder, ids: Set<String>): Boolean =
    ids.map { id -> folder.delete(id).also { if (!it) folder.empty(id) } }.all { it }

  @Throws(IOException::class)
  private fun write(note: File, tree: String, before: Set<String>) {
    if (!notes.isDirectory && !notes.mkdirs()) throw IOException("no folder for the note")
    FileOutputStream(note).use {
      it.write(JSONObject().put("tree", tree).put("before", JSONArray(before)).toString().toByteArray(Charsets.UTF_8))
      it.fd.sync()
    }
  }

  /** The save is over. A note that stayed would later remove files that were saved, so one that cannot go is emptied. */
  private fun end(note: File, folder: SaveFolder) {
    if (!note.delete() && note.exists()) runCatching { note.writeText("") }
    folder.release()
  }

  private companion object {
    const val NAME = "Kokonada-export"
    const val DAY_MS = 24L * 60L * 60L * 1000L
    /** A resume starts [recover] while a save may be running: it waits for its end. */
    val LOCK = Any()
  }
}

package com.kokonadahealth.share

import com.kokonadahealth.outbox.AesGcm
import java.io.File
import java.io.IOException
import java.security.SecureRandom
import javax.crypto.spec.SecretKeySpec
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * The export (H-49) while it waits on this phone, and the copies handed to another app: the server's answer as it came (JSON)
 * and the page to read made from it (HTML, src/app/exportHtml.ts).
 *
 * The waiting copy is in [noBackup]/export-kept for 24 hours, encrypted with a key of its own. The key is part of the handle
 * and is written nowhere here, so the folder alone cannot be read. The person's own words, which the server never had, are
 * added only to what is saved or shared, at that moment. The shared files are in cache/export for an hour ([ShareFiles]). A new
 * export, a sign-out and an account deletion remove everything.
 */
class ExportFiles(noBackup: File, cacheDir: File, nowMs: () -> Long = System::currentTimeMillis) {
  private val kept = ShareFiles(noBackup, KEPT, KEPT_MS, nowMs)
  private val shared = ShareFiles(cacheDir, DIR, nowMs = nowMs)

  /** [size]: the bytes of the two files together. */
  class Kept(val handle: String, val size: Long)
  class Part(val name: String, val mime: String, val bytes: ByteArray)

  @Throws(IOException::class)
  fun keep(json: String, html: String): Kept {
    val data = json.trim()
    require(data.length >= 2 && data.first() == '{' && data.last() == '}') { "the export is not a JSON object" }
    require(html.split(ON_PHONE_MARK).size == 2) { "the page needs one place for the words of this phone" }
    shared.wipe()
    val key = ByteArray(KEY_BYTES).also { SecureRandom().nextBytes(it) }
    val box = boxOf(key)
    val plain = mapOf(JSON_NAME to data.toByteArray(Charsets.UTF_8), HTML_NAME to html.toByteArray(Charsets.UTF_8))
    val place = kept.write(listOf(plain.mapValues { (name, bytes) -> box.seal(bytes, name.toByteArray()) })).first().parentFile
      ?: throw IOException("no folder for the export")
    return Kept(place.name + key.joinToString("") { "%02x".format(it) }, plain.values.sumOf { it.size.toLong() })
  }

  /**
   * The two files, whole: [journal] (a JSON array of { momentId, at, words }) under [ON_PHONE] in the data, and the same words
   * as [rows] of the page. Null once the export is gone.
   */
  @Throws(JSONException::class, IOException::class)
  fun whole(handle: String, journal: String, rows: String): List<Part>? {
    val words = JSONArray(journal)
    require((words.length() == 0) == rows.isEmpty()) { "the words are in one file only" }
    if (!HANDLE.matches(handle)) return null
    val box = boxOf(handle.drop(PLACE_CHARS).chunked(2).map { it.toInt(16).toByte() }.toByteArray())
    val open = { name: String -> kept.read(handle.take(PLACE_CHARS), name)?.let { box.open(it, name.toByteArray()) } }
    val data = open(JSON_NAME) ?: return null
    val html = open(HTML_NAME) ?: return null
    val page = html.toString(Charsets.UTF_8).split(ON_PHONE_MARK, limit = 2).joinToString(rows)
    return listOf(Part(JSON_NAME, "application/json", withWords(data, words)), Part(HTML_NAME, "text/html", page.toByteArray(Charsets.UTF_8)))
  }

  private fun withWords(data: ByteArray, words: JSONArray): ByteArray {
    if (words.length() == 0) return data
    val open = data.copyOf(data.size - 1) // without the closing brace, which the added part brings
    val empty = (1 until open.size).all { open[it].toInt().toChar().isWhitespace() }
    val part = "${if (empty) "" else ","}${JSONObject.quote(ON_PHONE)}:${JSONObject().put("journal", words)}}"
    return open + part.toByteArray(Charsets.UTF_8)
  }

  /** Each file in a random folder of its own. */
  @Throws(IOException::class)
  fun shareable(parts: List<Part>): List<File> = shared.write(parts.map { mapOf(it.name to it.bytes) })

  fun wipe() {
    kept.wipe()
    shared.wipe()
  }

  fun wipeStale() {
    kept.wipeStale()
    shared.wipeStale()
  }

  private fun boxOf(key: ByteArray) = AesGcm { SecretKeySpec(key, "AES") }

  companion object {
    /** Also a path of res/xml/share_paths.xml. */
    const val DIR = "export"
    const val KEPT_MS = 24L * 60L * 60L * 1000L
    const val JSON_NAME = "Kokonada-export.json"
    const val HTML_NAME = "Kokonada-export.html"
    const val ON_PHONE = "onThisPhoneOnly"
    /** Also in src/app/exportHtml.ts. */
    const val ON_PHONE_MARK = "<!--on-this-phone-->"
    private const val KEPT = "export-kept"
    private const val KEY_BYTES = 32
    private const val PLACE_CHARS = 16
    private val HANDLE = Regex("[0-9a-f]{${PLACE_CHARS + 2 * KEY_BYTES}}")
  }
}

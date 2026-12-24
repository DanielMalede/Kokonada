package com.kokonadahealth.share

import java.io.File
import java.io.IOException
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * The export (H-49) while it waits on this phone, and the copy handed to another app. The waiting copy is the server's answer
 * as it came, in cache/export-kept, which the provider does not serve. The person's own words, which the server never had, are
 * added only to what is saved or shared, at that moment. The shared copy is in cache/export. A new export, an hour, a sign-out
 * and an account deletion remove both.
 */
class ExportFiles(cacheDir: File, nowMs: () -> Long = System::currentTimeMillis) {
  private val kept = ShareFiles(cacheDir, "data.json", "export-kept", nowMs)
  private val shared = ShareFiles(cacheDir, FILE_NAME, DIR, nowMs)

  class Kept(val handle: String, val size: Long)

  @Throws(IOException::class)
  fun keep(json: String): Kept {
    val text = json.trim()
    require(text.length >= 2 && text.first() == '{' && text.last() == '}') { "the export is not a JSON object" }
    shared.wipe()
    val bytes = text.toByteArray(Charsets.UTF_8)
    val place = kept.write(bytes).parentFile ?: throw IOException("no folder for the export")
    return Kept(place.name, bytes.size.toLong())
  }

  /** The whole file: what is kept, and [journal] (a JSON array of { momentId, at, words }) under [ON_PHONE]. Null once it is gone. */
  @Throws(JSONException::class, IOException::class)
  fun whole(handle: String, journal: String): ByteArray? {
    val rows = JSONArray(journal)
    val base = kept.read(handle) ?: return null
    if (rows.length() == 0) return base
    val open = base.copyOf(base.size - 1) // without the closing brace, which the added part brings
    val empty = (1 until open.size).all { open[it].toInt().toChar().isWhitespace() }
    val part = "${if (empty) "" else ","}${JSONObject.quote(ON_PHONE)}:${JSONObject().put("journal", rows)}}"
    return open + part.toByteArray(Charsets.UTF_8)
  }

  @Throws(IOException::class)
  fun shareable(whole: ByteArray): File = shared.write(whole)

  fun wipe() {
    kept.wipe()
    shared.wipe()
  }

  fun wipeStale() {
    kept.wipeStale()
    shared.wipeStale()
  }

  companion object {
    /** Also a path of res/xml/share_paths.xml. */
    const val DIR = "export"
    const val FILE_NAME = "Kokonada-export.json"
    const val ON_PHONE = "onThisPhoneOnly"
  }
}

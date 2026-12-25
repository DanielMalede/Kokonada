package com.kokonadahealth.share

import java.io.ByteArrayOutputStream
import java.util.Base64
import java.util.zip.CRC32

/**
 * The picture the app drew, with nothing in the file but the picture. It copies only the chunks an image needs to be
 * shown and drops every other one: text (tEXt, iTXt, zTXt), EXIF, the time, colour profiles, private chunks, and any
 * byte after the end. Anything that is not a whole, sound PNG within the size limit is refused (null).
 */
object PngCleaner {
  /** A 1080 x 1920 picture is under 8 MB even uncompressed. */
  const val MAX_BYTES = 8 * 1024 * 1024

  private val SIGNATURE = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
  private val KEPT = setOf("IHDR", "PLTE", "tRNS", "sRGB", "IDAT", "IEND")
  /** The length, the type and the checksum around a chunk's data. */
  private const val FRAME = 12

  /** The PNG as JS sends it (plain base64, no data: prefix), cleaned; null when it is not one. */
  fun fromBase64(text: String): ByteArray? {
    if (text.length > MAX_BYTES / 3 * 4 + 4) return null
    val bytes = try { Base64.getDecoder().decode(text) } catch (e: IllegalArgumentException) { return null }
    return clean(bytes)
  }

  fun clean(png: ByteArray): ByteArray? {
    if (png.size > MAX_BYTES || png.size < SIGNATURE.size) return null
    if (!SIGNATURE.indices.all { png[it] == SIGNATURE[it] }) return null
    val out = ByteArrayOutputStream(png.size)
    out.write(SIGNATURE, 0, SIGNATURE.size)
    var at = SIGNATURE.size
    var first = true
    var pixels = false
    while (png.size - at >= FRAME) {
      val length = int4(png, at)
      if (length < 0 || length > png.size - at - FRAME) return null
      val type = String(png, at + 4, 4, Charsets.US_ASCII)
      val crc = CRC32().apply { update(png, at + 4, 4 + length) }.value.toInt()
      if (crc != int4(png, at + 8 + length)) return null
      if ((type == "IHDR") != first) return null
      first = false
      if (type == "IDAT") pixels = true
      if (type in KEPT) out.write(png, at, FRAME + length)
      if (type == "IEND") return if (pixels) out.toByteArray() else null
      at += FRAME + length
    }
    return null
  }

  private fun int4(b: ByteArray, i: Int): Int =
    ((b[i].toInt() and 0xFF) shl 24) or ((b[i + 1].toInt() and 0xFF) shl 16) or
      ((b[i + 2].toInt() and 0xFF) shl 8) or (b[i + 3].toInt() and 0xFF)
}

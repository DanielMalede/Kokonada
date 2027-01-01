package com.kokonadahealth.share

import java.io.ByteArrayOutputStream
import java.util.Base64
import java.util.zip.CRC32
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The picture leaves with nothing but itself (dev-spec "שיתוף רגע": no metadata in the image). */
class PngCleanerTest {
  private val signature = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)

  private fun int4(v: Int) = byteArrayOf((v ushr 24).toByte(), (v ushr 16).toByte(), (v ushr 8).toByte(), v.toByte())

  private fun chunk(type: String, data: ByteArray): ByteArray {
    val name = type.toByteArray(Charsets.US_ASCII)
    val crc = CRC32().apply { update(name); update(data) }.value.toInt()
    return int4(data.size) + name + data + int4(crc)
  }

  private fun png(vararg chunks: ByteArray) = ByteArrayOutputStream().apply { write(signature); chunks.forEach { write(it) } }.toByteArray()

  private val header = chunk("IHDR", int4(1080) + int4(1920) + byteArrayOf(8, 6, 0, 0, 0))
  private val srgb = chunk("sRGB", byteArrayOf(0))
  private val pixels1 = chunk("IDAT", ByteArray(300) { it.toByte() })
  private val pixels2 = chunk("IDAT", ByteArray(40) { 7 })
  private val end = chunk("IEND", ByteArray(0))
  private val clean = png(header, srgb, pixels1, pixels2, end)

  @Test fun aPlainPicture_isUnchanged() {
    assertArrayEquals(clean, PngCleaner.clean(clean))
  }

  @Test fun dropsTextExifAndTimeChunks_andAnyOtherItDoesNotNeed() {
    val said = "moment m1".toByteArray()
    val dirty = png(
      header, chunk("tEXt", said), srgb, chunk("iTXt", said), chunk("eXIf", said), chunk("iCCP", said), pixels1, pixels2,
      chunk("zTXt", said), chunk("tIME", ByteArray(7)), chunk("prVt", said), end,
    )
    assertArrayEquals(clean, PngCleaner.clean(dirty))
  }

  @Test fun dropsBytesAfterTheEnd() {
    assertArrayEquals(clean, PngCleaner.clean(clean + "after the end".toByteArray()))
  }

  @Test fun refusesANonPng_andAnOversizedFile() {
    assertNull(PngCleaner.clean(ByteArray(0)))
    assertNull(PngCleaner.clean("not a picture at all".toByteArray()))
    assertNull(PngCleaner.clean(byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte()) + ByteArray(100)))
    assertNull(PngCleaner.clean(clean + ByteArray(PngCleaner.MAX_BYTES)))
  }

  @Test fun refusesABrokenPng() {
    assertNull(PngCleaner.clean(signature))
    assertNull(PngCleaner.clean(png(header, pixels1))) // no end
    assertNull(PngCleaner.clean(png(header, end))) // no pixels
    assertNull(PngCleaner.clean(png(pixels1, header, end))) // the header is not first
    assertNull(PngCleaner.clean(png(header, header, pixels1, end)))
    assertNull(PngCleaner.clean(clean.copyOf(clean.size - 3)))
    assertNull(PngCleaner.clean(png(header, int4(Int.MAX_VALUE) + "IDAT".toByteArray() + ByteArray(20))))
    assertNull(PngCleaner.clean(png(header, int4(-1) + "IDAT".toByteArray() + ByteArray(20))))
    val flipped = clean.clone().also { it[it.size - 60] = (it[it.size - 60] + 1).toByte() }
    assertNull(PngCleaner.clean(flipped)) // a chunk that fails its checksum
  }

  @Test fun readsTheBase64TheAppSends_andRefusesAnythingElse() {
    assertArrayEquals(clean, PngCleaner.fromBase64(Base64.getEncoder().encodeToString(clean)))
    assertNull(PngCleaner.fromBase64(""))
    assertNull(PngCleaner.fromBase64("data:image/png;base64," + Base64.getEncoder().encodeToString(clean)))
    assertNull(PngCleaner.fromBase64("A".repeat(PngCleaner.MAX_BYTES / 3 * 4 + 8)))
  }

  @Test fun theLimitHoldsACardOfThisSize() {
    assertEquals(8 * 1024 * 1024, PngCleaner.MAX_BYTES) // 1080 x 1920 x 4 bytes, before compression, is 7.9 MB
  }
}

package com.kokonadahealth.outbox

import javax.crypto.KeyGenerator
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** RA-B18 (MB-747): a file too short to hold an IV and a tag is unreadable, and the key store is never asked about it. */
class AesGcmShortFileTest {
  private val aad = "aad".toByteArray()

  @Test fun shorterThanAnIvAndATag_isNull_andNeverReachesTheKey() {
    val never = AesGcm { error("the key must not be asked for") }
    for (size in listOf(0, 12, 13, 20, 27)) assertNull("size $size", never.open(ByteArray(size), aad))
  }

  @Test fun theShortestRealFile_anEmptyText_stillOpens() {
    val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    val sealed = AesGcm { key }.seal(ByteArray(0), aad)
    assertEquals(28, sealed.size)
    assertArrayEquals(ByteArray(0), AesGcm { key }.open(sealed, aad))
  }
}

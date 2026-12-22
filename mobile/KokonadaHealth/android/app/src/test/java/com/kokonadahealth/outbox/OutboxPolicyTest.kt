package com.kokonadahealth.outbox

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** N-02 rules that need no I/O: the send order, the account-deletion refusal, the item shape from JS. */
class OutboxPolicyTest {
  private val day = 24L * 60 * 60 * 1000

  @Test fun accountDelete_isRefusedOnAPhoneNewerThan24h_orWithNoEraseToken_orSignedOut() {
    assertFalse(OutboxPolicy.mayQueueAccountDelete(installedAtMs = 0, nowMs = day - 1, hasEraseToken = true, signedInAsThatAccount = true))
    assertFalse(OutboxPolicy.mayQueueAccountDelete(installedAtMs = 0, nowMs = 2 * day, hasEraseToken = false, signedInAsThatAccount = true))
    assertFalse(OutboxPolicy.mayQueueAccountDelete(installedAtMs = 0, nowMs = 2 * day, hasEraseToken = true, signedInAsThatAccount = false))
    assertTrue(OutboxPolicy.mayQueueAccountDelete(installedAtMs = 0, nowMs = day, hasEraseToken = true, signedInAsThatAccount = true))
  }

  @Test fun next_isTheWithdrawal_whereverItSits_elseTheOldest() {
    val m = OutboxItem.momentDelete("m", "a", "x", true, "c", "d")
    val w = OutboxItem.consentWithdraw("w", "a", "g", "c", "d")
    assertEquals("w", OutboxPolicy.next(listOf(m, w))!!.id)
    assertEquals("m", OutboxPolicy.next(listOf(m))!!.id)
    assertNull(OutboxPolicy.next(emptyList()))
  }

  @Test fun next_skipsItemsThatNeedSignIn() {
    val w = OutboxItem.consentWithdraw("w", "a", "g", "c", "d").copy(state = OutboxState.NEEDS_SIGN_IN)
    assertNull(OutboxPolicy.next(listOf(w)))
  }

  @Test fun fromJs_readsEachKind_andRefusesAnUnknownOrIncompleteOne() {
    val w = OutboxItem.fromMap(mapOf("kind" to "consent_withdraw", "id" to "i", "accountId" to "a", "grantId" to "g", "clientAt" to "c", "deviceId" to "d"))!!
    assertEquals(OutboxKind.CONSENT_WITHDRAW, w.kind)
    assertEquals("g", w.grantId)
    val m = OutboxItem.fromMap(mapOf("kind" to "moment_delete", "id" to "i", "accountId" to "a", "momentId" to "m", "forget" to false, "clientAt" to "c", "deviceId" to "d"))!!
    assertEquals(false, m.forget)
    assertNull(OutboxItem.fromMap(mapOf("kind" to "consent_withdraw", "id" to "i", "accountId" to "a", "clientAt" to "c", "deviceId" to "d")))
    assertNull(OutboxItem.fromMap(mapOf("kind" to "moment_delete", "id" to "i", "accountId" to "a", "momentId" to "m", "clientAt" to "c", "deviceId" to "d")))
    assertNull(OutboxItem.fromMap(mapOf("kind" to "export_all", "id" to "i", "accountId" to "a", "clientAt" to "c", "deviceId" to "d")))
  }

  @Test fun toJs_isTheContractShape_withState() {
    val m = OutboxItem.momentDelete("i", "a", "m", true, "c", "d").toMap()
    assertEquals(mapOf("kind" to "moment_delete", "id" to "i", "accountId" to "a", "momentId" to "m", "forget" to true, "clientAt" to "c", "deviceId" to "d", "state" to "queued"), m)
  }

  @Test fun uniqueWorkName_isPerAccountKey() {
    assertEquals("outbox-0123abcd", OutboxPolicy.workName("0123abcd"))
  }
}

package com.kokonadahealth.background

import android.app.PendingIntent

/**
 * N-01 notification actions. They go to OfferActionReceiver (exported="false", no intent filter) through
 * explicit, immutable PendingIntents carrying only `setId` and `offerId`. There is deliberately no
 * setAuthenticationRequired: an offer is answerable from the lock screen without unlocking (owner ruling 17.12;
 * the action only changes music and reveals nothing). Under Kokonada lock no offer action is shown at all.
 */
object OfferActions {
  const val OFFER_ACCEPT = "com.kokonadahealth.action.OFFER_ACCEPT"
  const val OFFER_KEEP = "com.kokonadahealth.action.OFFER_KEEP"
  const val STOP_OFFERS = "com.kokonadahealth.action.STOP_OFFERS"
  /** BE-414 "match my body now": user-tapped only, shown only when JS sent its label (the feature flag is on). */
  const val MATCH_BODY = "com.kokonadahealth.action.MATCH_BODY"
  /** "לפתוח": not a receiver action. SetService turns it into a PendingIntent that opens the app on the set. */
  const val OPEN = "com.kokonadahealth.action.OPEN"
  /** "לכבות את התזכורת" on the reminder's own notification: carries no extras at all. */
  const val REMINDER_OFF = "com.kokonadahealth.action.REMINDER_OFF"

  const val EXTRA_SET_ID = "setId"
  const val EXTRA_OFFER_ID = "offerId"

  private val ALL = listOf(OFFER_ACCEPT, OFFER_KEEP, STOP_OFFERS, MATCH_BODY, OPEN, REMINDER_OFF)

  fun pendingIntentFlags(): Int = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  /** The only extras an action intent carries. */
  fun extras(setId: String, offerId: String?): Map<String, String> =
    if (offerId == null) mapOf(EXTRA_SET_ID to setId) else mapOf(EXTRA_SET_ID to setId, EXTRA_OFFER_ID to offerId)

  /** Distinct per action, so an action's PendingIntent never replaces another's. */
  fun requestCode(action: String, offerId: String?): Int = ALL.indexOf(action) * 1_000_003 + (offerId?.hashCode() ?: 0)

  /** true for accept, false for keep, null for anything that is not an answer. */
  fun acceptOf(action: String?): Boolean? = when (action) {
    OFFER_ACCEPT -> true
    OFFER_KEEP -> false
    else -> null
  }
}

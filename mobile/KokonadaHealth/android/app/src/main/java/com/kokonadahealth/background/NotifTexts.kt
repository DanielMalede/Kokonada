package com.kokonadahealth.background

/**
 * Every visible string of the ongoing notification, from the JS catalog (N-01 `NotifTexts`). The native side
 * adds none: nothing goes into res/values/strings.xml (row J18). `matchBody` is the optional label of the
 * "match my body now" action (BE-414); JS sends it only while that feature is on.
 */
data class NotifTexts(
  val idle: String,
  val locked: String,
  val stop: String,
  val accept: String,
  val keep: String,
  val offer: Map<String, String>,
  val lastOffer: String,
  val afterAccept: Map<String, String>,
  val expired: String,
  val matchBody: String?,
) {
  companion object {
    private val DIRS = listOf("softer", "livelier", "slower_rise")
    private val APPLIES = listOf("next", "after_next")

    /** From ReadableMap.toHashMap(). Any missing or non-string value refuses the whole set (null). */
    fun from(m: Map<String, Any?>): NotifTexts? {
      fun str(k: String) = m[k] as? String
      fun sub(k: String, keys: List<String>): Map<String, String>? {
        val raw = m[k] as? Map<*, *> ?: return null
        val out = keys.associateWith { raw[it] as? String }
        return if (out.values.any { it == null }) null else out.mapValues { it.value!! }
      }
      return NotifTexts(
        idle = str("idle") ?: return null,
        locked = str("locked") ?: return null,
        stop = str("stop") ?: return null,
        accept = str("accept") ?: return null,
        keep = str("keep") ?: return null,
        offer = sub("offer", DIRS) ?: return null,
        lastOffer = str("lastOffer") ?: return null,
        afterAccept = sub("afterAccept", APPLIES) ?: return null,
        expired = str("expired") ?: return null,
        matchBody = str("matchBody"),
      )
    }
  }
}

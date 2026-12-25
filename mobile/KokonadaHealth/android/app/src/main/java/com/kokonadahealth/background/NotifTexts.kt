package com.kokonadahealth.background

/**
 * Every visible string of the ongoing notification, from the JS catalog (N-01 `NotifTexts`). The native side
 * adds none: nothing goes into res/values/strings.xml (row J18). `matchBody` is the optional label of the
 * "match my body now" action (BE-414); JS sends it only while that feature is on.
 */
data class NotifTexts(
  /** The notification's title (prototype :1035, "Kokonada פעילה"). */
  val title: String,
  val idle: String,
  val locked: String,
  val stop: String,
  val accept: String,
  val keep: String,
  val offer: Map<String, String>,
  val lastOffer: String,
  val afterAccept: Map<String, String>,
  val expired: String,
  /** The line while the strap's link is down inside its grace: the set goes on as it was built (:1020). */
  val continues: String,
  /** The "open the app" button, on every notification but the one under Kokonada lock. */
  val open: String,
  /** Button labels of the start offer ("slower_rise"): "לאט יותר" / "כמו שבחרתי" (:1258); the plain ones when null. */
  val acceptStart: String? = null,
  val keepStart: String? = null,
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
        title = str("title") ?: return null,
        idle = str("idle") ?: return null,
        locked = str("locked") ?: return null,
        stop = str("stop") ?: return null,
        accept = str("accept") ?: return null,
        keep = str("keep") ?: return null,
        offer = sub("offer", DIRS) ?: return null,
        lastOffer = str("lastOffer") ?: return null,
        afterAccept = sub("afterAccept", APPLIES) ?: return null,
        expired = str("expired") ?: return null,
        continues = str("continues") ?: return null,
        open = str("open") ?: return null,
        acceptStart = str("acceptStart"),
        keepStart = str("keepStart"),
        matchBody = str("matchBody"),
      )
    }
  }
}

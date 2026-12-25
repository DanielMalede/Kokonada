package com.kokonadahealth.background

import com.kokonadahealth.outbox.HttpSpec
import java.net.URLEncoder
import org.json.JSONObject

/** `applied` is false only when the server says the set did not take the accepted change (S-11): no track is named then. */
/**
 * `changed` (BE-869): whether the songs that follow an accepted change are other songs; null when the server did not say (an older server,
 * a declined offer, a change the set did not take). The notification names a track only on true: `namesTrack`.
 */
data class AnswerOutcome(val result: String, val appliesFrom: String?, val applied: Boolean = true, val changed: Boolean? = null) {
  val namesTrack: String? get() = if (changed == true) appliesFrom else null
}

/**
 * H-20 and H-21 from the notification (the socket may be dead, architect F5). The offer token (`typ:'offer'`,
 * `sid` = the set) is the Bearer; it is accepted by these two routes only.
 */
object OfferHttp {
  private fun seg(s: String) = URLEncoder.encode(s, "UTF-8").replace("+", "%20")
  private fun base(apiBase: String, setId: String, offerId: String) =
    apiBase.trimEnd('/') + "/api/sets/" + seg(setId) + "/offers/" + seg(offerId)
  private fun headers(token: String) = mapOf("Authorization" to "Bearer $token", "Content-Type" to "application/json")

  fun shown(apiBase: String, setId: String, offerId: String, surface: Surface, token: String) = HttpSpec(
    "POST", base(apiBase, setId, offerId) + "/shown", headers(token), JSONObject().put("surface", surface.wire).toString(),
  )

  fun answer(apiBase: String, setId: String, offerId: String, accept: Boolean, surface: Surface, token: String, idemKey: String) = HttpSpec(
    "POST", base(apiBase, setId, offerId) + "/answer", headers(token) + ("Idempotency-Key" to idemKey),
    JSONObject().put("accept", accept).put("surface", surface.wire).put("idemKey", idemKey).toString(),
  )

  /** 200 ok (with appliesFrom when the server says), 410 expired, 409 consent, anything else (or no answer) error. */
  fun answerOutcome(status: Int, body: String?): AnswerOutcome = when (status) {
    in 200..299 -> {
      val json = body?.let { runCatching { JSONObject(it) }.getOrNull() }
      val applied = json?.optBoolean("applied", true) ?: true
      val from = if (json == null || !applied || json.isNull("appliesFrom")) null else json.optString("appliesFrom")
      val changed = if (applied && json != null && json.has("changed") && !json.isNull("changed")) json.optBoolean("changed") else null
      AnswerOutcome("ok", from?.takeIf { it == "next" || it == "after_next" }, applied, changed)
    }
    410 -> AnswerOutcome("expired", null)
    409 -> AnswerOutcome("consent", null)
    else -> AnswerOutcome("error", null)
  }
}

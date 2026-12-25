package com.kokonadahealth.background

import com.kokonadahealth.outbox.JdkHttp
import com.kokonadahealth.outbox.TestServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * H-20 and H-21 from the notification, over a real HTTP connection to a local server: the offer token as Bearer,
 * the contract's bodies, and the outcomes 200 ok, 410 expired, 409 consent, anything else error.
 */
class OfferHttpTest {
  private val server = TestServer()
  @After fun close() = server.close()

  @Test fun shown_postsTheSurface_withTheOfferToken() {
    server.reply(200, """{"counted":true,"isLast":false,"duplicate":false}""")
    val r = JdkHttp.execute(OfferHttp.shown(server.base, "set 1", "o/1", Surface.LOCK, "tok"))
    assertEquals(200, r.status)
    val req = server.requests.single()
    assertEquals("POST", req.method)
    assertEquals("/api/sets/set%201/offers/o%2F1/shown", req.rawPath)
    assertEquals("Bearer tok", req.headers["authorization"])
    assertEquals("lock", JSONObject(req.body).getString("surface"))
  }

  @Test fun answer_postsAcceptSurfaceAndIdemKey() {
    server.reply(200, """{"accept":true,"appliesFrom":"after_next","duplicate":false}""")
    val r = JdkHttp.execute(OfferHttp.answer(server.base, "s1", "o1", true, Surface.NOTIF, "tok", "idem-1"))
    val body = JSONObject(server.requests.single().body)
    assertEquals(true, body.getBoolean("accept"))
    assertEquals("notif", body.getString("surface"))
    assertEquals("idem-1", body.getString("idemKey"))
    assertEquals(AnswerOutcome("ok", "after_next"), OfferHttp.answerOutcome(r.status, r.body))
  }

  @Test fun outcomes() {
    assertEquals(AnswerOutcome("ok", null), OfferHttp.answerOutcome(200, """{"accept":false,"appliesFrom":null}"""))
    assertEquals(AnswerOutcome("expired", null), OfferHttp.answerOutcome(410, """{"code":"OFFER_EXPIRED"}"""))
    assertEquals(AnswerOutcome("consent", null), OfferHttp.answerOutcome(409, """{"code":"CONSENT_WITHDRAWN"}"""))
    assertEquals(AnswerOutcome("error", null), OfferHttp.answerOutcome(500, ""))
    assertEquals(AnswerOutcome("error", null), OfferHttp.answerOutcome(-1, null))
    assertNull(OfferHttp.answerOutcome(200, "not json").appliesFrom)
  }

  /** BE-805: the server names a track even for a change the set did not take (S-11); the notification must not repeat it. */
  @Test fun aChangeTheSetDidNotTake_namesNoTrack_andSaysSo() {
    val o = OfferHttp.answerOutcome(200, """{"accept":true,"appliesFrom":"next","duplicate":false,"applied":false}""")
    assertEquals(AnswerOutcome("ok", null, applied = false), o)
    assertEquals(NotifState.Answered(null), OfferOutcome.afterAnswer(NotifState.Offer("o1", "softer", false), "o1", 200, true, o.appliesFrom))
    assertEquals(true, OfferHttp.answerOutcome(200, """{"accept":true,"appliesFrom":"next"}""").applied)
  }

  @Test fun theEventForTheApp_carriesAppliedOnlyWhenTheChangeWasNotTaken() {
    val plain = mapOf("offerId" to "o1", "accept" to true, "surface" to "lock", "result" to "ok")
    assertEquals(plain, OfferOutcome.answeredEvent("o1", true, Surface.LOCK, AnswerOutcome("ok", "next")))
    assertEquals(plain + ("applied" to false), OfferOutcome.answeredEvent("o1", true, Surface.LOCK, AnswerOutcome("ok", null, applied = false)))
  }

  /** BE-869: `changed` says whether the songs that follow are other songs; the notification names a track only on true. */
  @Test fun changed_isRead_andATrackIsNamedOnlyWhenTheSongsChanged() {
    val body = { c: String -> """{"accept":true,"appliesFrom":"next","duplicate":false$c}""" }
    val yes = OfferHttp.answerOutcome(200, body(""","changed":true"""))
    assertEquals(AnswerOutcome("ok", "next", applied = true, changed = true), yes)
    assertEquals("next", yes.namesTrack)
    val no = OfferHttp.answerOutcome(200, body(""","changed":false"""))
    assertEquals(false, no.changed)
    assertNull(no.namesTrack)
    val unknown = OfferHttp.answerOutcome(200, body(""))
    assertNull(unknown.changed)
    assertNull(unknown.namesTrack)
    assertNull(OfferHttp.answerOutcome(200, body(""","changed":null""")).changed)
  }

  @Test fun changed_isIgnoredWhenTheSetDidNotTakeTheChange() {
    val o = OfferHttp.answerOutcome(200, """{"accept":true,"appliesFrom":"next","applied":false,"changed":true}""")
    assertNull(o.changed)
    assertNull(o.namesTrack)
  }

  @Test fun theNotification_namesATrackOnlyOnChangedTrue() {
    val offer = NotifState.Offer("o1", "softer", false)
    fun shown(c: String) = OfferHttp.answerOutcome(200, """{"accept":true,"appliesFrom":"after_next"$c}""").let {
      OfferOutcome.afterAnswer(offer, "o1", 200, true, it.namesTrack)
    }
    assertEquals(NotifState.Answered("after_next"), shown(""","changed":true"""))
    assertEquals(NotifState.Answered(null), shown(""","changed":false"""))
    assertEquals(NotifState.Answered(null), shown(""))
  }

  @Test fun theEventForTheApp_carriesChangedOnlyWhenTheServerSaidIt() {
    val plain = mapOf("offerId" to "o1", "accept" to true, "surface" to "lock", "result" to "ok")
    assertEquals(plain + ("changed" to true), OfferOutcome.answeredEvent("o1", true, Surface.LOCK, AnswerOutcome("ok", "next", changed = true)))
    assertEquals(plain + ("changed" to false), OfferOutcome.answeredEvent("o1", true, Surface.LOCK, AnswerOutcome("ok", "next", changed = false)))
    assertEquals(plain, OfferOutcome.answeredEvent("o1", true, Surface.LOCK, AnswerOutcome("ok", "next", changed = null)))
  }

  @Test fun noServer_isStatusMinusOne_neverAThrow() {
    val r = JdkHttp.execute(OfferHttp.shown("http://127.0.0.1:9", "s", "o", Surface.NOTIF, "t"))
    assertEquals(-1, r.status)
  }
}

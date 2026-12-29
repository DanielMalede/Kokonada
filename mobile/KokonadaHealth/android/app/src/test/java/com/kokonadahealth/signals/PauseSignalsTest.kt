package com.kokonadahealth.signals

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** MB-595: why the music stopped. A cause is told only when its own signal came around the pause; times are in ms. */
class PauseSignalsTest {
  private val normal = 0
  private val ringing = 1
  private val inCall = 2
  private val voip = 3

  private fun watching(mode: Int = normal, players: Int = 1) = PauseSignals().apply { begin(mode, players) }

  @Test fun aCallThatBeganAroundThePauseIsTheCause_evenWhenItWasRejectedSince() {
    for (mode in listOf(ringing, inCall, voip)) {
      val s = watching()
      s.onMode(mode, 9_800)
      assertEquals(PauseCause.CALL, s.cause(pausedAt = 10_000, now = 11_500))
      s.onMode(normal, 11_000)
      assertEquals(PauseCause.CALL, s.cause(10_000, 11_500))
    }
  }

  @Test fun aCallThatWasOnLongBeforeThePauseIsNotItsCause() {
    val before = watching(mode = voip) // already on when the set began
    before.onMode(voip, 9_900)
    assertNull(before.cause(10_000, 11_500))
    val during = watching()
    during.onMode(inCall, 1_000)
    during.onMode(inCall, 9_900) // the same call, read again
    assertNull(during.cause(10_000, 11_500))
  }

  @Test fun headphonesOutAroundThePause() {
    val s = watching()
    s.onNoisy(9_900)
    assertEquals(PauseCause.EAR, s.cause(10_000, 11_500))
    assertNull(s.cause(60_000, 61_500)) // an older one says nothing about a later pause
  }

  @Test fun anotherAppThatStartedAroundThePauseAndStillPlays() {
    val s = watching()
    s.onPlayers(2, 9_900)
    s.onPlayers(1, 10_100) // Spotify let go
    assertEquals(PauseCause.APP, s.cause(10_000, 11_500))
  }

  @Test fun aPauseMadeInSpotifyHasNoCauseToTell() {
    val s = watching()
    s.onPlayers(0, 10_050)
    assertNull(s.cause(10_000, 11_500))
    // Something that has been playing beside the music all along did not stop it.
    val beside = watching(players = 2)
    beside.onPlayers(1, 10_050)
    assertNull(beside.cause(10_000, 11_500))
    // A sound that started and ended before the question is no app that took the music's place.
    val blip = watching()
    blip.onPlayers(2, 9_900)
    blip.onPlayers(0, 10_400)
    assertNull(blip.cause(10_000, 11_500))
  }

  @Test fun theCallComesFirst_thenTheHeadphones() {
    val s = watching()
    s.onPlayers(2, 9_900)
    s.onNoisy(9_950)
    assertEquals(PauseCause.EAR, s.cause(10_000, 11_500))
    s.onMode(ringing, 10_000)
    assertEquals(PauseCause.CALL, s.cause(10_000, 11_500))
  }

  @Test fun tellsWhetherThePhoneMakesASound_andOnlyTheChanges() {
    val s = watching(players = 0)
    assertFalse(s.sounding())
    assertTrue(s.onPlayers(1, 10))
    assertFalse(s.onPlayers(2, 20))
    assertTrue(s.sounding())
    assertTrue(s.onPlayers(0, 30))
  }

  @Test fun aNewWatchKnowsNothingOfTheLastOne() {
    val s = watching()
    s.onNoisy(9_900); s.onMode(inCall, 9_900); s.onPlayers(3, 9_900)
    s.begin(normal, 1)
    assertNull(s.cause(10_000, 11_500))
  }

  /** MB-857: a link to Spotify ended; is its music still on? `before` and `now` are the players at the end and 2 s later. */
  @Test fun afterALinkEnded_theLastReadingDecides_andNotKnownIsNoSilence() {
    val s = watching(players = 1)
    assertEquals(true, s.soundAfter(before = 1, now = 1))
    assertEquals(true, s.soundAfter(before = 0, now = 1)) // the gap between two songs
    assertEquals(false, s.soundAfter(before = 1, now = 0)) // the last sound of a process that is gone
    assertNull(s.soundAfter(before = 2, now = 1)) // one of two went: nobody says whose
    val never = watching(players = 0)
    assertNull(never.soundAfter(before = 0, now = 0)) // this phone may not list Spotify's player
    never.onPlayers(1, 5_000)
    assertEquals(false, never.soundAfter(before = 0, now = 0))
  }
}

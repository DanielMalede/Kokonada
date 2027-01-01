package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-01 start (compliance review of #381, C1): type connectedDevice needs BLUETOOTH_CONNECT granted at runtime on
 * API 31+ (Android 14 enforces it); a CompanionDeviceManager association grants no runtime permission. The
 * association is still required, because the BLE feed connects only to the associated strap (R-08). And the app
 * must be visible: Android 12+ refuses a background start.
 */
class SetStartGateTest {
  private val ok = StartInput(
    configValid = true, hasAssociation = true, sdkInt = 34, bluetoothConnectGranted = true, appVisible = true,
  )

  @Test fun everythingInPlace_starts() {
    assertEquals(StartDecision.START, SetStartGate.decide(ok))
  }

  @Test fun api31PlusWithoutBluetoothConnect_isNotAllowed_evenWithAnAssociation() {
    for (sdk in listOf(31, 33, 34, 35)) {
      assertEquals("sdk $sdk", StartDecision.NOT_ALLOWED, SetStartGate.decide(ok.copy(sdkInt = sdk, bluetoothConnectGranted = false)))
    }
  }

  @Test fun belowApi31_bluetoothConnectDoesNotExist_andIsNotRequired() {
    for (sdk in listOf(26, 29, 30)) {
      assertEquals("sdk $sdk", StartDecision.START, SetStartGate.decide(ok.copy(sdkInt = sdk, bluetoothConnectGranted = false)))
    }
  }

  @Test fun noAssociation_isNoStrap_whateverThePermission() {
    assertEquals(StartDecision.NO_STRAP, SetStartGate.decide(ok.copy(hasAssociation = false)))
    assertEquals(StartDecision.NO_STRAP, SetStartGate.decide(ok.copy(hasAssociation = false, bluetoothConnectGranted = false)))
  }

  @Test fun appNotVisible_isNotAllowed() {
    assertEquals(StartDecision.NOT_ALLOWED, SetStartGate.decide(ok.copy(appVisible = false)))
  }

  @Test fun invalidConfig_isNotAllowed_beforeAnythingElse() {
    assertEquals(StartDecision.NOT_ALLOWED, SetStartGate.decide(ok.copy(configValid = false, hasAssociation = false)))
  }

  // Security review of #381, F4: the set's API base gets the offer token, so it follows configure's rule.
  @Test fun anHttpApiBaseInARelease_isAnInvalidConfig_soNotAllowed() {
    assertFalse(SetStartGate.configValid(textsOk = true, setId = "s1", apiBase = "http://api.example.com", debug = false))
    assertEquals(StartDecision.NOT_ALLOWED, SetStartGate.decide(ok.copy(configValid = false)))
    assertTrue(SetStartGate.configValid(textsOk = true, setId = "s1", apiBase = "https://api.example.com", debug = false))
    assertTrue(SetStartGate.configValid(textsOk = true, setId = "s1", apiBase = "http://10.0.2.2:3000", debug = true))
    assertFalse(SetStartGate.configValid(textsOk = false, setId = "s1", apiBase = "https://api.example.com", debug = false))
    assertFalse(SetStartGate.configValid(textsOk = true, setId = "", apiBase = "https://api.example.com", debug = false))
    assertFalse(SetStartGate.configValid(textsOk = true, setId = "s1", apiBase = null, debug = false))
  }

  @Test fun wireValues_areTheFacadesStartResults() {
    assertEquals("started", StartDecision.START.wire)
    assertEquals("not_allowed", StartDecision.NOT_ALLOWED.wire)
    assertEquals("no_strap", StartDecision.NO_STRAP.wire)
  }
}

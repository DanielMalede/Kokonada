package com.kokonadahealth.background

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider
import com.kokonadahealth.net.ConnectivityModule
import com.kokonadahealth.outbox.OutboxModule
import com.kokonadahealth.power.PowerModule
import com.kokonadahealth.security.AppLockModule
import com.kokonadahealth.security.SecureModule
import com.kokonadahealth.share.ShareModule
import com.kokonadahealth.strap.StrapModule

/**
 * The five track-5 modules (docs/contracts/native.md N-01 to N-05) and the share module, registered in MainApplication. Legacy
 * (non-Turbo) modules, served on the new architecture through its interop layer; created on first use.
 */
class KokonadaNativePackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? = when (name) {
    BackgroundModule.NAME -> BackgroundModule(reactContext)
    OutboxModule.NAME -> OutboxModule(reactContext)
    SecureModule.NAME -> SecureModule(reactContext)
    AppLockModule.NAME -> AppLockModule(reactContext)
    StrapModule.NAME -> StrapModule(reactContext)
    ShareModule.NAME -> ShareModule(reactContext)
    ConnectivityModule.NAME -> ConnectivityModule(reactContext)
    PowerModule.NAME -> PowerModule(reactContext)
    else -> null
  }

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    listOf(BackgroundModule.NAME, OutboxModule.NAME, SecureModule.NAME, AppLockModule.NAME, StrapModule.NAME, ShareModule.NAME,
      ConnectivityModule.NAME, PowerModule.NAME).associateWith { name ->
      ReactModuleInfo(name, name, canOverrideExistingModule = false, needsEagerInit = false, isCxxModule = false, isTurboModule = false)
    }
  }
}

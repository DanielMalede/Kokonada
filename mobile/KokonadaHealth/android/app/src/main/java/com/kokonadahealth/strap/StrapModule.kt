package com.kokonadahealth.strap

import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothDevice
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.companion.AssociationInfo
import android.companion.AssociationRequest
import android.companion.BluetoothLeDeviceFilter
import android.companion.CompanionDeviceManager
import android.content.Context
import android.content.Intent
import android.content.IntentSender
import android.content.pm.PackageManager
import android.os.Build
import android.os.ParcelUuid
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap

/**
 * N-05 for JS ("KokonadaStrap", src/native/strap.ts): the CompanionDeviceManager picker, filtered on the Heart
 * Rate Service 0x180D, so any Bluetooth heart-rate device is a strap (DEC-211; MB-020). The association binds the
 * strap the BLE feed may connect to (R-08); it grants no runtime permission, so the connectedDevice service (N-01)
 * also needs BLUETOOTH_CONNECT granted on API 31+ (compliance review of #381, C1). API 33+ uses AssociationInfo ids;
 * below, StrapRegistry gives each MAC address a stable number.
 */
class StrapModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private var pending: Promise? = null

  private val results = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_PICKER) return
      if (resultCode != Activity.RESULT_OK) return settle(null)
      if (Build.VERSION.SDK_INT >= 33) {
        val info = data?.getParcelableExtra(CompanionDeviceManager.EXTRA_ASSOCIATION, AssociationInfo::class.java)
        if (info != null) settle(of(info)) // else onAssociationCreated settles it
        return
      }
      @Suppress("DEPRECATION")
      val device: BluetoothDevice? = when (val found = data?.getParcelableExtra<android.os.Parcelable>(CompanionDeviceManager.EXTRA_DEVICE)) {
        is ScanResult -> found.device
        is BluetoothDevice -> found
        else -> null
      }
      settle(device?.let { d -> registry().let { r -> val id = r.idFor(d.address); save(r); row(id, d.address, nameOf(d)) } })
    }
  }

  init { ctx.addActivityEventListener(results) }

  /** RA-B11: the listener and an open picker's promise must not outlive the module. */
  override fun invalidate() {
    ctx.removeActivityEventListener(results)
    settle(null)
    super.invalidate()
  }

  override fun getName() = NAME

  private fun cdm(): CompanionDeviceManager? =
    if (!ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_COMPANION_DEVICE_SETUP)) null
    else ctx.getSystemService(CompanionDeviceManager::class.java)

  @ReactMethod
  fun associate(promise: Promise) {
    val cdm = cdm() ?: return promise.resolve(cancelled())
    val activity = ctx.currentActivity ?: return promise.resolve(cancelled())
    if (pending != null) return promise.resolve(cancelled())
    pending = promise
    val filter = BluetoothLeDeviceFilter.Builder()
      .setScanFilter(ScanFilter.Builder().setServiceUuid(ParcelUuid.fromString(StrapRegistry.HR_SERVICE_UUID)).build())
      .build()
    val request = AssociationRequest.Builder().addDeviceFilter(filter).setSingleDevice(false).build()
    val launch = { sender: IntentSender ->
      try { activity.startIntentSenderForResult(sender, REQ_PICKER, null, 0, 0, 0) } catch (e: Exception) { settle(null) }
    }
    try {
      if (Build.VERSION.SDK_INT >= 33) {
        cdm.associate(request, ContextCompat.getMainExecutor(ctx), object : CompanionDeviceManager.Callback() {
          override fun onAssociationPending(intentSender: IntentSender) = launch(intentSender)
          override fun onAssociationCreated(associationInfo: AssociationInfo) = settle(of(associationInfo))
          override fun onFailure(error: CharSequence?) = settle(null)
        })
      } else {
        @Suppress("DEPRECATION")
        cdm.associate(request, object : CompanionDeviceManager.Callback() {
          @Deprecated("API 26-32 path")
          override fun onDeviceFound(intentSender: IntentSender) = launch(intentSender)
          override fun onFailure(error: CharSequence?) = settle(null)
        }, null)
      }
    } catch (e: RuntimeException) {
      settle(null)
    }
  }

  @ReactMethod
  fun associations(promise: Promise) {
    val out = Arguments.createArray()
    for (row in list(ctx)) out.pushMap(row)
    promise.resolve(out)
  }

  /**
   * RA-B11: true when the strap is no longer associated, false when it still is (or the picker is not there at all): the
   * app must not say a strap was forgotten while the phone still holds the association and may still connect to it.
   */
  @ReactMethod
  fun disassociate(associationId: Double, promise: Promise) {
    val cdm = cdm() ?: return promise.resolve(false)
    val id = associationId.toInt()
    try {
      if (Build.VERSION.SDK_INT >= 33) cdm.disassociate(id)
      else {
        val r = registry()
        @Suppress("DEPRECATION")
        r.addressOf(id)?.let { cdm.disassociate(it) }
        r.forget(id)
        save(r)
      }
    } catch (_: RuntimeException) { /* the list below says whether it is gone */ }
    promise.resolve(list(ctx).none { it.getInt("associationId") == id })
  }

  private fun settle(row: WritableMap?) {
    val p = pending ?: return
    pending = null
    p.resolve(row ?: cancelled())
  }

  private fun cancelled() = Arguments.createMap().apply { putBoolean("cancelled", true) }

  @SuppressLint("MissingPermission")
  private fun nameOf(d: BluetoothDevice): String = runCatching { d.name }.getOrNull() ?: ""

  private fun registry() = StrapRegistry.parse(prefs(ctx).getString(KEY_REGISTRY, null))
  private fun save(r: StrapRegistry) = prefs(ctx).edit().putString(KEY_REGISTRY, r.serialize()).apply()

  companion object {
    const val NAME = "KokonadaStrap"
    private const val REQ_PICKER = 0x5354
    private const val KEY_REGISTRY = "registry"

    private fun prefs(c: Context) = c.getSharedPreferences("kokonada.strap", Context.MODE_PRIVATE)

    private fun row(id: Int, address: String, name: String) = Arguments.createMap().apply {
      putInt("associationId", id); putString("address", address.uppercase()); putString("name", name)
    }

    private fun of(info: AssociationInfo): WritableMap? {
      if (Build.VERSION.SDK_INT < 33) return null
      val mac = info.deviceMacAddress?.toString() ?: return null
      return row(info.id, mac, info.displayName?.toString() ?: "")
    }

    /** The current associations, as JS sees them. */
    fun list(c: Context): List<WritableMap> {
      if (!c.packageManager.hasSystemFeature(PackageManager.FEATURE_COMPANION_DEVICE_SETUP)) return emptyList()
      val cdm = c.getSystemService(CompanionDeviceManager::class.java) ?: return emptyList()
      return runCatching {
        if (Build.VERSION.SDK_INT >= 33) cdm.myAssociations.mapNotNull { of(it) }
        else {
          @Suppress("DEPRECATION")
          val macs = cdm.associations
          val r = StrapRegistry.parse(prefs(c).getString(KEY_REGISTRY, null))
          r.retain(macs)
          val rows = macs.map { row(r.idFor(it), it, "") }
          prefs(c).edit().putString(KEY_REGISTRY, r.serialize()).apply()
          rows
        }
      }.getOrDefault(emptyList())
    }

    /** The associated straps' MAC addresses (upper case), for the service's link watch (C2). */
    fun addresses(c: Context): List<String> {
      if (!c.packageManager.hasSystemFeature(PackageManager.FEATURE_COMPANION_DEVICE_SETUP)) return emptyList()
      val cdm = c.getSystemService(CompanionDeviceManager::class.java) ?: return emptyList()
      return runCatching {
        if (Build.VERSION.SDK_INT >= 33) cdm.myAssociations.mapNotNull { it.deviceMacAddress?.toString()?.uppercase() }
        else @Suppress("DEPRECATION") cdm.associations.map { it.uppercase() }
      }.getOrDefault(emptyList())
    }

    fun hasAssociation(c: Context): Boolean {
      if (!c.packageManager.hasSystemFeature(PackageManager.FEATURE_COMPANION_DEVICE_SETUP)) return false
      val cdm = c.getSystemService(CompanionDeviceManager::class.java) ?: return false
      return runCatching {
        if (Build.VERSION.SDK_INT >= 33) cdm.myAssociations.isNotEmpty()
        else @Suppress("DEPRECATION") cdm.associations.isNotEmpty()
      }.getOrDefault(false)
    }
  }
}

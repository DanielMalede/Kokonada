package com.kokonadahealth.background

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.kokonadahealth.R
import com.kokonadahealth.outbox.JdkHttp
import com.kokonadahealth.strap.StrapModule
import java.util.concurrent.Executors

/**
 * N-01: the set's foreground service, type connectedDevice (ADR-0022 §1). It keeps the process in the
 * foreground while a set plays with a strap, so the BLE feed (react-native-ble-plx in JS, OPEN-10) keeps
 * running with the screen off; it owns the ongoing notification and its actions, and reports offers shown on
 * the notification or the lock screen over H-20 (the native layer is the only reporter for those surfaces).
 * Started only from the visible app (BackgroundModule.startSetService); never restarted by the system. It runs
 * only while needed (Play's foreground-service policy, compliance review of #381, C2): a pause stops it
 * (BackgroundModule), and so does the associated strap's link staying down past [StrapLink.GRACE_MS], or never
 * coming up within [StrapLink.START_GRACE_MS] of the start (RA-18), read from the strap's real GATT state when the
 * grace ends. While it runs it holds the set's headless JS task ([SetJsTask], MB-720), so JS timers keep running with
 * the screen off; the task ends with the service, whichever way that ends.
 */
class SetService : Service() {
  private val io = Executors.newSingleThreadExecutor()

  private val screen = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { reportIfShown() }
  }

  private val main = Handler(Looper.getMainLooper())
  private val link = StrapLink()
  private val stopper = ServiceStopper { startId -> stopSelfResult(startId) }
  private val jsTask = SetJsTask.create()

  /**
   * The strap's link (C2): BluetoothDevice's ACL broadcasts, for the associated addresses only. Exported (MB-721):
   * the Bluetooth process is not the system uid, and Android gives an unexported receiver only the system's, root's
   * and our own broadcasts. Both actions are protected, so no other app can send them; anything else is dropped here.
   */
  private val strap = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
      val action = i.action
      if (action != BluetoothDevice.ACTION_ACL_CONNECTED && action != BluetoothDevice.ACTION_ACL_DISCONNECTED) return
      if (!SetState.running) return
      val address = deviceOf(i)?.address
      val associated = StrapModule.addresses(c)
      when (action) {
        BluetoothDevice.ACTION_ACL_CONNECTED -> {
          link.connected(address, associated)
          val back = NotificationPlanner.afterStrapBack(SetState.notif)
          if (back != SetState.notif) { SetState.notif = back; refresh() }
        }
        BluetoothDevice.ACTION_ACL_DISCONNECTED -> link.disconnected(address, associated, SystemClock.elapsedRealtime())?.let { token ->
          // The grace is running: the line says the set goes on as it was built, until the strap is back or the service stops.
          SetState.notif = NotificationPlanner.afterStrapLost()
          SetState.waitingForScreen = null
          refresh()
          main.postDelayed({
            if (SetState.running && link.shouldStop(token, SystemClock.elapsedRealtime(), gattConnected(address!!))) {
              finish(link.stopReason())
            }
          }, link.delayMs(SystemClock.elapsedRealtime()))
        }
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    NotificationChannels.ensure(this)
    val filter = IntentFilter(Intent.ACTION_SCREEN_ON).apply { addAction(Intent.ACTION_USER_PRESENT) }
    ContextCompat.registerReceiver(this, screen, filter, ContextCompat.RECEIVER_NOT_EXPORTED)
    val acl = IntentFilter(BluetoothDevice.ACTION_ACL_DISCONNECTED).apply { addAction(BluetoothDevice.ACTION_ACL_CONNECTED) }
    ContextCompat.registerReceiver(this, strap, acl, ContextCompat.RECEIVER_EXPORTED)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    stopper.noteStart(startId)
    when (intent?.action) {
      ACTION_START -> {
        val attempt = intent.getLongExtra(EXTRA_ATTEMPT, -1L)
        if (!enterForeground(startId)) {
          SetState.start.settle(attempt, StartDecision.NOT_ALLOWED.wire)
          return START_NOT_STICKY
        }
        // JS was already told it did not start (the timeout, a pause or a teardown): it must not run.
        if (SetState.start.settle(attempt, StartDecision.START.wire) == Settle.LATE) {
          finish(StartDecision.NOT_ALLOWED.wire, startId)
          return START_NOT_STICKY
        }
        armStrapGrace()
        jsTask.hold(NativeEvents.activeContext())
      }
      // RA-19: a command that reaches a stopped service (a stale intent after a stop) must not leave it lingering.
      ACTION_REFRESH -> if (SetState.running) refresh() else stopper.stop(startId)
      ACTION_OFFER_POSTED -> if (SetState.running) { refresh(); reportIfShown() } else stopper.stop(startId)
      ACTION_STOP -> { finish(intent.getStringExtra(EXTRA_REASON) ?: "user", startId); return START_NOT_STICKY }
    }
    return START_NOT_STICKY
  }

  private fun enterForeground(startId: Int): Boolean = try {
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE else 0
    ServiceCompat.startForeground(this, NOTIFICATION_ID, build(), type)
    SetState.running = true
    true
  } catch (e: RuntimeException) {
    // Android 12+ refuses a background start; Android 14 refuses connectedDevice without BLUETOOTH_CONNECT granted.
    SetState.running = false
    jsTask.release()
    NativeEvents.emit("serviceStopped", mapOf("reason" to "not_allowed"))
    stopper.stop(startId) // RA-1: a START queued behind this one must still reach startForeground
    false
  }

  /**
   * RA-6: the strap-loss grace starts with the service. A strap that never connected sends no ACL_DISCONNECTED,
   * so without this nothing would ever end a service whose strap is not there. A GATT link up for any associated
   * address means the strap is there; its ACL_CONNECTED clears the grace.
   */
  private fun armStrapGrace() {
    val associated = StrapModule.addresses(this)
    val connected = associated.any { gattConnected(it) }
    val token = link.armed(SystemClock.elapsedRealtime(), associated.isNotEmpty(), connected) ?: return
    main.postDelayed({
      if (SetState.running && link.shouldStop(token, SystemClock.elapsedRealtime(), associated.any { gattConnected(it) })) {
        finish(link.stopReason())
      }
    }, link.delayMs(SystemClock.elapsedRealtime()))
  }

  private fun refresh() {
    if (!SetState.running) return // MB-723: nothing goes up again for a service that stopped
    if (androidx.core.app.ActivityCompat.checkSelfPermission(this, android.Manifest.permission.POST_NOTIFICATIONS) ==
      android.content.pm.PackageManager.PERMISSION_GRANTED || Build.VERSION.SDK_INT < 33) {
      runCatching { NotificationManagerCompat.from(this).notify(NOTIFICATION_ID, build()) }
    }
  }

  private fun build(): Notification {
    val texts = SetState.texts
    val plan = if (texts == null) null else NotificationPlanner.plan(texts, SetState.notif, SetState.appLockOn)
    val setId = SetState.setId ?: ""
    val b = NotificationCompat.Builder(this, NotificationChannels.BG_TUNING)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle(plan?.title ?: "")
      .setContentText(plan?.text ?: "")
      .setStyle(NotificationCompat.BigTextStyle().bigText(plan?.text ?: ""))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setDeleteIntent(actionIntent(OfferActions.STOP_OFFERS, setId, null))
    // A tap, and "לפתוח", open the app on the set (LaunchTarget.PLAYING); the app's own lock still comes first.
    val open = openIntent(LaunchTarget.PLAYING, OfferActions.requestCode(OfferActions.OPEN, null))
    open?.let { b.setContentIntent(it) }
    for (a in plan?.actions.orEmpty()) {
      val intent = if (a.action == OfferActions.OPEN) open else actionIntent(a.action, setId, plan?.offerId)
      if (intent != null) b.addAction(0, a.label, intent)
    }
    return b.build()
  }

  private fun openIntent(target: String, requestCode: Int): PendingIntent? =
    LaunchTarget.pendingIntent(this, target, requestCode)

  private fun actionIntent(action: String, setId: String, offerId: String?): PendingIntent {
    val i = Intent(this, OfferActionReceiver::class.java).setAction(action)
    for ((k, v) in OfferActions.extras(setId, offerId)) i.putExtra(k, v)
    return PendingIntent.getBroadcast(this, OfferActions.requestCode(action, offerId), i, OfferActions.pendingIntentFlags())
  }

  /** H-20 for the current offer, when the visibility rule says it is seen now. */
  private fun reportIfShown() {
    val offerId = SetState.currentOfferId() ?: return
    when (val v = OfferVisibility.decide(visibilityNow(this))) {
      is Visibility.Shown -> {
        if (SetState.waitingForScreen != null && SetState.waitingForScreen != offerId) return
        SetState.waitingForScreen = null
        report(offerId, v.surface)
      }
      Visibility.WaitForScreen -> SetState.waitingForScreen = offerId
      Visibility.Never -> SetState.waitingForScreen = null
    }
  }

  private fun report(offerId: String, surface: Surface) {
    val setId = SetState.setId ?: return
    val token = SetState.offerToken ?: return
    val base = SetState.apiBase ?: return
    io.execute {
      val r = JdkHttp.execute(OfferHttp.shown(base, setId, offerId, surface, token))
      when {
        r.status in 200..299 -> NativeEvents.emit("offerShown", mapOf("offerId" to offerId, "surface" to surface.wire))
        // On the main thread, where the service stops: a stop that came first wins (MB-723).
        else -> main.post {
          OfferOutcome.afterShown(r.status, SetState.running, SetState.notif, offerId)?.let { SetState.notif = it; refresh() }
        }
      }
    }
  }

  /** RA-1: stops through [stopper] (stopSelfResult), by the handled command's start id, or the latest for the timer. */
  private fun finish(reason: String, startId: Int? = null) {
    // RA-19: JS hears serviceStopped once, and only for a service that was running; the stop itself always goes out.
    val wasRunning = SetState.running
    SetState.running = false
    jsTask.release()
    if (wasRunning) {
      ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
      NotificationManagerCompat.from(this).cancel(NOTIFICATION_ID)
      NativeEvents.emit("serviceStopped", mapOf("reason" to reason))
    }
    if (startId == null) stopper.stop() else stopper.stop(startId)
  }

  /** The strap's GATT link right now; false when it cannot be read (no adapter, BLUETOOTH_CONNECT revoked). */
  @SuppressLint("MissingPermission") // BLUETOOTH_CONNECT is checked on the first line
  private fun gattConnected(address: String): Boolean = runCatching {
    if (Build.VERSION.SDK_INT >= 31 && ContextCompat.checkSelfPermission(this, android.Manifest.permission.BLUETOOTH_CONNECT) !=
      android.content.pm.PackageManager.PERMISSION_GRANTED) return false
    val bm = getSystemService(BluetoothManager::class.java) ?: return false
    val device = bm.adapter?.getRemoteDevice(address) ?: return false
    bm.getConnectionState(device, BluetoothProfile.GATT) == BluetoothProfile.STATE_CONNECTED
  }.getOrDefault(false)

  override fun onDestroy() {
    jsTask.release()
    main.removeCallbacksAndMessages(null)
    runCatching { unregisterReceiver(strap) }
    runCatching { unregisterReceiver(screen) }
    io.shutdown()
    // RA-14: destroyed while still running (not through finish): JS must hear that the feed's holder is gone.
    SetLifetime.onDestroyed(SetState.running)?.let { NativeEvents.emit("serviceStopped", mapOf("reason" to it)) }
    SetState.running = false
    super.onDestroy()
  }

  companion object {
    const val NOTIFICATION_ID = 0x5e7
    const val ACTION_START = "com.kokonadahealth.set.START"
    const val ACTION_REFRESH = "com.kokonadahealth.set.REFRESH"
    const val ACTION_OFFER_POSTED = "com.kokonadahealth.set.OFFER_POSTED"
    const val ACTION_STOP = "com.kokonadahealth.set.STOP"
    const val EXTRA_REASON = "reason"
    const val EXTRA_ATTEMPT = "attempt"

    private fun deviceOf(i: Intent): BluetoothDevice? =
      if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE, BluetoothDevice::class.java)
      else @Suppress("DEPRECATION") i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)

    fun visibilityNow(c: Context): VisibilityInput {
      val (enabled, blocked) = NotificationChannels.state(c)
      val power = c.getSystemService(PowerManager::class.java)
      val keyguard = c.getSystemService(KeyguardManager::class.java)
      val permitted = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(c, android.Manifest.permission.POST_NOTIFICATIONS) == android.content.pm.PackageManager.PERMISSION_GRANTED
      return VisibilityInput(
        notificationsEnabled = enabled && permitted,
        channelBlocked = blocked,
        interactive = power?.isInteractive == true,
        keyguardLocked = keyguard?.isKeyguardLocked == true,
        serviceRunning = SetState.running && SetState.playing,
        offersStopped = SetState.offersStopped,
        appLockOn = SetState.appLockOn,
      )
    }

    fun command(c: Context, action: String, reason: String? = null) {
      val i = Intent(c, SetService::class.java).setAction(action)
      if (reason != null) i.putExtra(EXTRA_REASON, reason)
      runCatching { c.startService(i) }
    }
  }
}

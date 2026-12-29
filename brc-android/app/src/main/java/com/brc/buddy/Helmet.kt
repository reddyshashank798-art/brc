package com.brc.buddy

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.util.Log

/** The places the ride's sound can go. The test copies put a pretend helmet here. */
internal interface Out {
    fun all(): List<Int>
    /** where it goes now, 0 if Android decides */
    fun now(): Int
    /** again: let go of the helmet first. Android 12 and 13 ignore a second request for the same helmet, also when its voice link is closed */
    fun use(type: Int, again: Boolean)
    fun off()
}

internal val HEAD = listOf(AudioDeviceInfo.TYPE_BLUETOOTH_SCO, 26 /* BLE headset */, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES)
private val AIR = HEAD.take(2)

internal class PhoneOut(private val c: Context, private val am: AudioManager, private val moved: () -> Unit) : Out {
    @Volatile private var open = false // what Android last said about the voice link to the helmet
    private val state = object : BroadcastReceiver() { override fun onReceive(x: Context?, i: Intent?) { open = i?.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1) == AudioManager.SCO_AUDIO_STATE_CONNECTED; moved() } }
    private var said: Any? = null; private var on = false
    fun listen() { if (on) return; on = true
        val f = IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED); if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(state, f, Context.RECEIVER_NOT_EXPORTED) else c.registerReceiver(state, f)
        if (Build.VERSION.SDK_INT >= 31) said = AudioManager.OnCommunicationDeviceChangedListener { moved() }.also { am.addOnCommunicationDeviceChangedListener(c.mainExecutor, it) } }
    fun quiet() { if (!on) return; on = false; try { c.unregisterReceiver(state); if (Build.VERSION.SDK_INT >= 31) (said as? AudioManager.OnCommunicationDeviceChangedListener)?.let { am.removeOnCommunicationDeviceChangedListener(it) } } catch (e: Exception) { Log.w("BRC", "quiet", e) }; said = null; open = false }
    /** A second opinion: the link is open and the microphone that is used is the helmet's. A phone that names the wrong place must not make BRC call a helmet that works fine */
    private fun mic() = open && am.activeRecordingConfigurations.any { it.audioDevice?.type in AIR }
    override fun all() = if (Build.VERSION.SDK_INT >= 31) am.availableCommunicationDevices.map { it.type } else am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).map { it.type }
    @Suppress("DEPRECATION") override fun now(): Int { val d = if (Build.VERSION.SDK_INT >= 31) am.communicationDevice?.type ?: 0 else if (open) AudioDeviceInfo.TYPE_BLUETOOTH_SCO else if (am.isSpeakerphoneOn) AudioDeviceInfo.TYPE_BUILTIN_SPEAKER else 0; return if (d !in AIR && mic()) AIR.firstOrNull { it in all() } ?: d else d }
    override fun use(type: Int, again: Boolean) {
        if (Build.VERSION.SDK_INT >= 31) { if (again) am.clearCommunicationDevice(); am.availableCommunicationDevices.firstOrNull { it.type == type }?.let { am.setCommunicationDevice(it) } }
        else @Suppress("DEPRECATION") { val bt = type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO; if (!bt || again) { am.isBluetoothScoOn = false; am.stopBluetoothSco() }; if (bt) { am.startBluetoothSco(); am.isBluetoothScoOn = true }; am.isSpeakerphoneOn = type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
    }
    override fun off() { if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice() else @Suppress("DEPRECATION") { am.isBluetoothScoOn = false; am.stopBluetoothSco(); am.isSpeakerphoneOn = false } }
}

/**
 * Keeps the ride in the helmet. For a helmet the ride is a call, so its play and pause button can hang up: the voice link closes, the helmet stays
 * connected, and Android plays everything on the phone until somebody asks for the helmet again. This asks, quickly at first and then more slowly.
 */
internal class Helmet(private val out: () -> Out, private val clock: () -> Long, private val note: (String) -> Unit = {}, private val tell: (Boolean) -> Unit) {
    private var open = false; private var openAt = 0L; private var lostAt = 0L; private var askAt = 0L; private var asks = 0; private var drops = 0; private var told = false; private var last = 0
    private fun want(speaker: Boolean): Int { val l = out().all(); return (if (speaker) null else HEAD.firstOrNull { it in l }) ?: AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
    private fun ask(w: Int, again: Boolean) { askAt = clock(); asks++; last = w; try { out().use(w, again) } catch (e: Exception) { Log.w("BRC", "route", e) } }
    /** Is there a Bluetooth helmet to use, and is the ride in it now? */
    fun wireless(speaker: Boolean) = want(speaker) in AIR
    fun there() = out().now() in AIR
    fun reset() { open = false; openAt = 0; lostAt = 0; askAt = 0; asks = 0; drops = 0; told = false; last = 0 }

    /** Something was connected or taken away, a setting changed, or a phone call ended. */
    fun route(speaker: Boolean) { val w = want(speaker); val again = w in AIR && w == last
        if (w in AIR && out().now() == w) { last = w; return look(speaker) }
        if (again && asks > 0 && clock() - askAt < ASK[0]) return // it is just being connected
        asks = 0; drops = 0; open = false; ask(w, again) }

    /** Once a second in a ride, and at once when Android moves the sound. */
    fun look(speaker: Boolean) {
        val w = want(speaker); val t = clock(); if (w !in AIR) { open = false; lostAt = 0; return } // a cable and the phone's own speaker cannot hang up
        if (out().now() == w) { if (!open) { open = true; openAt = t; note(if (askAt > 0 && asks > 0) "Sound is in the helmet, after %.1f seconds".format(java.util.Locale.US, (t - askAt) / 1000.0) else "Sound is in the helmet") }; lostAt = 0; asks = 0; if (told) { told = false; tell(true) }; return }
        if (open) { note("The helmet closed the voice link"); open = false; lostAt = t; asks = 0; drops = if (t - openAt > 5000) 0 else drops + 1 } // it was fine and just closed
        val due = if (asks == 0) maxOf(lostAt, askAt) + DROP[minOf(drops, DROP.size - 1)] else askAt + ASK[minOf(asks, ASK.size) - 1]
        if (t < due) return
        note("BRC asked for the helmet again"); ask(w, true); if (asks == 4 && !told) { told = true; tell(false) }
    }
    companion object {
        /** wait after the link closed: short, also for a rider who presses the button a few times. Longer only if it keeps closing right after it opened */
        val DROP = longArrayOf(700, 700, 700, 1500, 3000, 5000, 10000, 20000)
        /** wait for an answer before asking again: some helmets need a few seconds */
        val ASK = longArrayOf(4000, 8000, 15000, 30000, 60000)
    }
}

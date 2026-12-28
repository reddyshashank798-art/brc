package com.brc.buddy

import android.telecom.Call
import android.telecom.CallAudioState
import android.telecom.InCallService

/** Only in test builds: plays the part of the car's call screen. Android hands it every call, and it can mute, hold and hang up like the buttons in a car. */
class CarScreen : InCallService() {
    companion object { @Volatile var on: CarScreen? = null
        fun tell(): String { val s = on ?: return "no screen"; return s.calls.joinToString(";") { c -> "${c.details.callerDisplayName}|${c.details.accountHandle?.componentName?.packageName}|state ${c.details.state}|self ${c.details.hasProperty(Call.Details.PROPERTY_SELF_MANAGED)}" }.ifEmpty { "no call" } + "|muted ${s.callAudioState?.isMuted}|way ${s.callAudioState?.route}" }
        @Suppress("DEPRECATION") fun press(b: String) { val s = on ?: return; val c = s.calls.firstOrNull(); when (b) { "mute" -> s.setMuted(true); "unmute" -> s.setMuted(false); "hangup" -> c?.disconnect(); "hold" -> c?.hold(); "unhold" -> c?.unhold(); "earpiece" -> s.setAudioRoute(CallAudioState.ROUTE_EARPIECE) } }
    }
    override fun onCreate() { super.onCreate(); on = this }
    override fun onDestroy() { on = null; super.onDestroy() }
}

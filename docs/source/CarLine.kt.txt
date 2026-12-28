package com.brc.buddy

import android.content.ComponentName
import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.telecom.CallAudioState
import android.telecom.Connection
import android.telecom.ConnectionRequest
import android.telecom.ConnectionService
import android.telecom.DisconnectCause
import android.telecom.PhoneAccount
import android.telecom.PhoneAccountHandle
import android.telecom.TelecomManager
import android.util.Log

/**
 * For somebody who follows the group in a car. The ride becomes a phone call for Android, so the car treats it like one:
 * its own microphone and speakers, its mute and hang-up buttons, and the call screen of Android Auto. It also works in cars that only have Bluetooth.
 * Riders on bikes do not use this.
 */
class CarLine : ConnectionService() {
    override fun onCreateOutgoingConnection(h: PhoneAccountHandle?, r: ConnectionRequest?): Connection = Line(r?.extras?.getString("name") ?: "BRC").also { Ride.lineOpen(it) }
    override fun onCreateOutgoingConnectionFailed(h: PhoneAccountHandle?, r: ConnectionRequest?) { Log.w("BRC", "car line refused"); Ride.lineOpen(null) }

    override fun onConnectionServiceFocusLost() { connectionServiceFocusReleased() }

    class Line(name: String) : Connection() {
        /** what the car can use now: Bluetooth, a cable, the phone's own speaker */
        @Volatile var ways = 0; private set
        @Volatile var way = 0; private set
        init {
            connectionProperties = PROPERTY_SELF_MANAGED; audioModeIsVoip = true; connectionCapabilities = CAPABILITY_MUTE or CAPABILITY_HOLD or CAPABILITY_SUPPORT_HOLD
            setAddress(ADDRESS, TelecomManager.PRESENTATION_ALLOWED); setCallerDisplayName(name, TelecomManager.PRESENTATION_ALLOWED); setInitialized()
        }
        @Deprecated("") override fun onCallAudioStateChanged(s: CallAudioState) { val new = s.supportedRouteMask != ways; ways = s.supportedRouteMask; way = s.route; Ride.carSound(s.isMuted, new) }
        override fun onDisconnect() = Ride.carHangUp()
        override fun onAbort() = Ride.carHangUp()
        // a real phone call was answered: the ride makes room for it, and calls the car again afterwards
        override fun onHold() { setOnHold(); Ride.carHold() }
        override fun onUnhold() { setActive() }
        /** The car or a headset if there is one, else the loudspeaker: never the quiet earpiece. */
        @Suppress("DEPRECATION") fun route(speaker: Boolean) { val to = if (speaker) CallAudioState.ROUTE_SPEAKER else listOf(CallAudioState.ROUTE_BLUETOOTH, CallAudioState.ROUTE_WIRED_HEADSET, CallAudioState.ROUTE_SPEAKER).firstOrNull { ways and it != 0 } ?: return; if (to != way) setAudioRoute(to) }
        fun end() { setDisconnected(DisconnectCause(DisconnectCause.LOCAL)); destroy() }
    }

    companion object {
        private val ADDRESS: Uri = Uri.fromParts(PhoneAccount.SCHEME_SIP, "BRC", null)
        /** Asks Android for the call. The answer comes to Ride.lineOpen. */
        fun open(c: Context, name: String): Boolean = try {
            val tm = c.getSystemService(TelecomManager::class.java); val h = PhoneAccountHandle(ComponentName(c, CarLine::class.java), "ride")
            tm.registerPhoneAccount(PhoneAccount.builder(h, "BRC").setCapabilities(PhoneAccount.CAPABILITY_SELF_MANAGED).addSupportedUriScheme(PhoneAccount.SCHEME_SIP).build())
            val mine = Bundle().apply { putString("name", name) }
            tm.placeCall(ADDRESS, Bundle().apply { putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, h); putBundle(TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS, mine) }); true
        } catch (e: Exception) { Log.w("BRC", "car line $e"); false }
    }
}

package com.brc.buddy

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.util.Log

/** Finds where this phone is, with Android's own location service. It runs only during a ride, and only when the rider said yes. */
@SuppressLint("MissingPermission")
class Where(ctx: Context, private val h: Handler, private val got: (Location) -> Unit) {
    private val lm = ctx.getSystemService(LocationManager::class.java)
    private var best: Location? = null
    private val ear = object : LocationListener {
        override fun onLocationChanged(l: Location) {
            val b = best // a rough place from Wi-Fi or towers must not replace a fresh, exact one
            if (b != null && l.accuracy > b.accuracy * 2 + 20 && l.elapsedRealtimeNanos - b.elapsedRealtimeNanos < 12_000_000_000L) return
            best = l; got(l)
        }
        override fun onProviderEnabled(p: String) {}
        override fun onProviderDisabled(p: String) {}
        @Deprecated("") override fun onStatusChanged(p: String?, s: Int, b: Bundle?) {}
    }
    fun start() {
        val want = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER) + if (Build.VERSION.SDK_INT >= 31) listOf(LocationManager.FUSED_PROVIDER) else emptyList()
        for (p in lm.allProviders.filter { it in want }) try {
            lm.requestLocationUpdates(p, 2000L, 0f, ear, h.looper)
            lm.getLastKnownLocation(p)?.takeIf { android.os.SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos < 60_000_000_000L }?.let { ear.onLocationChanged(it) }
        } catch (e: Exception) { Log.w("BRC", "where $p", e) }
    }
    fun stop() = lm.removeUpdates(ear)

    companion object {
        fun allowed(c: Context) = listOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION).any { c.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
        fun switchedOn(c: Context) = c.getSystemService(LocationManager::class.java).let { l -> if (Build.VERSION.SDK_INT >= 28) l.isLocationEnabled else l.getProviders(true).any { it != LocationManager.PASSIVE_PROVIDER } }
    }
}

package com.brc.buddy

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.util.Log

/** Keeps the ride and the microphone running while the screen is off. */
class RideService : Service() {
    override fun onBind(i: Intent?) = null
    override fun onStartCommand(i: Intent?, f: Int, s: Int): Int {
        if (i?.action == "leave") { Ride.leave(); Ride.ui?.invoke(org.json.JSONObject().put("e", "left")); return START_NOT_STICKY }
        if (i?.action == "fine" || i?.action == "help") { if (i.action == "fine") Ride.fine() else Ride.help(false); if (!Ride.active) stopSelf(); return START_NOT_STICKY }
        val nm = getSystemService(NotificationManager::class.java); nm.createNotificationChannel(NotificationChannel("ride", "Ride in progress", NotificationManager.IMPORTANCE_LOW))
        val leave = PendingIntent.getService(this, 1, Intent(this, RideService::class.java).setAction("leave"), PendingIntent.FLAG_IMMUTABLE)
        val b = Notification.Builder(this, "ride").setSmallIcon(R.drawable.ic_note).setContentTitle("BRC ride is on").setContentText("Your group can talk with you. Tap to open.").setOngoing(true).setContentIntent(open(this))
        // in a car the ride is a phone call, so it looks like one
        if (Ride.car && Build.VERSION.SDK_INT >= 31) b.setStyle(Notification.CallStyle.forOngoingCall(android.app.Person.Builder().setName("BRC ride").setImportant(true).build(), leave)) else b.addAction(Notification.Action.Builder(null, "Leave ride", leave).build())
        val n = b.build()
        try { val place = Ride.share && Where.allowed(this)
            if (Build.VERSION.SDK_INT >= 30) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or (if (place) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0) or (if (Ride.car) ServiceInfo.FOREGROUND_SERVICE_TYPE_PHONE_CALL else 0)) else startForeground(1, n) } catch (e: Exception) { Log.e("BRC", "service", e); stopSelf() }
        return START_NOT_STICKY
    }
    companion object {
        private fun open(c: Context) = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        fun calm(c: Context, n: Int) = c.getSystemService(NotificationManager::class.java).cancel(n)
        private fun crash(c: Context, title: String, text: String, ask: Boolean) { val nm = c.getSystemService(NotificationManager::class.java); nm.createNotificationChannel(NotificationChannel("crash", "Crash check", NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null); lockscreenVisibility = Notification.VISIBILITY_PUBLIC })
            fun act(a: String, t: String, n: Int) = Notification.Action.Builder(null, t, PendingIntent.getService(c, n, Intent(c, RideService::class.java).setAction(a), PendingIntent.FLAG_IMMUTABLE)).build()
            val b = Notification.Builder(c, "crash").setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(text).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(open(c))
            if (ask) b.setOngoing(true).setFullScreenIntent(open(c), true).addAction(act("fine", "I’m OK", 2)).addAction(act("help", "Get help now", 3)) else b.setAutoCancel(true); nm.notify(3, b.build()) }
        /** Opens BRC over the lock screen, with buttons on the notification too. */
        fun ask(c: Context, test: Boolean) = crash(c, if (test) "Are you OK? (test)" else "Are you OK?", if (test) "Only a test. Nothing is sent." else "It looks like you fell. Your group gets a mayday in 30 seconds.", true)
        fun sent(c: Context) = crash(c, "Mayday sent", "Your group has been alerted. Tap to open BRC.", false)
        fun alarm(c: Context, who: String, fell: Boolean) { val nm = c.getSystemService(NotificationManager::class.java); nm.createNotificationChannel(NotificationChannel("mayday", "Mayday", NotificationManager.IMPORTANCE_HIGH)); nm.notify(2, Notification.Builder(c, "mayday").setSmallIcon(R.drawable.ic_note).setContentTitle("Mayday from $who").setContentText(if (fell) "$who may have crashed. Tap to open BRC." else "$who needs help. Tap to open BRC.").setCategory(Notification.CATEGORY_ALARM).setAutoCancel(true).setContentIntent(open(c)).build()) }
    }
}

package com.brc.buddy

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.util.Log

/**
 * The voice assistant button on a helmet. Android opens the assistant for it, and BRC may stand in for that, only while the rider has chosen Music first:
 * in a ride the button opens and closes the microphone, and at any other time the press goes on to the phone's own assistant. It has no screen.
 */
class TalkButton : Activity() {
    override fun onCreate(b: Bundle?) { super.onCreate(b); try { Ride.init(this); if (!Ride.talkKey()) pass() } catch (e: Exception) { Log.w("BRC", "talk button $e") }; finish() }
    @Suppress("DEPRECATION") private fun pass() { val i = Intent(Intent.ACTION_VOICE_COMMAND); val to = packageManager.queryIntentActivities(i, 0).firstOrNull { it.activityInfo.packageName != packageName } ?: return
        startActivity(i.setClassName(to.activityInfo.packageName, to.activityInfo.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    companion object { fun use(c: Context, yes: Boolean) = c.packageManager.setComponentEnabledSetting(ComponentName(c, TalkButton::class.java), if (yes) PackageManager.COMPONENT_ENABLED_STATE_ENABLED else PackageManager.COMPONENT_ENABLED_STATE_DEFAULT, PackageManager.DONT_KILL_APP) }
}

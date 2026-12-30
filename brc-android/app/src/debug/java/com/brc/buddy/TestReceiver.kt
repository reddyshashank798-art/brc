package com.brc.buddy

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import kotlin.math.*

/** Only in test builds: lets the test script run a line in the page, hum a tone instead of the microphone, and measure which tones arrive. */
class TestReceiver : BroadcastReceiver() {
    companion object { private val buf = ShortArray(960000); private var n = 0; private var rate = 48000; private var other: android.media.AudioRecord? = null }
    override fun onReceive(c: Context, i: Intent) {
        i.getStringExtra("over")?.let { f -> val w = java.io.File(java.io.File(c.filesDir, "lab"), f).readBytes(); Ride.voiceOver = ShortArray((w.size - 44) / 2) { k -> ((w[44 + 2 * k].toInt() and 255) or (w[45 + 2 * k].toInt() shl 8)).toShort() } }
        i.getStringExtra("hum")?.let { Ride.hum = it.toInt(); Ride.heard = { s, r -> synchronized(buf) { rate = r; for (v in s) { buf[n % buf.size] = v; n++ } } } }
        val tag = i.getStringExtra("tag") ?: "x"
        i.getStringExtra("lab")?.let { a -> val v = a.split(","); Thread { Log.i("BRCT", "$tag ${CrashLab.run(v[0].toLong(), v[1].toInt(), v[2].toDouble())}") }.start() }
        i.getStringExtra("cams")?.let { a -> val v = a.split(","); Thread { val f = java.io.File(java.io.File(c.filesDir, "lab"), "roads.json"); try { CamLab.run(f, v[0].toInt(), v[1].toLong()).trim().lines().forEachIndexed { k, l -> Log.i("BRCT", "$tag-$k $l") }; Log.i("BRCT", "$tag done") } catch (e: Throwable) { Log.i("BRCT", "$tag ERROR $e ${e.stackTrace.take(4)}") } }.start() }
        i.getStringExtra("voice")?.let { a -> val v = a.split(";"); val d = java.io.File(c.filesDir, "lab"); Thread { Log.i("BRCT", tag + " " + try { (if (v[0] == "whole") { x: VoiceLab.Set, l: String, k: String, q: Double -> VoiceLab.whole(c, x, l, k, q) } else if (v[0] == "two") VoiceLab::two else if (v[0] == "text") VoiceLab::text else VoiceLab::run)(VoiceLab.Set(d, v[0], v[4].toFloat(), v[5].toFloat(), v[6].toInt(), v.getOrElse(7) { "4" }.toInt()), v[1], v[2], v[3].toDouble()) } catch (e: Throwable) { "ERROR $e" }) }.start() }
        // "Hear again": the lab, and what the last replay was made of: milliseconds, who, and how strong each tone is in it
        i.getStringExtra("again")?.let { x -> val v = x.split(","); val d = java.io.File(c.filesDir, "lab"); Thread { Log.i("BRCT", "$tag " + try { when (v[0]) { "rules" -> AgainLab.rules(); "noise" -> AgainLab.noise(v[1], v[2].toDouble(), v[3].toInt()); else -> AgainLab.run(d, v[1], v[2], v[3].toDouble(), v[4].toDouble()) } } catch (e: Throwable) { "ERROR $e ${e.stackTrace.take(3)}" }) }.start() }
        // the last 20 seconds that this copy really played, from the group
        i.getStringExtra("live")?.let { val o = synchronized(buf) { val m = min(n, buf.size); ByteArray(m * 2) { k -> (buf[(n - m + k / 2) % buf.size].toInt() shr (8 * (k % 2))).toByte() } }; java.io.File(c.filesDir, "live.raw").writeBytes(o); Log.i("BRCT", "$tag $rate") }
        i.getStringExtra("played")?.let { x -> val b = Ride.played; Log.i("BRCT", "$tag " + if (b == null) "null" else org.json.JSONObject().put("ms", b.ms).put("who", org.json.JSONArray(b.who.map { Ride.peers[it]?.n ?: it })).put("rate", b.rate).put("tones", org.json.JSONObject().apply { for (q in x.split(",").filter { it[0].isDigit() }) { var a = 0.0; var o = 0.0; for (k in b.pcm.indices) { val w = 2 * PI * q.toInt() * k / b.rate; a += b.pcm[k] * cos(w); o += b.pcm[k] * sin(w) }; put(q, (2 * hypot(a, o) / b.pcm.size).toInt()) } })); if (x == "wipe") Ride.played = null ; if (x == "wav" && b != null) java.io.File(c.filesDir, "played.raw").writeBytes(ByteArray(b.pcm.size * 2) { k -> (b.pcm[k / 2].toInt() shr (8 * (k % 2))).toByte() }) }
        i.getStringExtra("speak")?.let { f -> Thread { val w = java.io.File(java.io.File(c.filesDir, "lab"), f).readBytes(); val all = ByteArray(16000) + w.copyOfRange(44, w.size) + ByteArray(64000); val t0 = System.nanoTime(); var k = 0; while (k + 320 <= all.size) { Ride.hears(all.copyOfRange(k, k + 320), 16000); k += 320; val left = t0 + k / 320 * 10000000L - System.nanoTime(); if (left > 0) Thread.sleep(left / 1000000) } }.start() }
        i.getStringExtra("car")?.let { if (it != "look") CarScreen.press(it); Log.i("BRCT", "$tag ${CarScreen.tell()}") }
        // plays another calling app: opens the microphone the way such an app does
        i.getStringExtra("listen")?.let { if (it == "1") { @android.annotation.SuppressLint("MissingPermission") val r = android.media.AudioRecord(android.media.MediaRecorder.AudioSource.VOICE_COMMUNICATION, 16000, android.media.AudioFormat.CHANNEL_IN_MONO, android.media.AudioFormat.ENCODING_PCM_16BIT, 32000); r.startRecording(); other = r } else { other?.stop(); other?.release(); other = null } }
        // the pretend helmet: "new,<android 12 rules 1/0>,<ms to connect>", then button, refuse,<n>, gone, back, look, none
        i.getStringExtra("helmet")?.let { x -> val v = x.split(","); val f = Ride.standIn as? FakeHelmet; when (v[0]) { "new" -> { Ride.standIn = FakeHelmet(v[1] == "1", v[2].toLong()); Ride.plugged() }; "button" -> { f?.press(); Ride.moved() }; "refuse" -> f?.refuse = v[1].toInt(); "gone" -> { f?.plug(false); Ride.plugged() }; "back" -> { f?.plug(true); Ride.plugged() }; "none" -> { Ride.standIn = null; Ride.plugged() }; "name" -> Ride.named = x.substringAfter(',').ifEmpty { null }; "watch" -> Ride.watch = v[1] == "1"; "long" -> Ride.LONG_TALK = v[1].toLong() }; Log.i("BRCT", "$tag ${(Ride.standIn as? FakeHelmet)?.tell()}") }
        // the pretend speech app: 1 on, few only one voice, 0 off
        i.getStringExtra("voices")?.let { v -> c.getSharedPreferences("fake", 0).edit().putBoolean("few", v == "few").commit(); c.packageManager.setComponentEnabledSetting(android.content.ComponentName(c, FakeVoices::class.java), if (v == "0") android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED else android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED, android.content.pm.PackageManager.DONT_KILL_APP); Log.i("BRCT", "$tag voices $v") }
        i.getStringExtra("closed")?.let { Ride.ui = null }
        i.getStringExtra("fall")?.let { Ride.ask(false) }
        i.getStringExtra("far")?.let { Ride.farOnly = it == "1" }
        if (i.hasExtra("tones")) { val f = i.getStringExtra("tones")!!.split(","); val t = synchronized(buf) { f.map { q -> var a = 0.0; var b = 0.0; val m = min(n, rate / 2); for (k in 0 until m) { val v = buf[(n - m + k) % buf.size]; val w = 2 * PI * q.toInt() * k / rate; a += v * cos(w); b += v * sin(w) }; "$q=" + (if (m == 0) 0 else (2 * hypot(a, b) / m).toInt()) } }; Log.i("BRCT", "$tag tones $t") }
        i.getStringExtra("js")?.let { js -> val s = String(android.util.Base64.decode(js, 0)); val u = Ride.web?.get(); if (u == null) Log.i("BRCT", "$tag noweb") else u.post { u.evaluateJavascript(s) { r -> Log.i("BRCT", "$tag $r") } } }
        i.getStringExtra("at")?.let { a -> val v = a.split(",").map { it.toDouble() }; Ride.pretend = true; Ride.fix(android.location.Location("test").apply { latitude = v[0]; longitude = v[1]; accuracy = 5f; speed = v[2].toFloat(); bearing = v[3].toFloat() }) }
        if (i.hasExtra("state")) Log.i("BRCT", "$tag ${Ride.state().put("hum", Ride.hum)}")
    }
}

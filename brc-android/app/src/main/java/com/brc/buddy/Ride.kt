package com.brc.buddy

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioFormat
import android.media.AudioManager
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import org.webrtc.*
import org.webrtc.audio.JavaAudioDeviceModule
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.sin

/** The ride itself: who is in it, their voice, and their messages. It lives outside the screen, so it carries on when the phone is locked. */
@SuppressLint("StaticFieldLeak")
object Ride {
    class Peer(val id: String) {
        var n = ""; var c = ""; var y = ""; var v = "" // v: the avatar, ten digits
        var pc: PeerConnection? = null; var dc: DataChannel? = null; var g = ""; var offerer = false; var up = false
        var remote = false; var fresh = false; val wait = ArrayList<IceCandidate>(); val unacked = LinkedHashMap<String, JSONObject>()
        var track: AudioTrack? = null; @Volatile var vol = 3; var level = 0.0; var packets = 0L; var energy = 0.0
        var ever = false; var told = false; var way = ""; var downAt = SystemClock.elapsedRealtime(); var offerAt = 0L; var tries = 0; var talkAt = 0L
        fun json() = JSONObject().put("id", id).put("n", n).put("c", c).put("y", y).put("v", v).put("up", up)
    }

    private lateinit var ctx: Context
    private val ht = HandlerThread("ride").apply { start() }
    private val h = Handler(ht.looper)
    @Volatile var ui: ((JSONObject) -> Unit)? = null
    @Volatile var visible = false
    @Volatile var web: java.lang.ref.WeakReference<android.webkit.WebView>? = null
    /** Only the test copies set this: a hum instead of the microphone, so tests can prove that sound arrives. */
    @Volatile var hum = 0
    /** or a recording at 16000 samples a second, played over and over: real speech, which the noise filter leaves alone */
    @Volatile var voiceOver: ShortArray? = null
    @Volatile var heard: ((ShortArray, Int) -> Unit)? = null

    val peers = LinkedHashMap<String, Peer>()
    @Volatile var active = false; private set
    var id = ""; private set
    var host = false; private set
    var code = ""; private set
    private var hostId = ""; private var name = ""; private var started = 0L; private var meInfo = JSONObject()
    private val approved = HashSet<String>(); private val banned = HashSet<String>(); private val pending = HashMap<String, JSONObject>()
    private var link: Link? = null; private var finder: Finder? = null; private var micOn = false; @Volatile private var hearAll = true
    private val seen = LinkedHashSet<String>()

    // where everybody is: sent straight to the group, only while the ride is on, and forgotten when it ends
    private var where: Where? = null; private var spot: JSONObject? = null; private var spotAt = 0L; private val spots = HashMap<String, JSONObject>()
    @Volatile var share = false; private set

    private var egl = false; private var fac: PeerConnectionFactory? = null; private var adm: JavaAudioDeviceModule? = null
    private var src: AudioSource? = null; private var mine: AudioTrack? = null
    // speed cameras and police the group marked: remembered on this phone, and spoken in time
    private lateinit var cams: Cams; private var camsOn = true; private var miles = false
    private lateinit var am: AudioManager; private var focus: AudioFocusRequest? = null; private var speakerOnly = false; private var duck = false
    private var wake: PowerManager.WakeLock? = null; private var wifi: WifiManager.WifiLock? = null
    @Volatile private var tts: TextToSpeech? = null; @Volatile private var ttsOk = false; private var talkUntil = 0L; private var onCall = false; private var beat = 0

    fun init(c: Context) {
        if (::ctx.isInitialized) return
        ctx = c.applicationContext; cams = Cams(java.io.File(ctx.filesDir, "cams.json")); am = ctx.getSystemService(AudioManager::class.java)
        val p = ctx.getSharedPreferences("brc", 0); id = p.getString("id", null) ?: rnd(12).also { p.edit().putString("id", it).apply() }
        on { mouth(p.getString("voice", null)) }
    }

    // the voice that BRC speaks with: the phone's own choice, or one the rider picked (speech app | voice)
    private fun mouth(id: String?, then: () -> Unit = {}) {
        ttsOk = false; val old = tts; tts = null; try { old?.shutdown() } catch (_: Exception) {}; var t: TextToSpeech? = null
        val ready = TextToSpeech.OnInitListener { ok -> on { if (t == null || tts !== t) return@on
            // the voice or its speech app can be gone after an update of the phone: then the phone's own voice speaks, and the choice stays for later
            val v = if (id == null || ok != TextToSpeech.SUCCESS) null else try { t?.voices?.firstOrNull { it.name == id.substringAfter('|') } } catch (_: Exception) { null }
            if (id != null && (v == null || t?.setVoice(v) != TextToSpeech.SUCCESS)) { Log.w("BRC", "voice $id is not there"); return@on mouth(null, then) }
            t?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(u: String?) {}
                override fun onDone(u: String?) = spoke(u)
                @Deprecated("") override fun onError(u: String?) = spoke(u)
                override fun onStop(u: String?, i: Boolean) {} }); ttsOk = ok == TextToSpeech.SUCCESS; then() } }
        t = if (id == null) TextToSpeech(ctx, ready) else TextToSpeech(ctx, ready, id.substringBefore('|')); tts = t
    }
    fun speaker(): String = ctx.getSharedPreferences("brc", 0).getString("voice", "")!!
    /** Empty: the phone's own voice. Says the sample, so the rider hears the choice. */
    fun speaker(id: String, sample: String) = on { ctx.getSharedPreferences("brc", 0).edit().apply { if (id.isEmpty()) remove("voice") else putString("voice", id) }.apply(); mouth(id.ifEmpty { null }) { speak(sample) } }
    fun speakers() = on { val e = try { ctx.packageManager.queryIntentServices(Intent(TextToSpeech.Engine.INTENT_ACTION_TTS_SERVICE), 0).map { it.serviceInfo.packageName }.distinct() } catch (_: Exception) { emptyList() }
        Voices.best(ctx, h, e, speaker()) { l -> emit("voices") { put("now", speaker()); put("list", JSONArray(l.map { JSONObject().put("id", it.id).put("label", it.label) })) } } }
    private val dice = java.security.SecureRandom()
    private fun rnd(n: Int) = (1..n).map { "abcdefghijklmnopqrstuvwxyz0123456789"[dice.nextInt(36)] }.joinToString("")
    private fun emit(e: String, f: JSONObject.() -> Unit = {}) { ui?.invoke(JSONObject().put("e", e).apply(f)) }
    private fun on(f: () -> Unit) { h.post { try { f() } catch (e: Exception) { Log.e("BRC", "ride", e) } } }

    // looking for rides on this Wi-Fi
    fun look(yes: Boolean) = on { if (yes) { val f = finder ?: Finder(ctx) { m -> emit("near") { put("rides", JSONArray(m.map { JSONObject().put("code", it.key).put("name", it.value) })) } }.also { finder = it }; f.start() } else if (!active || host) finder?.stop() }

    /** Start (host) or join a ride. crew: riders already let in, when going back to a ride. */
    fun begin(asHost: Boolean, code: String, name: String, info: JSONObject, crew: JSONArray, startedAt: Long) = on {
        if (active) stop(); active = true; host = asHost; this.code = code; this.name = name; meInfo = info; hostId = if (asHost) id else ""; started = startedAt
        trip.begin(code); approved.clear(); banned.clear(); pending.clear(); for (i in 0 until crew.length()) approved += crew.getString(i)
        if (BuildConfig.ONLINE.isNotEmpty()) relays(try { JSONArray(ctx.getSharedPreferences("brc", 0).getString("ice", "[]")) } catch (_: Exception) { JSONArray() }); voice(); open(); ctx.startForegroundService(Intent(ctx, RideService::class.java)); h.removeCallbacks(loop); h.post(loop); locate()
    }
    private fun open() {
        link?.close(false); val hello = JSONObject(meInfo.toString()).put("t", "hello"); val got = { f: String, o: JSONObject -> on { if (active) note(f, o) } }; val st = { b: Boolean -> emit("link") { put("on", b) } }
        link = try {
            val near = if (farOnly) null else if (host) LocalHost(ctx, id, code, name, got).also { st(true) } else { finder = finder ?: Finder(ctx) {}; finder!!.start(); LocalJoin(ctx, id, code, hello, finder!!, st, got) }
            val far = if (BuildConfig.ONLINE.isEmpty()) null else Online(ctx, BuildConfig.ONLINE, id, code, host, name, hello, { a -> on { relays(a); ctx.getSharedPreferences("brc", 0).edit().putString("ice", a.toString()).apply() } }, st, got)
            if (near != null && far != null) Both(id, got, near, far) else near ?: far
        } catch (e: Exception) { Log.e("BRC", "open", e); emit("error") { put("m", "This phone could not open the ride. Close other copies of BRC and try again.") }; null }
    }
    /** Only the test copies set this: ride over the internet even when the phones share a Wi-Fi. */
    @Volatile var farOnly = false
    // helpers for a direct line between phones on different networks: two that tell a phone its own address, and relays from the online settings
    private fun stun(u: String) = PeerConnection.IceServer.builder(u).createIceServer()
    private var ice = listOf<PeerConnection.IceServer>()
    private fun relays(a: JSONArray) { val l = arrayListOf(stun("stun:stun.l.google.com:19302"), stun("stun:stun.cloudflare.com:3478"))
        for (i in 0 until minOf(a.length(), 4)) try { val o = a.getJSONObject(i); l += PeerConnection.IceServer.builder(o.getString("u")).setUsername(o.optString("n")).setPassword(o.optString("p")).createIceServer() } catch (e: Exception) { Log.w("BRC", "relay $e") }; ice = l }

    // crash check: feels a fall, asks "Are you OK?" for 30 seconds, and only then calls the group. It works without the screen
    private var feel: Feel? = null; private var crashOn = false; private var blood = ""; private var left = -1; private var trial = false; private var rolling = 0; private var myMay = ""; private val coming = HashSet<String>()
    /** The activity sets this, to show itself over the lock screen while the question is open. */
    @Volatile var face: ((Boolean) -> Unit)? = null
    val asking get() = left >= 0 || myMay.isNotEmpty()
    /** BRC went off the screen while it was asking: carry on with a notification */
    fun hidden() = on { if (left >= 0 && !visible) RideService.ask(ctx, trial) }
    fun shown() = on { RideService.calm(ctx, 3) }
    fun crash(yes: Boolean, b: String) = on { crashOn = yes; blood = b.take(3); watch() }
    private fun watch() { val go = crashOn && where != null && !car; if (go == (feel != null)) return; if (go) feel = Feel(ctx, h) { why -> Log.i("BRC", "crash check: $why"); ask(false) }.also { it.start() } else { feel?.stop(); feel = null } }
    fun ask(test: Boolean) = on { if (left >= 0 || !test && (!active || myMay.isNotEmpty())) return@on; left = 30; trial = test; rolling = 0; ear?.answering = true; openMic(); face?.invoke(true); if (!visible) RideService.ask(ctx, test); h.removeCallbacks(count); h.post(count) }
    private val count = object : Runnable { override fun run() {
        if (left <= 0) return; emit("crash") { put("left", left); put("test", trial) }
        if (left % 3 == 0 || left < 6) { siren(); buzz() }
        if (left == 29) speak("Are you OK? If you do not answer, " + (if (trial) "a real alarm would call your group." else "your group gets a mayday."), true) else if (left == 14) speak("Are you OK? 15 seconds left.", true)
        left--; if (left > 0) h.postDelayed(this, 1000) else h.postDelayed({ if (left == 0) { if (trial) calm("over") else help(true) } }, 1000) } }
    private fun calm(how: String) { left = -1; ear?.answering = false; h.removeCallbacks(count); RideService.calm(ctx, 3); hush(); emit("crash") { put("left", -1); put("how", how); put("test", trial) }; if (myMay.isEmpty()) face?.invoke(false) }
    fun fine() = on { if (left >= 0) { calm("ok"); speak(if (trial) "Good. This was only a test." else "Good. No alert was sent.") } }
    /** Tells the group, with the place, even when the screen is off or BRC's window was closed. */
    fun help(auto: Boolean) = on { if (trial && left >= 0) { calm("over"); return@on }; if (!active || myMay.isNotEmpty()) return@on; myMay = rnd(8); openMic(); coming.clear(); calm("help"); if (!visible) RideService.sent(ctx)
        val o = JSONObject().put("k", "may").put("i", myMay).put("b", blood).put("say", if (auto) "Mayday. I may have crashed." else "Mayday. I need help."); if (auto) o.put("auto", 1); spot?.let { o.put("la", it.getDouble("la")).put("lo", it.getDouble("lo")).put("at0", it.getLong("at")) }
        say("", o); emit("mymay") { put("i", myMay); put("auto", auto) }; speak("Mayday sent to your group.", true) }
    private val ALARM = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    private fun siren() { val r = 16000; val s = ShortArray(r * 7 / 10) { i -> val f = if (i / (r / 10) % 2 == 0) 1000 else 1500; (27000 * sin(2 * PI * f * i / r)).toInt().toShort() }
        try { val t = android.media.AudioTrack.Builder().setAudioAttributes(ALARM).setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(r).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(android.media.AudioTrack.MODE_STATIC).setBufferSizeInBytes(s.size * 2).build(); t.write(s, 0, s.size); t.play(); h.postDelayed({ t.release() }, 1100) } catch (e: Exception) { Log.w("BRC", "siren", e) } }
    @Suppress("DEPRECATION") private fun buzz() = try { ctx.getSystemService(android.os.Vibrator::class.java).vibrate(android.os.VibrationEffect.createOneShot(600, 255), ALARM) } catch (_: Exception) {}

    // voice commands: "Hey buddy", then a command. The screen carries it out; without a screen the ride does it alone
    private var ear: Ear? = null; private var earOn = false; private var signs = JSONObject()
    fun ears(yes: Boolean, words: String) = on { earOn = yes; signs = try { JSONObject(words) } catch (_: Exception) { JSONObject() }; listen() }
    private fun listen() { val go = earOn && active && started > 0; if (go == (ear != null)) return; if (go) ear = Ear(ctx) { w -> on { command(w) } } else { ear?.close(); ear = null } }
    /** Only the test copies call this: sound from a recording instead of the microphone. */
    internal var deaf = false; internal fun hears(b: ByteArray, rate: Int) { deaf = true; ear?.sound(b, rate, 1) }
    private fun command(w: String) {
        val now = SystemClock.elapsedRealtime(); val friend = peers.values.any { it.up && it.vol > 0 && now - it.talkAt < 1200 }
        if (BuildConfig.DEBUG) Log.i("BRC", "ear: $w friend=$friend replay=${replay != null}")
        if (onCall) { ear?.forget(); return }
        when (w) {
            // without a headset, and in a car, the microphone also hears your friends from the speaker
            Ear.WAKE -> if ((friend || replay != null) && (headset() == null || car)) ear?.forget() else { beep(880, 1); emit("ear") { put("what", w) } }
            Ear.NOTHING -> { if (left < 0) beep(330, 1); emit("ear") { put("what", w) } }
            "fine" -> fine()
            "again" -> { emit("ear") { put("what", w) }; again() }
            "help" -> if (left >= 0) help(false) else ask(false)
            else -> if (ui != null) emit("ear") { put("what", w) } else if (signs.has(w)) { val t = signs.getString(w); say("", JSONObject().put("k", "msg").put("m", w).put("say", t)); speak(t) } else speak("Open BRC to do that.")
        }
    }

    // "say again": the last words of the others, from this phone's memory (Again.kt), or the last sign if that came after them
    private val again = Again(SystemClock::elapsedRealtime); private var sign = ""; private var signAt = 0L; private var signBig = false
    private class Replay(val t: android.media.AudioTrack, val who: List<String>, val then: String) { @Volatile var go = true }
    private var replay: Replay? = null
    /** Only test copies keep this: what was played last. */
    @Volatile internal var played: Again.Bit? = null
    fun again(who: String = "") = on {
        if (!active || onCall) return@on; noAgain(); val now = SystemClock.elapsedRealtime(); val spoke = again.last(who); val signed = who.isEmpty() && signAt > spoke && now - signAt < Again.KEEP
        // a sign right after somebody spoke: first the words, then the sign
        val b = if (signed && signAt - spoke > 15_000) null else again.say(who)
        Log.i("BRC", "again: " + if (b == null) (if (signed) "sign" else "nothing") else "${b.ms} ms${if (signed) " and sign" else ""}"); if (b == null) { emit("again") { put("s", if (signed) "sign" else "none") }; if (signed) speak(sign, signBig) else if (ui == null) speak("Nobody spoke in the last two minutes."); return@on }
        val t = try { android.media.AudioTrack.Builder().setAudioAttributes(sort).setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(b.rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(android.media.AudioTrack.MODE_STREAM).setBufferSizeInBytes(b.rate / 2 * 2).build() } catch (e: Exception) { Log.w("BRC", "again $e"); return@on }
        val p = Replay(t, b.who, if (signed) sign else ""); replay = p; if (BuildConfig.DEBUG) played = b
        // the rider asked for it: music goes quieter, the others go into the background, and without a headset the group does not get its own words back
        talkUntil = maxOf(talkUntil, now + b.ms + 400); music(true); peers.values.forEach { volume(it) }; micGo()
        emit("again") { put("s", "on"); put("ids", JSONArray(b.who)); put("ms", b.ms) }
        kotlin.concurrent.thread(isDaemon = true, name = "again") {
            try { t.play(); var i = 0; val step = b.rate / 25; while (p.go && i < b.pcm.size) { val n = t.write(b.pcm, i, minOf(step, b.pcm.size - i)); if (n < 0) break; i += n }
                if (p.go) { t.stop(); var w = 0; while (p.go && t.playbackHeadPosition < i && w++ < 60) Thread.sleep(20) } } catch (e: Exception) { Log.w("BRC", "again $e") }
            try { t.release() } catch (_: Exception) {}
            on { if (replay === p) { noAgain(); if (p.then.isNotEmpty() && active) speak(p.then, signBig) } } }
    }
    fun stopAgain() = on { noAgain() }
    private fun noAgain() { val p = replay ?: return; replay = null; p.go = false; try { p.t.pause(); p.t.flush() } catch (_: Exception) {}; talkUntil = 0; peers.values.forEach { volume(it) }; micGo(); emit("again") { put("s", "off") } }
    private fun micGo() { mine?.setEnabled(micOn && !onCall && !(replay != null && headset() == null && !car)) }

    // somebody in a car: the ride is a phone call for the car (CarLine.kt)
    private var line: CarLine.Line? = null; private var lineTry = 0; private var lineAt = 0L; private var carMuted = false; private var lineSince = 0L; private var mutedAt = 0L
    val car get() = meInfo.optString("y") == "car"
    private fun drive() { val go = car && active && started > 0; val now = SystemClock.elapsedRealtime()
        if (go && line == null && !waiting && !onCall && (lineAt == 0L || now - lineAt > minOf(60_000L, 6000L shl lineTry))) { lineTry++; lineAt = now; CarLine.open(ctx, name.ifEmpty { "BRC" }) } else if (!go) hangLine() }
    private fun hangLine() { val l = line; line = null; lineTry = 0; lineAt = 0; waiting = false; alone = 9; if (l != null) { l.end(); if (am.isMicrophoneMute) am.isMicrophoneMute = false }; carMuted = false }
    internal fun lineOpen(l: CarLine.Line?) = on { if (l == null) return@on; if (!active || !car || line != null) { l.end(); return@on }; line = l; lineTry = 0; carMuted = false; h.postDelayed({ if (line === l) answered(l) }, 1500) }
    /** Only once Android knows this call (it has told us where the sound goes). A moment earlier, its own "dialling" can arrive last and stay, and then a real phone call ends the ride instead of pausing it. */
    private fun answered(l: CarLine.Line) { if (l.state == android.telecom.Connection.STATE_ACTIVE || l.state == android.telecom.Connection.STATE_HOLDING || l.state == android.telecom.Connection.STATE_DISCONNECTED) return; l.setActive(); lineSince = SystemClock.elapsedRealtime(); route(); tellCar(); for (t in longArrayOf(1000, 2500)) h.postDelayed({ if (line === l) tellCar() }, t) } // again: when a call starts, Android sets its own mute, sometimes after ours
    /** The car's mute button, or another way to hear the ride. */
    internal fun carSound(muted: Boolean, newWays: Boolean) = on { answered(line ?: return@on); if (newWays) route(); if (onCall || line?.state != android.telecom.Connection.STATE_ACTIVE) return@on; if (muted == carMuted) return@on; carMuted = muted; val now = SystemClock.elapsedRealtime(); if (muted) mutedAt = now; if (muted != micOn) return@on
        // a new line is still "dialling" for Android, and that switches its mute off by itself, a moment after BRC switched it on. No driver is that quick: whoever was muted before a phone call stays muted after it
        if (!muted && now - lineSince < 3000 && now - mutedAt < 350) { h.postDelayed({ if (line != null) tellCar() }, 200); return@on }
        micOn = !muted; micGo(); if (ui != null) emit("mute") { put("on", muted) } else speak(if (muted) "You are muted." else "Your mic is on.") }
    /** The car's hang-up button leaves the ride, like the button on the notification. */
    internal fun carHangUp() = on { if (line == null) return@on; speak("You left the ride."); h.postDelayed({ leave(); emit("left") }, 1200) }

    fun camsOn(yes: Boolean, mi: Boolean) = on { camsOn = yes; miles = mi }
    fun camList(): String { var s = "[]"; val l = java.util.concurrent.CountDownLatch(1); on { s = cams.list().toString(); l.countDown() }; l.await(2, java.util.concurrent.TimeUnit.SECONDS); return s }
    /** Not there any more: also for the riders in this ride. */
    fun camGone(key: String) = on { val p = cams.find(key) ?: return@on; cams.drop(p.m, p.la, p.lo); emit("cams"); if (active) say("", JSONObject().put("k", "nocam").put("m", p.m).put("la", p.la).put("lo", p.lo)) }
    fun camStill(key: String) = on { val p = cams.find(key) ?: return@on; cams.still(p.m, p.la, p.lo); if (active) say("", JSONObject().put("k", "okcam").put("m", p.m).put("la", p.la).put("lo", p.lo)) }
    /** All my places for the riders in this ride, in small parcels. Only when the rider asks for it. */
    fun camShare() = on { cams.since(0, meInfo.optString("n"), 1000).chunked(25).forEach { say("", JSONObject().put("k", "cams").put("l", JSONArray(it))) } }
    fun camWipe() = on { cams.wipe(); emit("cams") }
    /** The rider sends "Speed camera" or "Cops": the place, and the road that led to it, go along with the sign. */
    private fun markHere(i: String, o: JSONObject) { val m = o.optString("m"); if (m != "cam" && m != "cop") return; val p = spot
        if (where == null || p == null || System.currentTimeMillis() - p.getLong("at") > 15_000 || p.getInt("ac") > 60) { emit("cams") { put("m", m); put("saved", false) }; return }
        val w = cams.way(p.getDouble("la"), p.getDouble("lo"), p.getDouble("br")); o.put("w", Cams.pack(w)); val new = cams.mark(i, m, "", System.currentTimeMillis(), w, true); emit("cams") { put("m", m); put("saved", true); put("new", new) } }
    private fun near(x: Cams.Hit) { if (!camsOn) return; if (ui != null) { emit("cam") { put("key", x.place.key); put("m", x.place.m); put("by", x.place.by); put("at", x.place.at); put("stage", x.stage); put("s", x.metres) }; return }
        if (x.stage !in 1..2 || left >= 0 || onCall || myMay.isNotEmpty()) return; val d = x.metres; beep(if (x.stage == 1) 880 else 980, 2)
        val t = (if (x.place.m == "cam") "Speed camera" else "Cops") + " in " + if (miles) "%.1f miles".format(java.util.Locale.US, d / 1609.0) else "${if (d > 200) (d + 25) / 50 * 50 else (d + 5) / 10 * 10} metres"; Log.i("BRC", "said: $t"); speak(t, true) }

    fun started(at: Long) = on { started = at; locate() }

    /** The rider says yes or no to sharing. */
    fun place(yes: Boolean) = on { share = yes; locate() }
    private fun locate() {
        listen(); drive()
        val go = share && active && started > 0 && Where.allowed(ctx); if (go == (where != null)) return
        if (go) where = Where(ctx, h) { if (!pretend) fix(it) }.also { it.start() } else { where?.stop(); where = null; spot = null; raw(null, JSONObject().put("k", "nopos").put("i", rnd(8)).put("soft", true)); emit("here") {} }
        watch()
        // tells Android that this ride now does, or no longer does, use the location
        if (visible) try { ctx.startForegroundService(Intent(ctx, RideService::class.java)) } catch (e: Exception) { Log.w("BRC", "service", e) }
    }
    /** The metres ridden in this ride, for "far behind" (far.js). In steps of 25, so the wandering place of a standing bike does not count.
     *  More than 300 metres faster than 360 km/h is no ride: the GPS was wrong for a moment, or the phone began with an old place.
     *  Such a place is only believed when the next one is near it too. */
    private var ridden = 0.0; private var mark: android.location.Location? = null; private var markAt = 0L; private var odd: android.location.Location? = null; private var oddAt = 0L; private var leapt = 0
    private fun far(a: android.location.Location, l: android.location.Location, ms: Long) = a.distanceTo(l).let { it > 300 && it / maxOf(1L, ms) > .1 }
    private fun count(l: android.location.Location): Int {
        val m = mark; val t = SystemClock.elapsedRealtime(); leapt = 0; if (m != null && l.accuracy > 60) return ridden.toInt()
        val d = m?.distanceTo(l) ?: 0f; if (m != null && d <= 25) { odd = null; return ridden.toInt() }
        if (m != null && far(m, l, t - markAt)) {
            val o = odd; if (o == null || far(o, l, t - oddAt)) { odd = android.location.Location(l); oddAt = t; leapt = 1; return ridden.toInt() }
            ridden += o.distanceTo(l); leapt = 2
        } else ridden += d
        odd = null; mark = android.location.Location(l); markAt = t; return ridden.toInt()
    }
    // for the ride card
    private val trip = Trip()
    fun trip(): String { var s = "{}"; val l = java.util.concurrent.CountDownLatch(1); on { s = trip.json().toString(); l.countDown() }; l.await(2, java.util.concurrent.TimeUnit.SECONDS); return s }
    /** Only the test copies set this, so that several copies on one phone can be in different places. */
    @Volatile var pretend = false
    internal fun fix(l: android.location.Location) {
        if (where == null) return
        if (l.hasSpeed()) { feel?.speed(l.speed); if (left >= 0 && !trial) { rolling = if (l.speed > 4.2f) rolling + 1 else 0; if (rolling >= 2) { calm("riding"); speak("You are riding on. No alert was sent.") } } }
        val now = SystemClock.elapsedRealtime(); val old = spot; val moving = l.hasBearing() && l.speed > 1.5f
        val o = JSONObject().put("k", "pos").put("soft", true).put("la", Math.round(l.latitude * 1e5) / 1e5).put("lo", Math.round(l.longitude * 1e5) / 1e5).put("ac", l.accuracy.toInt()).put("sp", Math.round(l.speed * 10) / 10.0).put("br", if (moving) l.bearing.toInt() else -1).put("od", count(l)).put("at", System.currentTimeMillis())
        spot = o; emit("here") { put("o", o) }; trip.add(l, ridden.toInt(), now, leapt)
        cams.fix(l.latitude, l.longitude, l.speed.toDouble(), if (moving) l.bearing.toDouble() else -1.0, l.accuracy.toDouble()).forEach { near(it) }
        val step = FloatArray(1); if (old != null) android.location.Location.distanceBetween(old.getDouble("la"), old.getDouble("lo"), l.latitude, l.longitude, step)
        if (now - spotAt >= (if (old == null || step[0] > 4 || moving) 2500 else 10_000)) { spotAt = now; raw(null, JSONObject(o.toString()).put("i", rnd(8))) }
    }
    fun leave() = on { if (active) { raw(null, JSONObject().put("k", "bye")); h.postDelayed({ if (active) stop() }, 250) } }
    private fun stop() {
        active = false; noAgain(); again.forget(); signAt = 0; trip.pause(); ridden = 0.0; mark = null; odd = null; hangLine(); where?.stop(); where = null; feel?.stop(); feel = null; ear?.close(); ear = null; if (left >= 0) calm("ok"); myMay = ""; spot = null; spots.clear(); cams.parked(); h.removeCallbacks(loop); link?.close(true, peers.values.none { it.up }); link = null; finder?.stop(); peers.values.forEach { shut(it) }; peers.clear(); seen.clear(); started = 0; onCall = false
        mine?.dispose(); mine = null; src?.dispose(); src = null; fac?.dispose(); fac = null; adm?.release(); adm = null; quietAudio()
        ctx.stopService(Intent(ctx, RideService::class.java))
    }

    // set-up notes between phones
    private val notes = LinkedHashSet<String>()
    private fun send(to: String, o: JSONObject) { o.put("nid", rnd(10)); if (link?.send(to, o) == true) return
        // no direct way: ask any rider who is still connected to pass it on
        val via = peers.values.firstOrNull { it.up && it.id == to } ?: peers.values.firstOrNull { it.up } ?: return
        put(via, JSONObject().put("k", "via").put("to", to).put("from", id).put("o", o)) }
    private fun clean(s: String, n: Int) = s.filter { it.isLetterOrDigit() || it == ' ' || it == '-' || it == '.' || it.category == CharCategory.NON_SPACING_MARK || it.category == CharCategory.COMBINING_SPACING_MARK }.trim().take(n)
    private fun info(o: JSONObject, i: String) = JSONObject().put("id", i).put("n", clean(o.optString("n"), 14).ifEmpty { "Rider" }).put("c", o.optString("c").take(7)).put("y", o.optString("y").take(12)).put("v", o.optString("v").take(10).filter { it in '0'..'9' })
    private fun know(p: JSONObject): Peer { val x = peers.getOrPut(p.getString("id")) { Peer(p.getString("id")) }; val fresh = x.n.isEmpty(); x.n = p.optString("n"); x.c = p.optString("c"); x.y = p.optString("y"); x.v = p.optString("v"); if (fresh) emit("join") { put("p", x.json()) }; return x }
    private fun note(from: String, o: JSONObject) {
        // the same note may come over the hotspot, over the internet and through another rider
        val nid = o.optString("nid").take(12); if (nid.isNotEmpty()) { if (!notes.add(nid)) return; if (notes.size > 1000) notes.remove(notes.first()) }
        when (o.optString("t")) {
            "hello" -> if (host && from.isNotEmpty()) { val p = info(o, from); when { from in banned -> send(from, JSONObject().put("t", "no")); from in approved || started == 0L -> if (from in approved || peers.size < 7) accept(p) else send(from, JSONObject().put("t", "full")); else -> { if (pending.put(from, p) == null) emit("ask") { put("p", p) } } } }
            "welcome" -> if (hostId.isEmpty() || from == hostId) { hostId = from; name = o.optString("ride"); started = o.optLong("start"); locate(); meInfo.put("n", o.optString("you")); emit("welcome") { put("ride", name); put("you", o.optString("you")); put("start", started); put("host", from) }
                val l = o.getJSONArray("peers"); for (i in 0 until l.length()) { val q = l.getJSONObject(i); if (q.getString("id") == id) continue; val x = know(info(q, q.getString("id"))); if (!x.up && (x.pc == null || SystemClock.elapsedRealtime() - x.offerAt > 4000)) offer(x, true) } }
            "new" -> if (from == hostId) know(info(o.getJSONObject("p"), o.getJSONObject("p").getString("id")))
            "no", "full" -> if (hostId.isEmpty() || from == hostId) { emit(if (o.optString("t") == "no") "refused" else "full"); stop() }
            "offer" -> onOffer(from, o)
            "answer" -> peers[from]?.let { x -> val pc = x.pc ?: return; if (x.g != o.optString("g") || pc.signalingState() != PeerConnection.SignalingState.HAVE_LOCAL_OFFER) return; pc.setRemoteDescription(Sdp { on { x.remote = true; x.fresh = false; drain(x) } }, SessionDescription(SessionDescription.Type.ANSWER, tune(o.getString("sdp")))) }
            "ice" -> peers[from]?.let { x -> if (x.g != o.optString("g")) return; val c = IceCandidate(o.getString("m"), o.getInt("i"), o.getString("c")); if (x.remote) x.pc?.addIceCandidate(c) else x.wait += c }
        }
    }
    private fun accept(p: JSONObject) {
        val i = p.getString("id"); pending.remove(i); val taken = peers.values.filter { it.id != i }.map { it.n.lowercase() } + meInfo.optString("n").lowercase() + "you"; val base = p.getString("n"); var n = base; var k = 2; while (n.lowercase() in taken) n = "$base ${k++}"; p.put("n", n)
        approved += i; val l = JSONArray().put(info(meInfo, id)); peers.values.filter { it.id != i }.forEach { l.put(it.json()) }
        val x = know(p); send(i, JSONObject().put("t", "welcome").put("ride", name).put("start", started).put("you", x.n).put("peers", l))
        peers.values.filter { it.id != i }.forEach { send(it.id, JSONObject().put("t", "new").put("p", p)) }
    }
    fun allow(i: String, yes: Boolean) = on { val p = pending.remove(i); if (p != null) { if (yes) accept(p) else { banned += i; send(i, JSONObject().put("t", "no")) } } }
    fun kick(i: String) = on { banned += i; approved -= i; raw(null, JSONObject().put("k", "kick").put("who", i)); h.postDelayed({ drop(i) }, 300) }
    private fun drop(i: String) { spots -= i; again.forget(i); peers.remove(i)?.let { shut(it); emit("gone") { put("id", i) } } }
    private fun shut(x: Peer) { x.up = false; x.track = null; x.dc?.let { try { it.unregisterObserver(); it.dispose() } catch (_: Exception) {} }; x.dc = null; x.pc?.let { try { it.dispose() } catch (_: Exception) {} }; x.pc = null; x.remote = false; x.wait.clear() }

    // voice: every phone is joined to every other phone, so nobody is the weak point
    private fun voice() {
        if (!egl) { PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(ctx).createInitializationOptions()); egl = true }
        hifi = wantHifi && !car && !speakerOnly; talk = 0; if (hifi) micOn = false; am.mode = if (hifi) AudioManager.MODE_NORMAL else AudioManager.MODE_IN_COMMUNICATION; am.registerAudioDeviceCallback(devs, h); helmet.reset(); synchronized(record) { record.clear() }; tunes = false; loud = -1; jot("Ride started. Headset: ${headset() ?: "none"}. Android ${Build.VERSION.RELEASE}, ${Build.MODEL}"); phoneOut.listen(); route()
        val a = JavaAudioDeviceModule.builder(ctx).setUseHardwareAcousticEchoCanceler(JavaAudioDeviceModule.isBuiltInAcousticEchoCancelerSupported()).setUseHardwareNoiseSuppressor(JavaAudioDeviceModule.isBuiltInNoiseSuppressorSupported())
        if (BuildConfig.DEBUG) { a.setPlaybackSamplesReadyCallback { s -> heard?.let { f -> val b = ByteBuffer.wrap(s.data).order(java.nio.ByteOrder.nativeOrder()).asShortBuffer(); val o = ShortArray(b.remaining()); b.get(o); f(o, s.sampleRate) } }
            var t = 0L; a.setAudioBufferCallback { buf, _, ch, rate, bytes, ns -> val vo = voiceOver; if (vo != null) { val sb = buf.duplicate().order(java.nio.ByteOrder.nativeOrder()); for (i in 0 until bytes / 2 / ch) { val v = vo[(t++ * 16000 / rate % vo.size).toInt()]; for (c in 0 until ch) sb.putShort((i * ch + c) * 2, v) } } else if (hum > 0) { val sb = buf.duplicate().order(java.nio.ByteOrder.nativeOrder()); for (i in 0 until bytes / 2 / ch) { val loud = if (t / (rate / 10) % 5 < 3) 9000 else 0; val v = (loud * sin(2 * PI * hum * t++ / rate)).toInt().toShort(); for (c in 0 until ch) sb.putShort((i * ch + c) * 2, v) } }; ns } }
        if (hifi) a.setAudioAttributes(PLAIN)
        a.setSamplesReadyCallback { x -> if (!deaf && (!hifi || talk == 2 || left >= 0)) ear?.sound(x.data, x.sampleRate, x.channelCount) }
        a.setAudioRecordStateCallback(object : JavaAudioDeviceModule.AudioRecordStateCallback { override fun onWebRtcAudioRecordStart() { recording = true }; override fun onWebRtcAudioRecordStop() { recording = false } })
        adm = a.createAudioDeviceModule(); fac = PeerConnectionFactory.builder().setAudioDeviceModule(adm).createPeerConnectionFactory()
        val m = MediaConstraints(); for (k in listOf("googEchoCancellation", "googNoiseSuppression", "googAutoGainControl", "googHighpassFilter")) m.mandatory.add(MediaConstraints.KeyValuePair(k, "true"))
        src = fac!!.createAudioSource(m); mine = fac!!.createAudioTrack("mic", src).also { it.setEnabled(micOn) }
        wake = ctx.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "brc:ride").also { it.acquire(16 * 3600_000L) }
        @Suppress("DEPRECATION") run { wifi = ctx.getSystemService(WifiManager::class.java).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "brc:ride").also { it.acquire() } }
    }
    private fun make(x: Peer, offerer: Boolean, g: String): PeerConnection? {
        shut(x); x.g = g; x.offerer = offerer; x.fresh = offerer; val f = fac ?: return null
        val cfg = PeerConnection.RTCConfiguration(ice).apply { sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN; continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY; bundlePolicy = PeerConnection.BundlePolicy.MAXBUNDLE; tcpCandidatePolicy = PeerConnection.TcpCandidatePolicy.DISABLED }
        val pc = f.createPeerConnection(cfg, object : PeerConnection.Observer {
            override fun onIceCandidate(c: IceCandidate) = on { if (x.g == g) send(x.id, JSONObject().put("t", "ice").put("g", g).put("m", c.sdpMid).put("i", c.sdpMLineIndex).put("c", c.sdp)) }
            override fun onDataChannel(d: DataChannel) = on { if (x.g == g) wire(x, d) }
            override fun onAddTrack(r: RtpReceiver, s: Array<out MediaStream>) = on { if (x.g == g) { x.track = r.track() as? AudioTrack; volume(x); x.track?.addSink { b, bits, rate, ch, n, _ -> if (bits == 16 && hearAll && x.vol > 0) { val a = b.order(java.nio.ByteOrder.nativeOrder()).asShortBuffer(); again.hear(x.id, ShortArray(minOf(n, a.remaining() / ch)) { a.get(it * ch) }, rate) } } } }
            override fun onSignalingChange(s: PeerConnection.SignalingState) {} override fun onIceConnectionChange(s: PeerConnection.IceConnectionState) {} override fun onIceConnectionReceivingChange(b: Boolean) {} override fun onIceGatheringChange(s: PeerConnection.IceGatheringState) {}
            override fun onIceCandidatesRemoved(c: Array<out IceCandidate>) {} override fun onAddStream(s: MediaStream) {} override fun onRemoveStream(s: MediaStream) {} override fun onRenegotiationNeeded() {}
        }) ?: return null
        x.pc = pc; pc.addTrack(mine, listOf("brc")); if (offerer) wire(x, pc.createDataChannel("m", DataChannel.Init())); return pc
    }
    /** Good voice that uses little data: about 28 kbit/s while talking, almost nothing in silence, and repair of lost packets. */
    private fun tune(s: String) = if ("usedtx=1" in s) s else s.replace("useinbandfec=1", "useinbandfec=1;usedtx=1;maxaveragebitrate=28000")
    private fun offer(x: Peer, fresh: Boolean) {
        x.offerAt = SystemClock.elapsedRealtime(); val again = !fresh && x.pc != null && x.offerer && x.remote; val pc = (if (again) x.pc else make(x, true, rnd(8))) ?: return; val g = x.g
        pc.createOffer(Sdp(made = { d -> val e = SessionDescription(d.type, tune(d.description)); pc.setLocalDescription(Sdp { on { if (x.g == g && active) send(x.id, JSONObject().put("t", "offer").put("g", g).put("new", !again).put("sdp", e.description)) } }, e) }), MediaConstraints().apply { if (again) mandatory.add(MediaConstraints.KeyValuePair("IceRestart", "true")) })
    }
    private fun onOffer(from: String, o: JSONObject) {
        val x = peers[from] ?: return; val g = o.getString("g"); val new = o.optBoolean("new")
        // the other phone tries to repair a line this phone no longer has (BRC was closed and opened): start a new line
        if (!new && (x.pc == null || x.g != g)) { if (!x.up && SystemClock.elapsedRealtime() - x.offerAt > 2000) offer(x, true); return }
        if (new && x.fresh && x.pc != null && id < from) return // both phones called at once: the lower id wins
        val pc = (if (new) make(x, false, g) else x.pc) ?: return; x.offerAt = SystemClock.elapsedRealtime()
        pc.setRemoteDescription(Sdp { on { if (x.g != g || x.pc == null) return@on; x.remote = true; drain(x)
            pc.createAnswer(Sdp(made = { d -> val e = SessionDescription(d.type, tune(d.description)); pc.setLocalDescription(Sdp { on { if (x.g == g && active) send(x.id, JSONObject().put("t", "answer").put("g", g).put("sdp", e.description)) } }, e) }), MediaConstraints()) } }, SessionDescription(SessionDescription.Type.OFFER, tune(o.getString("sdp"))))
    }
    private fun drain(x: Peer) { x.wait.forEach { x.pc?.addIceCandidate(it) }; x.wait.clear() }
    private class Sdp(private val made: (SessionDescription) -> Unit = {}, private val set: () -> Unit = {}) : SdpObserver { constructor(set: () -> Unit) : this({}, set)
        override fun onCreateSuccess(d: SessionDescription) = made(d); override fun onSetSuccess() = set(); override fun onCreateFailure(e: String?) { Log.w("BRC", "sdp $e") } override fun onSetFailure(e: String?) { Log.w("BRC", "sdp set $e") } }

    // messages: kept until the other phone says it has them, so a gap in signal never loses one
    private fun wire(x: Peer, d: DataChannel) { x.dc = d; d.registerObserver(object : DataChannel.Observer { override fun onBufferedAmountChange(p: Long) {}
        override fun onStateChange() = on { if (x.dc === d && d.state() == DataChannel.State.OPEN) check(x) }
        override fun onMessage(b: DataChannel.Buffer) { val a = ByteArray(b.data.remaining()); b.data.get(a); on { if (peers[x.id] === x) read(x, JSONObject(String(a))) } } }) }
    private fun put(x: Peer, o: JSONObject): Boolean { val d = x.dc ?: return false; return try { d.state() == DataChannel.State.OPEN && d.send(DataChannel.Buffer(ByteBuffer.wrap(o.toString().toByteArray()), false)) } catch (_: Exception) { false } }
    private fun raw(to: String?, o: JSONObject) = peers.values.filter { to == null || it.id == to }.forEach { put(it, o) }
    fun say(to: String, o: JSONObject) = on { if (o.optString("k") == "mayend") { myMay = ""; RideService.calm(ctx, 3); if (left < 0) face?.invoke(false) }; if (o.optString("k") == "may" && myMay.isEmpty()) { myMay = o.optString("i"); coming.clear(); openMic() }; val i = o.optString("i").ifEmpty { rnd(8) }; o.put("i", i).put("at", System.currentTimeMillis()); if (o.optString("k") == "msg") markHere(i, o); if (o.optString("k") == "undo" && cams.undo(o.optString("to"))) emit("cams"); peers.values.filter { to.isEmpty() || it.id == to }.forEach { if (!o.optBoolean("soft")) it.unacked[i] = o; put(it, o) } }
    private fun read(x: Peer, o: JSONObject) {
        val i = o.optString("i").take(20)
        when (o.optString("k")) {
            "got" -> if (x.unacked.remove(i) != null) emit("got") { put("id", x.id); put("i", i) }
            "via" -> { val to = o.optString("to"); val f = o.optString("from"); val n = o.optJSONObject("o") ?: return; if (to == id || (to == "host" && host)) note(f, n) else peers[if (to == "host") hostId else to]?.let { if (it.id != x.id) put(it, o) } }
            "bye" -> { val was = x.id == hostId; drop(x.id); if (was && !host) heir() }
            "kick" -> if (x.id == hostId) { val w = o.optString("who"); if (w == id) { emit("kicked"); stop() } else drop(w) }
            "host" -> { hostId = x.id; link?.lead(x.id); emit("host") { put("id", x.id) } }
            else -> { if (i.isEmpty()) return; if (!o.optBoolean("soft")) { put(x, JSONObject().put("k", "got").put("i", i)); if (!seen.add(x.id + i)) return; if (seen.size > 500) seen.remove(seen.first()) }
                when (o.optString("k")) {
                    "msg" -> Cams.open(o.optJSONArray("w"))?.let { if (cams.mark(i, o.optString("m"), x.n, o.optLong("at"), it, false)) emit("cams"); o.remove("w") }
                    "undo" -> if (cams.undo(o.optString("to"))) emit("cams")
                    "nocam" -> if (cams.drop(o.optString("m"), o.optDouble("la"), o.optDouble("lo"))) emit("cams")
                    "okcam" -> cams.still(o.optString("m"), o.optDouble("la"), o.optDouble("lo"))
                    "cams" -> { val n = cams.merge(o.optJSONArray("l") ?: JSONArray(), x.n); if (n > 0) emit("cams") { put("n", n); if (!o.optBoolean("soft")) put("from", x.n) }; return }
                }
                if (o.optString("k") == "mre" && o.optString("to") == myMay) coming += x.id
                if (o.optString("k") == "start") { started = o.optLong("at0", System.currentTimeMillis()); locate() }
                if (o.optString("k") == "pos") spots[x.id] = o.put("at", System.currentTimeMillis()) else if (o.optString("k") == "nopos") spots -= x.id
                if (o.has("say")) { sign = x.n + ". " + o.optString("say").take(80); signAt = SystemClock.elapsedRealtime(); signBig = o.optString("k") == "may" || o.optString("m") in BIG }
                val f = ui; if (f != null) emit("msg") { put("id", x.id); put("o", o) } else if (o.has("say")) speak(x.n + ". " + o.optString("say").take(80), o.optString("k") == "may" || o.optString("m") in BIG)
                if (o.optString("k") == "may" && !visible) RideService.alarm(ctx, x.n, o.has("auto"))
                if (o.optString("k") == "mayend") RideService.calm(ctx, 2) } }
    }
    /** The rider who started the ride left. The ride goes on: the lowest id takes over and new riders can still join. */
    private fun heir() { val next = (peers.values.filter { it.up }.map { it.id } + id).min(); if (next != id) return; host = true; hostId = id; approved += peers.keys; open(); raw(null, JSONObject().put("k", "host")); emit("host") { put("id", id) } }

    private fun check(x: Peer) {
        val now = SystemClock.elapsedRealtime(); val up = x.pc?.connectionState() == PeerConnection.PeerConnectionState.CONNECTED && x.dc?.let { try { it.state() == DataChannel.State.OPEN } catch (_: Exception) { false } } == true
        if (up != x.up) { x.up = up; if (up) { x.tries = 0; x.ever = true; x.unacked.values.removeAll { it.optString("k") != "may" && System.currentTimeMillis() - it.optLong("at") > 600_000 }; x.unacked.values.toList().forEach { put(x, it) }; volume(x); cams.since(max(started, 1), meInfo.optString("n"), 20).let { l -> if (started > 0 && l.isNotEmpty()) put(x, JSONObject().put("k", "cams").put("soft", true).put("i", rnd(8)).put("l", JSONArray(l))) }; spot?.let { put(x, JSONObject(it.toString()).put("i", rnd(8))) } } else x.downAt = now; emit(if (up) "up" else "down") { put("id", x.id) } }
        // the phone that called tries again every 5 seconds. If it cannot, the other one takes over
        if (!up && now - x.downAt > 4000 && now - x.offerAt > (if (x.offerer) 5000 else 13000)) { val fresh = x.tries++ % 3 == 2 || !x.offerer; offer(x, fresh)
            // both phones are in the ride but never got a line: their mobile networks do not let them talk directly
            if (!x.ever && !x.told && BuildConfig.ONLINE.isNotEmpty() && x.tries >= (if (x.offerer) 6 else 3)) { x.told = true; emit("blocked") { put("id", x.id) } } }
    }
    private val loop = object : Runnable { override fun run() { if (!active) return; try { beat++; if (car && line == null && beat % 4 == 0) drive(); if (beat % 2 == 0) { peers.values.toList().forEach { check(it) }; call(); keep() }; levels(); if (started > 0 && beat % 40 == 3) trip.power(battery(), ctx.getSystemService(BatteryManager::class.java).isCharging); if (beat % 240 == 5) raw(null, JSONObject().put("k", "bat").put("i", rnd(8)).put("soft", true).put("v", battery())) } catch (e: Exception) { Log.e("BRC", "loop", e) }; h.postDelayed(this, 500) } }
    private fun levels() {
        val now = SystemClock.elapsedRealtime(); peers.values.forEach { x -> if (x.up) x.pc?.getStats { r -> on { for (s in r.statsMap.values) if (s.type == "candidate-pair" && s.members["nominated"] == true && s.members["state"] == "succeeded") x.way = listOf("localCandidateId", "remoteCandidateId").joinToString("-") { k -> r.statsMap[s.members[k]]?.members?.get("candidateType")?.toString() ?: "?" } else if (s.type == "inbound-rtp" && s.members["kind"] == "audio") { x.level = (s.members["audioLevel"] as? Double) ?: 0.0; x.packets = (s.members["packetsReceived"] as? Number)?.toLong() ?: 0; x.energy = (s.members["totalAudioEnergy"] as? Double) ?: 0.0 } else if (talk == 2 && s.type == "media-source" && ((s.members["audioLevel"] as? Double) ?: 0.0) > .02) voiceAt = SystemClock.elapsedRealtime(); if (x.level > .02) x.talkAt = SystemClock.elapsedRealtime() } } else x.level = 0.0 }
        val t = if (hearAll) peers.values.filter { now - it.talkAt < 900 && it.vol > 0 && it.up }.map { it.id } else emptyList(); emit("talk") { put("ids", JSONArray(t)) }; if (t.isNotEmpty()) { voiceAt = now; groupAt = now }; if (t.isNotEmpty() && duck) talkUntil = maxOf(talkUntil, now + 1800); music(now < talkUntil)
    }

    // sound
    private val devs = object : AudioDeviceCallback() { override fun onAudioDevicesAdded(a: Array<out AudioDeviceInfo>?) = route(); override fun onAudioDevicesRemoved(a: Array<out AudioDeviceInfo>?) = route() }
    @Volatile internal var named: String? = null // only test copies set this
    fun headset(): String? = named ?: am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).filter { it.type in HEAD }.minByOrNull { HEAD.indexOf(it.type) }?.productName?.toString()
    private val phoneOut by lazy { PhoneOut(ctx, am) { moved() } }
    /** Only test copies set this: a pretend helmet. */
    @Volatile internal var standIn: Out? = null; @Volatile internal var watch = true
    private val helmet = Helmet({ standIn ?: phoneOut }, SystemClock::elapsedRealtime, ::jot) { b -> emit("headset") { put("on", b) } }
    internal fun plugged() = on { if (active) route() }; internal fun moved() = on { keep(); h.postDelayed({ keep() }, 750) }
    // the helmet record: what the helmet, the music and the volume did in the last ride. Every helmet's buttons do something else, and only the rider can press them. It stays on this phone
    private val record = ArrayDeque<String>(); private var tunes = false; private var loud = -1
    private fun jot(s: String) { synchronized(record) { record += java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US).format(java.util.Date()) + "  " + s; while (record.size > 80) record.removeFirst() } }
    fun helmetRecord(): String = synchronized(record) { if (record.isNotEmpty()) record.joinToString("\n") else ctx.getSharedPreferences("brc", 0).getString("helmet", "")!! }
    private fun jotMore() { val m = am.isMusicActive; if (m != tunes) { tunes = m; jot(if (m) "Music started" else "Music stopped") }; val v = am.getStreamVolume(AudioManager.STREAM_VOICE_CALL); if (v != loud) { if (loud >= 0) jot("Voice volume " + (if (v > loud) "up" else "down") + " to $v"); loud = v } }
    private fun route() { val l = line; if (l != null) l.route(speakerOnly) else if (!hifi || talk > 0) helmet.route(speakerOnly) }

    // Music first. A Bluetooth helmet plays music in full quality, or has its microphone open in phone-call quality, never both. So here it stays in music mode,
    // the group is heard on top of the music, and its microphone opens only while the rider talks. Android's side of this: AudioPolicyManager.checkA2dpSuspend
    private var wantHifi = false; @Volatile private var hifi = false; @Volatile private var talk = 0 // 0 closed, 1 opening, 2 open
    private var talkFrom = 0L; private var voiceAt = 0L; private var groupAt = 0L
    /** Wind can sound like a voice: when the group says nothing for this long, the mic closes anyway. */
    internal var LONG_TALK = 60_000L
    /** The crash question and your own mayday need the microphone until they are over. */
    private val hold get() = left >= 0 || myMay.isNotEmpty()
    fun musicFirst(b: Boolean) = on { if (b == wantHifi) return@on; wantHifi = b; TalkButton.use(ctx, b) }
    fun talk(b: Boolean) = on { if (b) openMic() else if (!hold) closeMic("tap") }
    /** The helmet's voice assistant button. False: BRC has no use for it now. */
    fun talkKey(): Boolean { if (!active || !hifi || onCall) return false; talk(talk == 0); return true }
    private fun openMic() { if (!hifi || !active || onCall || talk > 0) return; talk = 1; talkFrom = SystemClock.elapsedRealtime(); jot("Mic asked for"); am.mode = AudioManager.MODE_IN_COMMUNICATION; helmet.reset(); helmet.route(speakerOnly); emit("mic") { put("s", 1) }; h.postDelayed({ keep() }, 300) }
    private fun closeMic(why: String) { if (talk == 0) return; talk = 0; micOn = false; mine?.setEnabled(false); helmet.reset(); (standIn ?: phoneOut).off(); am.mode = AudioManager.MODE_NORMAL; jot("Mic closed: $why"); emit("mic") { put("s", 0); put("why", why) }; if (why != "call") h.postDelayed({ if (active && talk == 0) beep(520, 1) }, 900) }
    private fun tend() { if (talk == 0) return; val now = SystemClock.elapsedRealtime(); val there = !helmet.wireless(speakerOnly) || helmet.there()
        if (talk == 1) { if (there) { talk = 2; voiceAt = now; micOn = true; micGo(); jot("Mic open after %.1f seconds".format(java.util.Locale.US, (now - talkFrom) / 1000.0)); emit("mic") { put("s", 2) }; beep(980, 2) } else if (now - talkFrom > 9000 && !hold) closeMic("fail") else helmet.look(speakerOnly) }
        else if (!there) { if (hold) helmet.look(speakerOnly) else closeMic("helmet button") } else if (!hold && (now - voiceAt > 12_000 || now - maxOf(talkFrom, groupAt) > LONG_TALK)) closeMic("quiet") }
    /** Is the sound still in the helmet? Not in a car, and never while a phone call rings or is on: then the helmet belongs to that call. */
    private fun keep() { if (!active || !watch || car || line != null || onCall || waiting || am.mode == AudioManager.MODE_IN_CALL || am.mode == AudioManager.MODE_RINGTONE) return
        jotMore(); if (hifi) return tend(); if (am.mode == AudioManager.MODE_NORMAL) am.mode = AudioManager.MODE_IN_COMMUNICATION; helmet.look(speakerOnly) }
    private fun quietAudio() { talk = 0; hifi = false; am.unregisterAudioDeviceCallback(devs); music(false); phoneOut.quiet(); helmet.reset(); ctx.getSharedPreferences("brc", 0).edit().putString("helmet", helmetRecord()).apply(); (standIn ?: phoneOut).off(); am.mode = AudioManager.MODE_NORMAL; try { wake?.release(); wifi?.release() } catch (_: Exception) {}; wake = null; wifi = null }
    /** Other apps' music goes quieter: for alarms and road warnings, and for talking if the rider wants that. */
    private fun music(low: Boolean) { if (low && focus == null) { focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(VOICE).build(); am.requestAudioFocus(focus!!) } else if (!low) focus?.let { am.abandonAudioFocusRequest(it); focus = null } }
    // In a car, a real call makes Android put the ride on hold, and it never says when that call is over. So the ride gives up its own call and waits here,
    // until the phone is quiet again and no more apps use the microphone than before (a call in another app). The rider can also say so: goOn
    @Volatile private var recording = false // BRC's own microphone
    private var waiting = false; private var waitAt = 0L; private var free = 0; private var alone = 9
    fun goOn() = on { if (waiting && am.mode != AudioManager.MODE_IN_CALL) { waiting = false; lineAt = 0; call(); drive() } }
    internal fun carHold() = on { if (line == null || waiting) return@on; waiting = true; waitAt = SystemClock.elapsedRealtime(); free = 0; if (am.isMicrophoneMute) am.isMicrophoneMute = false; call(); h.postDelayed({ val l = line; line = null; l?.end(); lineTry = 0 }, 400); emit("wait") }
    private fun call() { val busy = am.mode == AudioManager.MODE_IN_CALL || am.mode == AudioManager.MODE_RINGTONE && onCall; val n = am.activeRecordingConfigurations.size - (if (recording) 1 else 0) // other apps only
        if (!waiting) { if (line != null) alone = minOf(alone, n) } else { free = if (!busy && line == null && n <= alone && SystemClock.elapsedRealtime() - waitAt > 3000) free + 1 else 0; if (free >= 2) { waiting = false; lineAt = 0 } }
        val c = busy || waiting; if (c == onCall) return; onCall = c; micGo(); peers.values.forEach { volume(it) }; if (c && hifi) closeMic("call"); if (!c && !hifi) { am.mode = AudioManager.MODE_IN_COMMUNICATION; route() }; emit("call") { put("on", c) } }
    private fun volume(x: Peer) { try { x.track?.setVolume(if (!hearAll || onCall) 0.0 else doubleArrayOf(0.0, .35, .65, 1.0, 1.8, 3.0)[x.vol] * (if (replay != null) .3 else 1.0)) } catch (_: Exception) {} }
    fun mic(b: Boolean) = on { if (hifi) return@on; micOn = b; micGo(); tellCar() }
    /** The ride's mute and the car's mute are one. Never while a real phone call is on: that would mute the call. */
    private fun tellCar() { val l = line ?: return; if (l.state == android.telecom.Connection.STATE_ACTIVE && !onCall && am.isMicrophoneMute == micOn) am.isMicrophoneMute = !micOn }
    fun vol(i: String, v: Int) = on { peers[i]?.let { it.vol = v.coerceIn(0, 5); volume(it) } }
    fun hear(b: Boolean) = on { hearAll = b; peers.values.forEach { volume(it) } }
    fun sound(speaker: Boolean, d: Boolean) = on { speakerOnly = speaker; duck = d; if (active) route() }
    private val VOICE = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private val PLAIN = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    /** big: an alarm or a road warning. Only those make music quieter, unless the rider also wants it for talking. Also on a phone without a voice: then the beeps must be heard. */
    fun speak(t: String, big: Boolean = false): Boolean { on { val p = replay; if (p != null) { if (big) noAgain() else { try { p.t.setVolume(.25f) } catch (_: Exception) {}; h.postDelayed({ if (replay === p) try { p.t.setVolume(1f) } catch (_: Exception) {} }, 900L + t.length * 70) } } }; if (big || duck && ttsOk) on { if (active) { talkUntil = maxOf(talkUntil, SystemClock.elapsedRealtime() + 1500 + t.length * 80); music(true) } }; if (BuildConfig.DEBUG) Log.i("BRC", "speaks: $t"); if (!ttsOk) return false; tts?.setAudioAttributes(sort); return tts?.speak(t, TextToSpeech.QUEUE_FLUSH, null, t) == TextToSpeech.SUCCESS }
    /** While the helmet is in music mode, BRC's own sounds go with the music. */
    private val sort get() = if (active && (!hifi || talk > 0)) VOICE else PLAIN
    private val BIG = setOf("slow", "hole", "cow", "jam", "rain", "slip", "cam", "cop", "help", "puncture", "break") // the page has the same list: kinds haz, spot and urg
    private fun spoke(u: String?) = emit("spoke") { put("t", u ?: "") }
    fun hush() { tts?.stop() }
    fun beep(f: Int, n: Int) = on { val r = 16000; val one = r * 22 / 100; val s = ShortArray(one * n.coerceIn(1, 6)) { i -> val k = i % one; (11000 * sin(2 * PI * f * k / r) * Math.max(0.0, 1 - k / (one * .8))).toInt().toShort() }
        val t = android.media.AudioTrack.Builder().setAudioAttributes(sort).setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(r).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build()).setTransferMode(android.media.AudioTrack.MODE_STATIC).setBufferSizeInBytes(s.size * 2).build(); t.write(s, 0, s.size); t.play(); h.postDelayed({ t.release() }, 250L * n + 300) }
    fun battery() = ctx.getSystemService(BatteryManager::class.java).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)

    /** For a screen that opens while a ride is already on. */
    fun state(): JSONObject { val o = JSONObject(); val l = java.util.concurrent.CountDownLatch(1); on { o.put("active", active).put("host", host).put("code", code).put("name", name).put("start", started).put("id", id).put("hostId", hostId).put("spot", spot).put("ask", left).put("askTest", trial).put("may", myMay).put("crash", feel != null).put("ear", ear?.pieces ?: -1).put("hears", ear?.ready == true).put("mic", micOn).put("line", line?.state ?: -1).put("way", line?.way ?: -1).put("call", onCall).put("mode", am.mode).put("hifi", hifi).put("talk", talk).put("mics", am.activeRecordingConfigurations.size).put("alone", alone).put("waiting", waiting).put("again", replay != null).put("peers", JSONArray(peers.values.map { it.json().put("pos", spots[it.id]).put("packets", it.packets).put("way", it.way).put("energy", it.energy).put("level", it.level).put("unacked", it.unacked.size).put("may", if (myMay.isEmpty()) 0 else if (it.id in coming) 2 else if (it.unacked.containsKey(myMay)) 0 else 1) })); l.countDown() }; l.await(2, java.util.concurrent.TimeUnit.SECONDS); return o }
}

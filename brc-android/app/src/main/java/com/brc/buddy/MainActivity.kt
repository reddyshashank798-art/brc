package com.brc.buddy

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import org.json.JSONArray
import org.json.JSONObject

private const val HOME = "file:///android_asset/index.html"

class MainActivity : Activity() {
    lateinit var web: WebView
    private val sink: (JSONObject) -> Unit = { o -> runOnUiThread { web.evaluateJavascript("window.brc&&brc($o)", null) } }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b); Ride.init(this); Tiles.tidy(this); web = WebView(this); web.setBackgroundColor(0xff05080b.toInt())
        val box = FrameLayout(this); box.setBackgroundColor(0xff05080b.toInt()); box.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT); setContentView(box)
        // keep clear of the status bar, the camera hole and the keyboard
        box.setOnApplyWindowInsetsListener { v: View, i: WindowInsets -> if (Build.VERSION.SDK_INT >= 30) { val s = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); WindowInsets.CONSUMED } else i }
        web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false; allowFileAccess = false; allowContentAccess = false; blockNetworkLoads = true; textZoom = (resources.configuration.fontScale * 100).toInt().coerceIn(100, 130) }
        web.isVerticalScrollBarEnabled = false; web.overScrollMode = View.OVER_SCROLL_NEVER
        web.webViewClient = object : WebViewClient() { override fun shouldInterceptRequest(w: WebView, r: WebResourceRequest) = Tiles.get(this@MainActivity, r.url)
            override fun shouldOverrideUrlLoading(w: WebView, r: WebResourceRequest): Boolean { if (r.url.toString() == HOME) return false; if (r.url.scheme == "tel") try { startActivity(Intent(Intent.ACTION_DIAL, r.url)) } catch (_: Exception) {}; return true } }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.addJavascriptInterface(Api(), "Native"); web.loadUrl(HOME); Ride.ui = sink; Update.tell = sink; Ride.face = facing; if (Ride.asking) face(true); Ride.web = java.lang.ref.WeakReference(web)
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT) { back() }
    }
    private fun back() = sink(JSONObject().put("e", "back"))
    @Deprecated("") override fun onBackPressed() = back()
    override fun onStart() { super.onStart(); Ride.visible = true; if (Ride.asking) face(true); Ride.shown(); Update.shown(this) }
    /** Over the lock screen, with the screen on: only while the crash question or your own mayday is open. */
    @Suppress("DEPRECATION") private fun face(b: Boolean) { urgent = b; lit(); if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(b); setTurnScreenOn(b) } else { val f = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON; if (b) window.addFlags(f) else window.clearFlags(f) } }
    private val facing: (Boolean) -> Unit = { b -> runOnUiThread { face(b) } }
    override fun onResume() { super.onResume(); Update.front = true }
    override fun onPause() { Update.front = false; super.onPause() }
    override fun onStop() { Ride.visible = false; Ride.hidden(); super.onStop() }
    private var stay = false; private var urgent = false
    private fun lit() { if (stay || urgent) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    override fun onDestroy() { if (Ride.ui === sink) Ride.ui = null; if (Update.tell === sink) Update.tell = null; if (Ride.face === facing) Ride.face = null; web.destroy(); super.onDestroy() }
    override fun onRequestPermissionsResult(c: Int, p: Array<String>, r: IntArray) { if (c == 2) { val ok = Where.allowed(this); Ride.place(ok); sink(JSONObject().put("e", "placed").put("ok", ok)) } else sink(JSONObject().put("e", "perm").put("ok", mic())) }
    private fun has(p: String) = checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED
    private fun mic() = has(Manifest.permission.RECORD_AUDIO)

    /** Android 10 and newer let an app add its own pictures without asking for anything. */
    private fun savePicture(b: ByteArray): Uri? { if (Build.VERSION.SDK_INT < 29) return null; val v = android.content.ContentValues().apply { put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, "BRC ride ${java.text.SimpleDateFormat("yyyy-MM-dd HH.mm.ss", java.util.Locale.US).format(java.util.Date())}.png"); put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png"); put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, "Pictures/BRC") }
        val u = contentResolver.insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v) ?: return null; return try { contentResolver.openOutputStream(u)!!.use { it.write(b) }; u } catch (e: Exception) { contentResolver.delete(u, null, null); null } }

    /** Everything the screens may ask of the phone. */
    inner class Api {
        @JavascriptInterface fun ready() = runOnUiThread { val l = ArrayList<String>(); if (!mic()) l += Manifest.permission.RECORD_AUDIO; if (Build.VERSION.SDK_INT >= 31 && !has(Manifest.permission.BLUETOOTH_CONNECT)) l += Manifest.permission.BLUETOOTH_CONNECT; if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) l += Manifest.permission.POST_NOTIFICATIONS; if (mic()) sink(JSONObject().put("e", "perm").put("ok", true)) else requestPermissions(l.toTypedArray(), 1) }
        @JavascriptInterface fun begin(host: Boolean, code: String, name: String, me: String, crew: String, start: String) { if (mic()) Ride.begin(host, code, name, JSONObject(me), JSONArray(crew), start.toLongOrNull() ?: 0) }
        /** Asks Android for the location, then shares it with the group during rides. */
        @JavascriptInterface fun askPlace() = runOnUiThread { if (Where.allowed(this@MainActivity)) { Ride.place(true); sink(JSONObject().put("e", "placed").put("ok", true)) } else requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 2) }
        @JavascriptInterface fun showMe(b: Boolean) { Ride.place(b) }
        @JavascriptInterface fun where() = JSONObject().put("allowed", Where.allowed(this@MainActivity)).put("on", Where.switchedOn(this@MainActivity)).put("net", Tiles.online(this@MainActivity)).toString()
        @JavascriptInterface fun placeSettings() = runOnUiThread { try { startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)) } catch (_: Exception) {} }
        /** Opens the phone's own map app, such as Google Maps, with the way to a friend. */
        @JavascriptInterface fun goTo(la: Double, lo: Double, name: String) = runOnUiThread { try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0?q=$la,$lo(${Uri.encode(name)})"))) } catch (_: Exception) { sink(JSONObject().put("e", "nomaps")) } }
        @JavascriptInterface fun started(at: String) { Ride.started(at.toLong()) }
        @JavascriptInterface fun leave() { Ride.leave() }
        @JavascriptInterface fun look(b: Boolean) { Ride.look(b) }
        @JavascriptInterface fun say(to: String, o: String) { Ride.say(to, JSONObject(o)) }
        @JavascriptInterface fun allow(id: String, yes: Boolean) { Ride.allow(id, yes) }
        @JavascriptInterface fun kick(id: String) { Ride.kick(id) }
        @JavascriptInterface fun mic(b: Boolean) { Ride.mic(b) }
        @JavascriptInterface fun vol(id: String, v: Int) { Ride.vol(id, v) }
        @JavascriptInterface fun hear(b: Boolean) { Ride.hear(b) }
        @JavascriptInterface fun again(id: String) { Ride.again(id) }
        @JavascriptInterface fun againStop() { Ride.stopAgain() }
        @JavascriptInterface fun sound(speaker: Boolean, duck: Boolean) { Ride.sound(speaker, duck) }
        /** Music first: the helmet keeps playing music in full quality, and its microphone opens only for talking. */
        @JavascriptInterface fun musicFirst(b: Boolean) { Ride.musicFirst(b) }
        @JavascriptInterface fun talk(b: Boolean) { Ride.talk(b) }
        @JavascriptInterface fun helmetRecord() = Ride.helmetRecord()
        @JavascriptInterface fun speak(t: String, big: Boolean) = Ride.speak(t.take(300), big)
        /** Which voice BRC speaks with: voices() answers with the five best on this phone. */
        @JavascriptInterface fun voices() { Ride.speakers() }
        @JavascriptInterface fun voice(id: String, sample: String) { Ride.speaker(id, sample.take(200)) }
        @JavascriptInterface fun moreVoices() = runOnUiThread { for (i in listOf(Intent(android.speech.tts.TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA), Intent("com.android.settings.TTS_SETTINGS"))) try { startActivity(i); return@runOnUiThread } catch (_: Exception) {} }
        @JavascriptInterface fun hush() { Ride.hush() }
        @JavascriptInterface fun crash(yes: Boolean, blood: String) { Ride.crash(yes, blood) }
        @JavascriptInterface fun ears(yes: Boolean, words: String) { Ride.ears(yes, words) }
        @JavascriptInterface fun cams() = Ride.camList()
        @JavascriptInterface fun camsOn(yes: Boolean, miles: Boolean) { Ride.camsOn(yes, miles) }
        @JavascriptInterface fun camGone(key: String) { Ride.camGone(key) }
        @JavascriptInterface fun camStill(key: String) { Ride.camStill(key) }
        @JavascriptInterface fun camShare() { Ride.camShare() }
        @JavascriptInterface fun camWipe() { Ride.camWipe() }
        @JavascriptInterface fun goOn() { Ride.goOn() }
        @JavascriptInterface fun tryCrash() { Ride.ask(true) }
        @JavascriptInterface fun fine() { Ride.fine() }
        @JavascriptInterface fun help() { Ride.help(false) }
        @JavascriptInterface fun feels() = Feel.has(this@MainActivity)
        /** New versions: look for one, get it, or open the download page. */
        @JavascriptInterface fun updateLook(asked: Boolean) { Update.look(asked) }
        @JavascriptInterface fun updateGet() { Update.get(this@MainActivity) }
        @JavascriptInterface fun updateAllow() = runOnUiThread { Update.allow(this@MainActivity) }
        @JavascriptInterface fun updatePage() = runOnUiThread { Update.page(this@MainActivity) }
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun beep(f: Int, n: Int) { Ride.beep(f, n) }
        @JavascriptInterface fun state() = Ride.state().toString()
        @JavascriptInterface fun online() = BuildConfig.ONLINE.isNotEmpty()
        @JavascriptInterface fun phone() = JSONObject().put("bat", Ride.battery()).put("headset", Ride.headset() ?: "").put("free", getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)).toString()
        @SuppressLint("BatteryLife") @JavascriptInterface fun keep() = runOnUiThread { try { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) } catch (_: Exception) {} }
        @JavascriptInterface fun appSettings() = runOnUiThread { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }
        @JavascriptInterface fun awake(b: Boolean) = runOnUiThread { stay = b; lit() }
        @JavascriptInterface fun share(t: String) = runOnUiThread { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), "Invite riders")) }
        /** The numbers and the road of the last ride, for the ride card. */
        @JavascriptInterface fun trip() = Ride.trip()
        /** Puts the ride card into the phone's pictures, and opens the share list when asked. Nothing leaves the phone by itself. */
        @JavascriptInterface fun picture(b64: String, share: Boolean) { kotlin.concurrent.thread { val u = try { savePicture(android.util.Base64.decode(b64, 0)) } catch (e: Exception) { android.util.Log.w("BRC", "picture $e"); null }
            runOnUiThread { sink(JSONObject().put("e", "pic").put("ok", u != null)); if (share && u != null) startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).also { it.clipData = android.content.ClipData.newRawUri("", u) }, "Share your ride")) } } }
        @JavascriptInterface fun min() = runOnUiThread { moveTaskToBack(true) }
    }
}

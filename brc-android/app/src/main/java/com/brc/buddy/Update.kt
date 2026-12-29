package com.brc.buddy

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * New versions of BRC. The website has a small file, version.json, that names the newest one. If it is newer than this one, the rider sees a popup.
 * Nothing is downloaded before they tap Update, nothing happens during a ride, and Android itself only accepts an app that is signed with the same key.
 */
internal object Update {
    private class New(val code: Int, val name: String, val apk: String, val size: Long, val sha: String, val news: List<String>)
    @Volatile private var next: New? = null
    @Volatile private var busy = false
    @Volatile private var confirm: Intent? = null // Android's own question, waiting until BRC is on the screen again
    @Volatile var tell: ((JSONObject) -> Unit)? = null
    private fun say(s: String, f: JSONObject.() -> Unit = {}) { tell?.invoke(JSONObject().put("e", "update").put("s", s).apply(f)) }
    private fun open(u: String) = (URL(u).openConnection() as HttpURLConnection).apply { connectTimeout = 12_000; readTimeout = 20_000; useCaches = false; instanceFollowRedirects = true }
    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }

    /** asked: the rider tapped "Check for a new version", so an answer is due in any case. */
    fun look(asked: Boolean) { val from = BuildConfig.UPDATES; if (from.isEmpty()) { if (asked) say("none"); return }
        Thread { try {
            val c = open(from + "version.json"); val t = try { check(c.responseCode == 200) { "answer ${c.responseCode}" }; c.inputStream.use { i -> String(i.readNBytesOld(20_000)) } } finally { c.disconnect() }
            val o = JSONObject(t); val l = o.optJSONArray("news") ?: JSONArray()
            val n = New(o.getInt("code"), o.getString("name"), o.getString("apk"), o.getLong("size"), o.getString("sha256").lowercase(), (0 until minOf(l.length(), 6)).map { l.getString(it).take(160) })
            check(Regex("[0-9][0-9.]{0,11}").matches(n.name) && Regex("[A-Za-z0-9._-]+\\.apk").matches(n.apk) && n.size in 1_000_000..200_000_000L && Regex("[0-9a-f]{64}").matches(n.sha)) { "not a version file" }
            if (n.code > BuildConfig.VERSION_CODE) { next = n; say("new") { put("name", n.name); put("code", n.code); put("mb", (n.size + 500_000) / 1_000_000); put("news", JSONArray(n.news)); put("asked", asked) } } else if (asked) say("none")
        } catch (e: Exception) { Log.w("BRC", "update look $e"); if (asked) say("offline") } }.start() }
    private fun java.io.InputStream.readNBytesOld(max: Int): ByteArray { val o = java.io.ByteArrayOutputStream(); val b = ByteArray(4096); while (o.size() < max) { val n = read(b); if (n < 0) break; o.write(b, 0, n) }; return o.toByteArray() }

    // Android asks once whether BRC may install apps. BRC asks for it before the download, and goes on by itself when the rider comes back from that setting
    @Volatile private var wait = 0L
    private fun may(c: Context) = c.packageManager.canRequestPackageInstalls()
    fun allow(a: Activity) { wait = android.os.SystemClock.elapsedRealtime(); try { a.startActivity(Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName))) } catch (e: Exception) { Log.w("BRC", "update allow $e"); wait = 0; say("fail") } }

    fun get(c: Context) { val n = next ?: return look(true); if (busy || Ride.active) return; if (!may(c)) return say("allow"); busy = true; val x = c.applicationContext
        Thread { var why = "fail"; try {
            val f = File(x.cacheDir, "update.apk"); if (!good(f, n)) { why = "offline"; load(f, n); why = "fail"; check(good(f, n)) { "the file is not the one that was announced" } }
            if (Ride.active) say("ride") else { say("install"); install(x, f) }
        } catch (e: Exception) { Log.w("BRC", "update $e"); say(why) } finally { busy = false } }.start() }
    private fun load(f: File, n: New) { val c = open(BuildConfig.UPDATES + n.apk); try { check(c.responseCode == 200) { "answer ${c.responseCode}" }; var sum = 0L; var shown = -1; say("load") { put("p", 0) }
        c.inputStream.use { i -> f.outputStream().use { o -> val b = ByteArray(65536); while (true) { val r = i.read(b); if (r < 0) break; o.write(b, 0, r); sum += r; check(sum <= n.size) { "too long" }; val p = (sum * 100 / n.size).toInt(); if (p >= shown + 2) { shown = p; say("load") { put("p", p) } } } } } } finally { c.disconnect() } }
    private fun good(f: File, n: New): Boolean { if (f.length() != n.size) return false; val m = MessageDigest.getInstance("SHA-256"); f.inputStream().use { i -> val b = ByteArray(65536); while (true) { val r = i.read(b); if (r < 0) break; m.update(b, 0, r) } }; return hex(m.digest()) == n.sha }

    private fun install(c: Context, f: File) { val pi = c.packageManager.packageInstaller; for (s in pi.mySessions) try { pi.abandonSession(s.sessionId) } catch (_: Exception) {}
        val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply { setAppPackageName(c.packageName); setSize(f.length()); if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) }
        val id = pi.createSession(p); pi.openSession(id).use { s -> s.openWrite("brc", 0, f.length()).use { o -> f.inputStream().use { it.copyTo(o, 65536) }; s.fsync(o) }
            c.getSharedPreferences("brc", 0).edit().putInt("updating", next?.code ?: 0).commit()
            s.commit(PendingIntent.getBroadcast(c, 7, Intent(c, UpdateNews::class.java), PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)).intentSender) } }

    /** What Android says about it. */
    @Suppress("DEPRECATION") fun answer(c: Context, i: Intent) { when (val s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, 99)) {
        PackageInstaller.STATUS_PENDING_USER_ACTION -> { confirm = i.getParcelableExtra(Intent.EXTRA_INTENT); if (Ride.visible) shown(c) else note(c, "BRC update is ready", "Tap to install it.") }
        PackageInstaller.STATUS_SUCCESS -> {}
        PackageInstaller.STATUS_FAILURE_ABORTED -> { done = asks; say("later") }
        else -> { done = asks; Log.w("BRC", "update refused $s ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}"); say(if (s == PackageInstaller.STATUS_FAILURE_BLOCKED) "blocked" else if (s == PackageInstaller.STATUS_FAILURE_STORAGE) "full" else "fail") } } }
    /** BRC is on the screen: now Android may ask its question. */
    fun shown(c: Context) { if (wait > 0) { val t = wait; wait = 0; if (may(c) && android.os.SystemClock.elapsedRealtime() - t < 600_000) get(c) }; val i = confirm ?: return; if (Ride.active) return; confirm = null; val from = ++asks; android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ back(from) }, 1500); try { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { Log.w("BRC", "update ask $e"); say("fail") } }
    // the rider can close Android's question without an answer, and then Android says nothing. Back in BRC, the popup offers the update again
    @Volatile var front = false // BRC itself, not Android's question on top of it
    @Volatile private var asks = 0; @Volatile private var done = 0
    private fun back(n: Int) { if (n != asks || done >= n) return; if (front) { done = n; say("later") } else android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ back(n) }, 1500) }
    fun page(a: Activity) { try { a.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.UPDATES))) } catch (_: Exception) {} }
    fun note(c: Context, title: String, text: String) { val nm = c.getSystemService(NotificationManager::class.java); nm.createNotificationChannel(NotificationChannel("update", "New versions", NotificationManager.IMPORTANCE_DEFAULT))
        nm.notify(5, Notification.Builder(c, "update").setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(text).setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c, 5, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)).build()) }
}

/** Android's answers while it installs, and its word that the new version is there: installing closes BRC, so a notification opens it again. */
class UpdateNews : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { if (i.action != Intent.ACTION_MY_PACKAGE_REPLACED) return Update.answer(c, i)
        val p = c.getSharedPreferences("brc", 0); val was = p.getInt("updating", 0); p.edit().remove("updating").apply(); File(c.cacheDir, "update.apk").delete()
        if (was in 1..BuildConfig.VERSION_CODE) Update.note(c, "BRC is updated to version ${BuildConfig.VERSION_NAME}", "Tap to open it.") }
}

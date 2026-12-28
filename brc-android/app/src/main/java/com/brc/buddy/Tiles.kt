package com.brc.buddy

import android.content.Context
import android.net.Uri
import android.util.Log
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** Map pictures from OpenFreeMap, a free service with OpenStreetMap data. Nothing else on the internet can be opened from the screens.
 *  Pictures are kept on the phone, so roads you have already seen also show without internet. */
object Tiles {
    private const val HOST = "tiles.openfreemap.org"
    private const val DAY = 86_400_000L
    /** Did the last try to reach the map service work? */
    @Volatile private var online = true
    fun online(c: Context): Boolean { if (!online) { val m = c.getSystemService(android.net.ConnectivityManager::class.java); if (m.getNetworkCapabilities(m.activeNetwork)?.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true) online = true }; return online }
    private val OPEN = mapOf("Access-Control-Allow-Origin" to "*")
    private fun dir(c: Context) = File(c.cacheDir, "map").apply { mkdirs() }
    private fun name(s: String) = MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
    private fun kind(p: String) = when { p.endsWith(".pbf") -> "application/x-protobuf"; p.endsWith(".png") -> "image/png"; else -> "application/json" }
    private fun give(f: File, path: String) = WebResourceResponse(kind(path), null, 200, "OK", OPEN, f.inputStream())

    fun get(c: Context, u: Uri): WebResourceResponse? {
        if (u.scheme != "https" || u.host != HOST) return null
        val path = u.path ?: ""; val f = File(dir(c), name(u.toString())); val now = System.currentTimeMillis()
        val lasting = path.endsWith(".pbf") || path.endsWith(".png") // these never change under the same address
        if (f.exists() && (lasting || now - f.lastModified() < DAY)) { if (lasting) f.setLastModified(now); return give(f, path) }
        try {
            val k = (URL(u.toString()).openConnection() as HttpURLConnection).apply { connectTimeout = 8000; readTimeout = 12000; setRequestProperty("User-Agent", "BRC-BikeRadioChannel/${BuildConfig.VERSION_NAME} (Android, open source)") }
            try {
                val code = k.responseCode; online = true
                if (code == 200) { val t = File.createTempFile("new", null, dir(c)); k.inputStream.use { i -> t.outputStream().use { i.copyTo(it) } }; t.renameTo(f); return give(f, path) }
                if (!f.exists()) return WebResourceResponse(kind(path), null, if (code in 400..599) code else 404, "Missing", OPEN, ByteArrayInputStream(ByteArray(0)))
            } finally { k.disconnect() }
        } catch (e: Exception) { online = false; Log.i("BRC", "map picture: $e") }
        return if (f.exists()) give(f, path) else WebResourceResponse(kind(path), null, 503, "No internet", OPEN, ByteArrayInputStream(ByteArray(0)))
    }
    /** Keep the store under 80 MB: the pictures not used for longest go first. */
    fun tidy(c: Context) = Thread { val l = dir(c).listFiles()?.sortedBy { it.lastModified() } ?: return@Thread; var all = l.sumOf { it.length() }; if (all > 80_000_000L) for (f in l) { if (all < 60_000_000L) break; all -= f.length(); f.delete() } }.start()
}

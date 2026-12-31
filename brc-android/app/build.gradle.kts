import java.util.Properties

plugins { id("com.android.application") }

val online = (project.findProperty("brc.online") as String?) ?: ""
// where version.json and new versions are. Empty: this build never looks for updates
val updates = (project.findProperty("brc.updates") as String?) ?: ""
val key = Properties().apply { rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) } }

android {
    namespace = "com.brc.buddy"
    compileSdk = 36
    buildToolsVersion = "36.0.0"
    defaultConfig {
        applicationId = "com.brc.buddy"; minSdk = 26; targetSdk = 36; versionCode = (project.findProperty("brc.code") as String?)?.toInt() ?: 17; versionName = (project.findProperty("brc.name") as String?) ?: "0.9.8-beta"
        buildConfigField("String", "ONLINE", "\"$online\""); buildConfigField("String", "UPDATES", "\"$updates\"")
        // -Pbrc.small is only for newer 64-bit phones, -Pbrc.old only for older 32-bit ones; each file is about half the size
        ndk { abiFilters += if (project.hasProperty("brc.small")) listOf("arm64-v8a") else if (project.hasProperty("brc.old")) listOf("armeabi-v7a") else listOf("arm64-v8a", "armeabi-v7a") }
    }
    buildFeatures { buildConfig = true }
    // two and three exist only for testing, so several copies fit on one phone
    flavorDimensions += "copy"
    productFlavors { create("one") { dimension = "copy" }; create("two") { dimension = "copy"; applicationIdSuffix = ".two" }; create("three") { dimension = "copy"; applicationIdSuffix = ".three" } }
    signingConfigs { create("own") { storeFile = rootProject.file("brc.keystore"); storePassword = key.getProperty("password"); keyAlias = "brc"; keyPassword = key.getProperty("password") } }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName(if (key.isEmpty) "debug" else "own") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    packaging { jniLibs { useLegacyPackaging = true } }
    lint { abortOnError = false; checkReleaseBuilds = false }
}

/** The screens are the preview's own files, with real.js in place of the acted-out parts and nothing loaded from the internet. */
abstract class Screens : DefaultTask() {
    @get:InputDirectory abstract val app: DirectoryProperty
    @get:InputDirectory abstract val fonts: DirectoryProperty
    @get:InputDirectory abstract val map: DirectoryProperty
    @get:InputFile abstract val js: RegularFileProperty
    @get:InputFile abstract val place: RegularFileProperty
    @get:InputFile abstract val coms: RegularFileProperty
    @get:InputFile abstract val avatar: RegularFileProperty
    @get:InputFile abstract val far: RegularFileProperty
    @get:InputFile abstract val way: RegularFileProperty
    @get:InputFile abstract val ready: RegularFileProperty
    @get:InputFile abstract val card: RegularFileProperty
    @get:InputFile abstract val css: RegularFileProperty
    @get:Optional @get:InputFile abstract val mine: RegularFileProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @TaskAction fun run() {
        val o = out.get().asFile.apply { deleteRecursively(); mkdirs() }; val a = app.get().asFile
        fun once(s: String, x: String, y: String): String { check(s.split(x).size == 2) { "expected once: $x" }; return s.replace(x, y) }
        // somebody's own changes, copied from the website's editor
        val own = mine.orNull?.asFile?.let { "\ncustom((() => { let yel, glove, sky, fav, MSG;\n" + it.readText() + "\nreturn { yel, glove, sky, fav, msgs: MSG } })());\n" } ?: ""
        File(o, "app.js").writeText(once(File(a, "app.js").readText(), "//REAL\n", once(once(js.get().asFile.readText(), "//PLACE\n", listOf(place, far, way, ready, card).joinToString("\n") { it.get().asFile.readText() }), "//COMS\n", coms.get().asFile.readText() + "\n" + avatar.get().asFile.readText()) + own))
        for (f in listOf("art.js", "map.js")) File(a, f).copyTo(File(o, f))
        for (f in listOf("maplibre-gl.js", "maplibre-gl.css")) File(map.get().asFile, f).copyTo(File(o, "map/$f"))
        fonts.get().asFile.copyRecursively(File(o, "fonts")); File(o, "fonts/fonts.css").delete()
        var h = File(a, "index.html").readText()
        h = h.lines().filterNot { "https://fonts.googleapis.com" in it || "cdnjs.cloudflare.com" in it || "claude:search" in it }.joinToString("\n")
        h = once(h, "</head>", "<style>\n" + File(fonts.get().asFile, "fonts.css").readText() + "\n" + css.get().asFile.readText() + "</style>\n</head>")
        check("https://" !in h) { "page still loads from the internet" }; File(o, "index.html").writeText(h)
    }
}
val screens = tasks.register<Screens>("screens") { app.set(file("../../brc-app")); fonts.set(file("../fonts")); js.set(file("../real.js")); place.set(file("../place.js")); coms.set(file("../coms.js")); avatar.set(file("../avatar.js")); far.set(file("../far.js")); way.set(file("../way.js")); ready.set(file("../ready.js")); card.set(file("../card.js")); map.set(file("../map")); css.set(file("../real.css")); file("../my-brc.js").takeIf { it.exists() }?.let { mine.set(it) } }
androidComponents { onVariants { v -> v.sources.assets?.addGeneratedSourceDirectory(screens, Screens::out) } }

// voice commands: a recogniser that runs on the phone itself. See voice/README.txt
android.sourceSets["main"].assets.srcDir("../voice")
android.androidResources.ignoreAssetsPattern = "!*.aar:!*.py:!bpe.model:!README.txt:!.*"
dependencies { implementation("io.github.webrtc-sdk:android:150.7871.10"); implementation(files("../voice/sherpa-onnx-2.0.4.aar")) }

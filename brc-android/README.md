# BRC: Bike Radio Channel, the Android app

Free and open source under the MIT licence (see LICENSE).

## Make your own version

1. Install a JDK (17 or newer), the Android SDK and Gradle 9.
2. Optional: on the BRC website, change the colour, signs and sky, tap Copy code, and save it here as `my-brc.js`.
3. Voice commands need one 42 MB file that is not included: `voice/README.txt` says where to get it. To change what BRC understands, edit `voice/words.py` and run it.
4. Run `gradle assembleOneRelease`. The app is in `app/build/outputs/apk/one/release`.

Without your own signing key the app is signed with your computer's test key, which is fine for you and your friends. If you share your version more widely, give it its own `applicationId` in `app/build.gradle.kts`, and your own key: put the key in `brc.keystore` with the name `brc`, and write `password=...` in `keystore.properties`. **Never share those two files.** Without them, new versions cannot update an installed app.

## Where things are

- `../brc-app` holds the screens, shared with the website. `real.js` replaces the acted-out parts when the app is built.
- `app/src/main/java/com/brc/buddy`: `Ride.kt` voice and messages, `Link.kt` how phones find each other, `Crash.kt` the crash check, `Ear.kt` voice commands, `Cams.kt` saved speed cameras, `CarLine.kt` the ride as a phone call for a car, `RideService.kt` keeps the ride going with the screen off, `MainActivity.kt` the window.
- `brc.online` in `gradle.properties`: address of the online service. Empty means same Wi-Fi or hotspot only. It is a free Firebase Realtime Database with the rules in `online-rules.json`. Notes are locked with the ride code before they leave the phone; voice, messages and locations never go through it.
- `way.js` remembers the road each rider took. It says so when you miss the turning of your group, answers "which way?", and notices who was left at a stop. `ready.js` is the head count "Ready to go?". `card.js` draws the ride card, and holds the list of what BRC never does.
- `far.js` notices when somebody lost the group. Every phone counts the metres it rides and sends them with its place, so the gap is measured by road.
- `Again.kt` is "Hear again": the last words of the others, only in the phone's memory and for two minutes at most.
- `Helmet.kt` keeps the sound in the helmet, `TalkButton.kt` is the helmet's voice assistant button in Music first, and `coms.js` says what the buttons of each intercom do.
- `Update.kt` shows and installs new versions. `brc.updates` in `gradle.properties` is the website it asks, with `version.json` and the app. Empty means it never looks. `brc-site/build.py` writes `version.json`.
- The copies `two` and `three` are for tests only.

Uses WebRTC (BSD licence), sherpa-onnx and its voice model (Apache 2.0), and the Overpass (SIL Open Font License) and Material Symbols (Apache 2.0) fonts.

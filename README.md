# BRC: Bike Radio Channel

> **This branch is a beta, version 0.9.9-beta.** It is not launched: the website and the update popup still give the normal version. New here: a new logo, the leaning B, "Which way did they go?", which tells you when you missed the turning your group took, "Ready to go?", a head count before you leave a stop, a warning when somebody is left at a stop, a private ride card, better hearing of "Hey buddy" right after a friend has talked, a page that says what BRC never does and why, BRC says it when somebody falls far behind or takes another road, "Hear again", which plays the last words of your group once more when you tap it or say "Hey buddy, say again", your own avatar, made of seven parts with a few choices each, and BRC's voice, a choice of up to five voices in Settings.

<img src="logo/brc-logo.svg" alt="BRC crest" width="110">

A free Android app that lets a motorcycle group talk to each other with the phones they already have, without buying helmet intercoms.

**[Open the website](https://reddyshashank798-art.github.io/brc/)** to try the app in your browser, change how it looks, and download it.

## What works in version 0.9.3

- One open voice line for up to 8 riders, over mobile internet, or over one phone's hotspot where there is no signal
- 26 one-tap road signs that every phone reads aloud, and private messages to one rider
- A live map with everyone's distance, and meeting points
- Saved speed cameras: one rider marks a camera, and BRC warns that group about 25 seconds before it next time
- Voice commands: "Hey buddy, low on fuel". The phone does the listening by itself
- A crash check that asks "Are you OK?" and alerts the group if nobody answers
- Mayday with your location
- Music first: a Bluetooth helmet keeps playing music in full quality, you hear the group over it, and its microphone opens when you tap to talk
- Music gets quieter only for alarms and road warnings
- Works with any Bluetooth headset that takes calls, and has button guides for BluArmor, Cardo, Sena, EJEAS, Lexin and Edyell intercoms. Different brands can ride in one group
- New versions show up inside the app
- A mode for someone who follows in a car
- Keeps going with the screen off, and reconnects by itself

## Please read this first

This is a test version. It has been tested on virtual phones, and two real phones have talked over it at home. **It has not been used on a moving bike or in a real car yet.** Some mobile networks may block a direct line between two phones. The crash check can miss a crash, and Mayday only alerts your own group, so always call 112 yourself.

Rules about headsets and camera warnings differ from place to place. Check yours, and never handle the phone while moving.

## What is in here

| Folder | What it holds |
|---|---|
| `brc-app` | The app's screens |
| `brc-android` | The Android app. Its README says how to build your own version |
| `docs` | The website. After changing the app, run `python3 docs/build.py` |
| `logo` | The crest |

## Licence

MIT, see [LICENSE](LICENSE). These parts keep their own licences: WebRTC and MapLibre GL JS (BSD), sherpa-onnx and its voice model (Apache 2.0), Material Symbols (Apache 2.0), and the Overpass, Michroma and Unbounded lettering (SIL Open Font License). Maps are by OpenStreetMap contributors, OpenMapTiles and OpenFreeMap.

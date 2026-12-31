# BRC: Bike Radio Channel

<img src="logo/brc-logo.svg" alt="BRC logo: a leaning letter B" width="110">

A free Android app that lets a motorcycle group talk to each other with the phones they already have, without buying helmet intercoms.

**[Open the website](https://buddyridercom.in/)** to try the app in your browser, change how it looks, and download it.

## What works in version 0.9.9

- One open voice line for up to 8 riders, over mobile internet, or over one phone's hotspot where there is no signal
- 27 one-tap road signs that every phone reads aloud, and private messages to one rider
- A live map with everyone's distance, and meeting points
- Which way did they go? BRC remembers the road your group took, and tells you when you missed their turning
- Ready to go? A head count before you leave a stop, and a warning if somebody is left behind
- A warning when a rider falls far behind, measured by road
- Hear again: the last words of your group once more, by tap or by voice
- Saved speed cameras: one rider marks a camera, and BRC warns that group about 25 seconds before it next time
- Voice commands: "Hey buddy, low on fuel". The phone does the listening by itself
- A crash check that asks "Are you OK?" and alerts the group if nobody answers
- Mayday with your location
- Music first: a Bluetooth helmet keeps playing music in full quality, you hear the group over it, and its microphone opens when you tap to talk
- Music gets quieter only for alarms and road warnings
- Works with any Bluetooth headset that takes calls, and has button guides for BluArmor, Cardo, Sena, EJEAS, Lexin and Edyell intercoms. Different brands can ride in one group
- New versions show up inside the app
- Your own avatar, a choice of voices for BRC, and a private ride card that leaves out where you start and end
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
| `logo` | The logo |

## Licence

MIT, see [LICENSE](LICENSE). These parts keep their own licences: WebRTC and MapLibre GL JS (BSD), sherpa-onnx and its voice model (Apache 2.0), Material Symbols (Apache 2.0), and the Overpass, Michroma and Unbounded lettering (SIL Open Font License). Maps are by OpenStreetMap contributors, OpenMapTiles and OpenFreeMap.

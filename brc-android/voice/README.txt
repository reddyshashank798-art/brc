Voice commands use two free files by the k2-fsa project, both under the Apache License 2.0:
- sherpa-onnx 2.0.4 for Android, https://github.com/k2-fsa/sherpa-onnx/releases/download/v2.0.4/sherpa-onnx-static-link-onnxruntime-2.0.4.aar
  Save it here as sherpa-onnx-2.0.4.aar. SHA-256 0a8a733aeec4da28f0a22375606ee1c7d8b9c7125babd707a9a0d4e3a3975087
- the model sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01-mobile (in the folder model, with shorter file names),
  https://github.com/k2-fsa/sherpa-onnx/releases/download/kws-models/sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01-mobile.tar.bz2
  SHA-256 2e6ac2577310bfa2f4b6b5fab0478b868c9d0b2cb2c51b3e13b50581b588864d
One file is repaired: the encoder in that download was saved with a mistake and stops with an error on a phone. fix-model.py corrects six numbers in it
(the encoder.onnx in the folder model is already corrected).
words.py holds every phrase BRC understands. Change them there and run it.
Nothing you say leaves the phone: the recogniser runs inside the app.

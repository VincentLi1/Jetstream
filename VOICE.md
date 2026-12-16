# Change goals by voice

[Watch the JevOS run](demos/Slipstream-Voice.mp4) · [See every transcript and rule](results/voice-jevos.json) · [Inspect the browser traces](results/voice-jevos-traces.json)

Listen to the first command. The voice says “Head towards the tail.” Whisper hears “Hit towards the tail.” JevOS still selects `seek tail`. The colored board keeps updating during speech and compilation. The video combines recorded browser canvas frames, actual input audio and timing overlays at real speed.

## Try it on a Mac

Use Apple Silicon, Python 3.11, Node.js and Chrome. Run these commands in the extracted project directory. Setup downloads packages and a checksum-verified [Whisper base.en Q5 model](https://huggingface.co/ggerganov/whisper.cpp) of about 57 MiB.

```sh
bash setup-voice.sh
zsh 'Start Voice.command'
```

This starts the smaller grammar version. Choose **Start run**, tap **Talk**, say “Follow the tail” in Snake, then tap **Send**. Allow microphone access if prompted. You can also select [a sample WAV](demos/voice/grammar/) for the corresponding scene. Stop the server with Control-C before switching versions.

To match the main video, add [JevOS](SLOW.md) and open the local URL printed in Terminal. Keep that session URL private.

```sh
bash setup-jevos.sh
PYTHON="$PWD/.decision-env/bin/python" node guard.js serve-voice .decision-model
```

The guard checks memory before launch and during the session. If it refuses to start, close unused applications and retry. The server listens on loopback for up to 15 minutes or 100 requests. Audio is limited to eight seconds and processed in memory. The separate browser speech feature in standalone Lab.html can use an external provider.

## Reproduce the scripted run

With a fresh server running, open a second terminal in the project directory. Use the full local URL ending in `/lab` below. For the grammar version, launch `PYTHON="$PWD/.decision-env/bin/python" node guard.js serve-whisper .decision-model` directly to see its URL.

```sh
npm install --no-save --package-lock=false playwright@1.58.2
VOICE_URL='paste the local URL here' node voice-bench.js > voice-run.json
```

The runner plays three WAVs per simulation in headless Chrome. Only audio enters the recognizer. The runner compares returned rules with the expected plans after playback. The clips use [Piper Lessac medium](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/lessac/medium), converted to 16 kHz mono. We selected the recognizer after pilot tests. We also tested Talk and Send separately with a Chromium virtual microphone. Real speakers, room noise and an iPhone microphone remain untested.

## Timing on a 16 GB M1 Pro

The main run used a 10 Hz controller. It recorded 371 ticks and zero missed decision deadlines. Times below are medians over the same nine commands.

| Interval | Median |
|---|---:|
| Whisper transcription on the Mac | 110 ms |
| JevOS rule rewrite and validation | 75 ms |
| Playback end to first decision under the new rule | 283 ms |
| Playback end to first decision differing from the old rule | 320 ms |

The browser starts the response clock at the playback-end callback. It includes local transport, transcription, rewriting, waiting for a tick and deciding. It excludes the duration of speech, microphone endpoint detection and display latency. A wait counts as a decision. To measure a change, we compare the new and previous policies on the same frame. The slowest first decision took 367 ms. The slowest differing decision took 1.46 seconds.

The [grammar video](demos/Slipstream-Voice-Grammar.mp4) used [separately rehearsed phrases](demos/voice/grammar/), adjusted after recognition errors. It scored [9/9 with a 149 ms median](results/voice-grammar.json) across [351 ticks](results/voice-grammar-traces.json). The two scripts differ, so their times cannot establish a model speedup.

The [54-instruction text test](SLOW.md) measures broader phrasing and compiler time alone. The [visual reaction test](COMPARISON.md) starts at a visual cue and ends at a synthetic click. Neither provides a matched comparison with Skydive.

# How often can the agent decide?

[Watch the new Snake cut](demos/Snake-Kokoro.mp4) · [Inspect the three voice commands](results/voice-kokoro.json) · [Download the input WAVs](demos/voice/kokoro/)

The 14-second edit uses Kokoro Heart for the voice, local Whisper for transcription and the grammar for rule changes. All three clips produced the expected transcript and rule. The visual controller kept running at a configured 10 Hz with no missed deadlines in 123 ticks. An earlier phrase, “Now go back to collecting food,” transcribed correctly but failed the grammar. The shorter “Collect the food” made the cut. This is a scripted demonstration.

## Three different measurements

1. **Game loop.** In a [separate Snake run](results/throughput-snake.json) at a requested 30 Hz, the browser completed 299 of 301 decisions over 10.30 seconds. That is 29.0 completed decisions per second, with two missed deadlines. Median draw-to-decision time was 3.5 ms. The shared grid controller uses pixel extraction and move scoring. It makes no per-frame language model call.
2. **Decision throughput.** The JevOS stress test draws a 384 × 384 canvas, reads back pixels, locates a bright object and asks the model one binary question per frame, even when colors repeat. It waits for each result before drawing the next frame. The model receives RGB text. This test excludes display refresh, speech and clicks.
3. **Say the color.** Before any trial, the slow stage scores a supplied vocabulary against the instruction. The fast stage scores the selected alternatives against a sampled pixel expressed as RGB text. Each candidate costs one binary inference. The browser then plays the selected recorded word. See [the separate click experiment](DECISIONS.md#browser-results-with-raw-rgb) for a different endpoint.

## Run on Apple Silicon

Follow [JevOS setup](DECISIONS.md) and install Chrome and Playwright. Run each command separately, with the memory guard enabled by default for model workers.

```sh
export PYTHON="$PWD/.decision-env/bin/python"
export DECISION_DIR="$PWD/.decision-model"
export SLIPSTREAM_METAL=1
node throughput.cjs snake > snake-speed.json
node throughput.cjs jevos > model-speed.json
node say-color.cjs > color-run.json
node --test tests.js options.test.cjs
```

[Compilation](compile-options.cjs) and [selection](choose.cjs) take caller-supplied observations, questions and IDs. The [test fixture](say-color.cjs) owns the palette, screen sample, prompt, speech files and scoring. It supplies a five-word vocabulary containing three requested labels and two distractors. It never supplies the trial sequence to the model. A tie abstains. Report missing labels, abstentions and errors over all 30 trials.

The clock starts in the animation callback before drawing. Decision time ends when the browser receives the answer. Audio onset is the first Web Audio analyser sample above 1% amplitude, measured by polling. It excludes physical display and speaker delays. Recordings use Kokoro Heart at 24 kHz. This tests cached speech playback. For a fair external comparison, use identical choices, stimuli, speech conditions and a shared capture clock on both systems.

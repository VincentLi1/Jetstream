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

## Screen sampling

In the [recorded JevOS experiment](results/reaction-jevos.json), the two fixed-target blocks contained 518 and 548 screenshots. We approximate each block’s duration from its start to the last green cue plus the [one-second response window](Probes.html). That gives 18.263 and 19.196 seconds, or 1,066 captures in about 37.46 seconds. The estimated rate is **28.5 screenshots per second**. The capture loop and page timers start and stop slightly apart.

The [browser runner](reaction.cjs) skips model calls on unchanged colors. Those 1,066 samples triggered 40 model requests, including waits. The 1 Hz setting controls the green window. Neither it nor the capture rate gives the time to act. The 55.7 ms median measures the interval from the green animation callback to the synthetic click handler over 20 hits.

[OpenAI’s Skydive announcement](https://openai.com/index/meet-skydive/) reports relative response speeds against earlier ChatGPT computer use. It gives no screen sampling frequency or absolute median for this task. A head-to-head test would need the same target schedule, timing endpoints and input path.

### Reading the Skydive scoreboard

See the [60-second blue-square reconstruction](TARGETS.md) for the closest available task.

[Orfloat’s Figure 5](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks) reproduces OpenAI’s target demo. The [final scoreboard](https://media.orfloat.com/notes/openai-skydive/targets-1080p-d813000affa2.mp4#t=60) shows 210 hits at 276 ms average on Default and 322 hits at 178 ms on Fastest in 60 seconds. That works out to 3.50 and 5.37 successful clicks per second. Those numbers measure output throughput. They do not tell us how often Skydive samples the screen.

For a separate color-change experiment with JevOS, filter [the JevOS traces](results/reaction-jevos.json) to batches with `moving: true` and average all 20 `trial.events[].ms` values. The target changes location between trials. The mean was 57.43 ms, versus 58.54 ms in the fixed-position blocks. The different stimuli, localization and click paths prevent a direct speedup claim.

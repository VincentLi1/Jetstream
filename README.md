# Slipstream

**Change the goal by voice while the agent keeps playing.** Watch two scouts start in the same maze. Only one gets new instructions. It reverses twice and leaves the key behind.

**$0 in cloud inference fees · 55.7 ms median visual reaction across 20 fixed targets**

[![Watch the two maze runs diverge on the first voice command](demos/maze-compare.jpg)](demos/Slipstream-Visual.mp4)

**[Watch the one-minute demo](demos/Slipstream-Visual.mp4)** · [Download the private preview](https://github.com/VincentLi1/Slipstream/archive/refs/heads/preview/voice-readme.zip) · [Paired maze traces](results/maze-paired.json) · [What transfers](#what-transfers)

Snake and the maze use local Whisper, a command grammar and the same grid controller. Each simulation supplies its own object labels, colors and controls. In the [maze comparison](results/maze-paired.json), both runs made the same first 12 moves. After the two voice clips ended, the controller changed its decisions in 225 ms and 136 ms.

The silent chapter replays the first four [fixed-target trials](results/reaction-jevos.json) at their original timing. The browser located the target and JevOS chose click or wait from RGB values. It hit 20/20 with zero false clicks. The [Human Benchmark median](https://humanbenchmark.com/tests/reactiontime?sfns=mo) of 273 ms is 4.9 times the 55.7 ms median here. The setups differ. Synthetic clicks skip physical display and mouse delays.

### Separate voice benchmark

In the [nine-command run](VOICE.md), the median time from playback end to first decision was **283 ms**. On a 16 GB M1 Pro Mac, local Whisper and JevOS produced the intended rules for **9 of 9 scripted voice commands**. Whisper got 8 transcripts exactly right. The first decision can repeat the previous move. A decision that differed from the old rule took **320 ms** at the median and up to **1.46 s**. These numbers come from one run with synthetic speech. Hardware and electricity costs are excluded.

[Watch the shorter Snake cut with Kokoro](demos/Snake-Kokoro.mp4) · [How fast does the controller run?](FAST.md)

## Try it in a minute

1. Unzip the download. Open **Lab.html** in Chrome. The GitHub file view only shows the source.
2. Press **Start run**. While Snake moves, type `seek food and stay upper` and press **Apply**.
3. Switch to `chase tail`. Watch **Active rules**, **Rewrite** and **First decision** change. Press **Esc** to stop, then try Courier or Prism rally.

For **local voice control**, follow the [Mac setup](VOICE.md), then choose **Talk** and **Send** or play a supplied WAV.

The standalone HTML file uses a small command grammar. Arrow keys take manual control. Hiding the tab stops the run. For flexible wording on Apple Silicon, [run JevOS or Qwen 3B locally](SLOW.md). The [original MLX setup](#optional-local-model) is also available. Check the active rules because a model can reverse an instruction.

In [54 policy rewrites](SLOW.md#results), JevOS matched 48 expected plans with a 113.5 ms median compiler time. Qwen2.5 3B IQ2_M matched 49 at 255.8 ms. These are authored examples with an existing object list. The camera, display and desktop are outside this test.

| Explore | What to open after downloading |
|---|---|
| Compare your reaction time | [Reaction.html](Reaction.html) |
| Replay nine scored hand-gesture rounds | [Match.html](Match.html) · [Video](demos/Slipstream-RPS.mp4) |
| Inspect the original Snake prototype | [Snake.html](Snake.html) · [Video](demos/Slipstream-Snake.mp4) |
| Compare decision models | [JevOS and Qwen](DECISIONS.md) · [Raw data](results/) |
| Review the evidence | [Gesture tests](VISION.md) · [Held-out evaluator](holdout/evaluate.py) · [Six alternatives](COMPARISON.md) · [Roadmap](PLAN.md) |

## Try it on iPhone

Open **Pair iPhone.command** on the Mac, scan the code on trusted Wi-Fi and tap **Start run → Dictate**. Use the iPhone keyboard microphone, then tap **Apply**. The phone runs the simulation. JevOS can handle instructions on the Mac. [Pairing, voice and privacy](PHONE.md)

## What transfers

The shared engine reads grid-cell colors and scores arrow moves using distance, reachability, obstacles, regions and recent motion. It ran on Snake, Prism rally and Courier. In a separate Gymnasium FrozenLake test it won 40/40 deterministic trials **after manual calibration**, 4/40 slippery trials and 0/80 with the prior game's calibration.

The engine is bounded to visual grid tasks. It does not discover arbitrary controls or understand unfamiliar software on its own. The simulations, palette definitions and scoring adapters are task-specific. The original [Snake controller](src/agent.js) is retained for comparison and is absent from the Lab worker.

```mermaid
flowchart LR
  S[Speech] --> H[Local Whisper]
  H --> C[Grammar or local model]
  T[Text] --> C
  C --> V[Validate new rules]
  V -->|At next tick| R[Versioned runtime]
  P[Rendered crop] --> W[Pixel worker]
  R --> W
  W --> G[Version, deadline and key gate]
  G --> A[Canvas key event]
  A --> P
```

### Compose rules

Use a visible label with **seek** or **avoid**. Use **stay** with upper, lower, left, right, center or perimeter. Horizontal controls also support **align** and **intercept**. Join up to four rules with “and”. In grammar mode add a weight to a rule, for example `seek parcel and stay left weight 2`. The calibration panel allows new object names, colors, roles and control sets. No scripts are accepted.

**Dry run** records proposals without dispatch. **Export trace** saves timing, proposed actions, policy changes and evaluator metrics. No screenshots, voice or raw typed prompts are saved by the app. The benchmark harness adds its own test prompts.

### Optional local model

Node 22+, Python 3.11 and an Apple Silicon Mac are required for the tested configuration. Use a trusted local copy of [Qwen2.5-Coder-1.5B-Instruct MLX 4-bit](https://huggingface.co/mlx-community/Qwen2.5-Coder-1.5B-Instruct-4bit/tree/b3252a2f97102b1fb1571fec2c9b27219a8536be). Weights are separate. From the project directory run

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
export PYTHON="$PWD/.venv/bin/python"
export MODEL="/absolute/path/to/local/checkpoint"
node guard.js check
node guard.js serve "$MODEL"
```

Append `/lab#grounded` to the private loopback URL printed by the server. During play, select **MLX grounded** to bind named objects and classify each clause. Initial rules use the grammar. The two other MLX modes are experimental token decoders. They produced frequent semantic errors, including reversed intent. Use the grammar when precise wording matters. A valid program can still be wrong.

The server receives instructions and a label list, never frames. It stops after 15 minutes or Control-C and caps requests at 100. The [16 GiB memory guard](guard.js) admits a single model at normal pressure with 4 GiB reserve plus weights and 800 MiB overhead. It polls every 250 ms, terminates on pressure or low reserve and caps worker RSS at 1,792 MiB. This reduces OOM risk without guaranteeing safety from unrelated or sudden allocations. If declined, use the standalone version. No cloud fallback.

### Reproduce the tests

```sh
node build.js
node --test tests.js
node guard.js replay > replay-run.json
npm install --no-save --package-lock=false playwright@1.58.2
TRACE=grammar-run.json node lab-browser.js
node summary.js grammar-run.json
```

The browser harness uses installed Chrome. To benchmark a running server, set LAB_URL to its URL ending in `/lab` and run

```sh
export LAB_URL="http://127.0.0.1:PORT/session/TOKEN/lab"
ENGINE="MLX grounded" MODEL_ID=1.5B TRACE=live-run.json node lab-browser.js
ENGINE="MLX grounded" MODEL_ID=1.5B PARAPHRASES=1 TRACE=phrasing-run.json node lab-browser.js
FORMAT=grounded AXIS=1 CASES=transfer.json node eval-text.js
node summary.js live-run.json phrasing-run.json
```

The held-out test uses a separate virtual environment and requires no MLX model or desktop permissions.

```sh
python3.11 -m venv .gym
.gym/bin/python -m pip install -r holdout/requirements.txt
.gym/bin/python holdout/evaluate.py > lake-run.json
```

### Monitoring and external comparison

Open [Rounds.html](Rounds.html) and choose **Replay fixture**. Change the reward for scissors during the sequence. The fixture uses scripted labels. For a real local recording on macOS with Swift command line tools installed, run

```sh
node monitor/run.js "/absolute/path/to/clip.mp4" > hand-trace.json
```

Open the original clip and then the generated trace in Rounds. Keep one hand on each side of a landscape clip, and remove both between rounds. The extractor samples at 8 Hz for at most five minutes. It uses Apple Vision landmarks and a simple four-finger extension heuristic. The overlay is replayed from timestamped labels. For the learned pose classifier use --learned, or --split for two separate player crops. See the [photo holdout and paired tests](VISION.md). Performance on continuous natural play is unverified.

Open [Probes.html](Probes.html) to measure reaction and number recall with a person or external agent. It does not measure instruction-switch latency. See [methodology](RESEARCH.md) for upstream research and pricing context.

[MIT source](LICENSE) · [CC BY-SA 4.0 media and derived data](MEDIA.md) · Local research prototype. No general desktop access, signed installer or bundled LLM weights. The standalone browser speech option may use your browser’s speech provider. The Mac Whisper session processes audio locally.

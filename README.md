# Slipstream

A local, open-source alternative to OpenAI Skydive for real-time visual control. **Research preview · Tested on a 16 GB M1 Pro Mac.**

**$0 cloud inference fees · 1,775 blue squares in 60 seconds · 30.9 ms mean reaction**

## Think slowly. React quickly.

The slow layer turns a spoken or typed instruction into rules. The fast layer keeps reading pixels and choosing moves while those rules change. In the maze, say “Collect the key,” then “Now seek the exit.” The scout reverses twice and leaves the key behind.

[![Watch Slipstream play Snake, change course in a maze and click blue squares](demos/compiled.jpg)](demos/Slipstream-Compiled.mp4)

**[Watch the 54-second demo](demos/Slipstream-Compiled.mp4)** · [Download the private preview](https://github.com/VincentLi1/Slipstream/archive/refs/heads/preview/voice-readme.zip) · [Quickstart](#try-it-in-a-minute) · [Reproduce the benchmark](TARGETS.md)

## Preview results

| Test | Latency | Performance |
|---|---:|---|
| [Blue squares · Qwen-generated rule](results/targets-compiled.json) | **30.9 ms mean** | 1,775 hits, 0 misses in 60 seconds |
| [Blue squares · JevOS on each target](results/targets-jevos.json) | 61.3 ms mean | 884 hits, 0 misses in 60 seconds |
| [Green cue to synthetic click](results/reaction-jevos.json) | 55.7 ms median | 20/20 fixed targets, zero false clicks |
| [Voice clip end to first decision](VOICE.md) | 283 ms median | 9/9 scripted commands produced the intended rule |
| [Text to validated rules](SLOW.md) | 113.5 ms median | 48/54 JevOS plans matched |

The video uses local Whisper and a grammar for Snake and the maze. The [two maze commands](results/maze-paired.json) changed decisions in 225 ms and 136 ms. The separate nine-command voice test used Whisper and JevOS. The games and click test use manually configured visual inputs. Automatic setup for unfamiliar games is future work.

For blue squares, **Qwen writes one rule before the round**. The instruction becomes `CLICK blue square` in 93 ms after model loading. A reusable color and shape detector then runs locally with no further model calls. The detector and screen region are preconfigured. [See the control tests](TARGETS.md#one-model-call-per-run).

The demo replays the first six and last five seconds of the [60-second round](results/targets-compiled.json). A [second seed](results/targets-compiled-2026.json) yielded 1,752 hits and 0 misses. Open [Targets.html](Targets.html) to play.

[Watch the JevOS fast layer](demos/Slipstream-JevOS.mp4) make a fresh decision on every target. On a separate [instruction test](TARGETS.md#does-the-fast-model-respond-to-changing-instructions), giving JevOS color names instead of RGB numbers improved its score from 74/96 to 96/96 on combined color and position conditions. The browser supplies the visual features.

## How does it compare with Skydive?

| | Slipstream preview | OpenAI Skydive |
|---|---|---|
| Cost | Local inference, no API fees. Hardware and electricity excluded. | Shared plan allowance, then optional purchased credits. Default uses 3,000 credits/hour and Fastest uses 30,000. |
| Blue squares in 60 seconds | [1,775 hits, 30.9 ms mean](results/targets-compiled.json) with a Qwen-generated rule | [322 hits, 178 ms mean on Fastest. 210 hits, 276 ms mean on Default.](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks) |
| Screen sampling | About 28.5 captures/sec in the fixed-target experiment | No sampling rate found in OpenAI’s public documentation. |
| Scope | Configured simulations and controlled tests | General macOS desktop interaction |

[OpenAI’s rate card](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-plus-and-pro-plans) lists 50 and 500 credits per minute after included usage. At an **assumed $0.04 per purchased credit**, that works out to $120/hour on Default and $1,200/hour on Fastest. Actual credit prices can vary. These examples do not price the hours included with a subscription.

Slipstream’s Qwen-generated rule scored **5.51× as many hits** as Skydive Fastest in [OpenAI’s recorded run](https://media.orfloat.com/notes/openai-skydive/targets-1080p-d813000affa2.mp4#t=60), documented in [Orfloat’s Figure 5](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks).[^targets]

[^targets]: Separate runs. We reconstructed the 16 × 16 task with our own random sequence and synthetic browser clicks. Hardware and timing may differ. [Test method](TARGETS.md) · [Screen sampling](FAST.md#screen-sampling)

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
| Inspect the original Snake prototype | [Snake.html](Snake.html) · [Video](demos/Slipstream-Snake.mp4) |
| Compare decision models | [JevOS and Qwen](DECISIONS.md) · [Raw data](results/) |
| Review the evidence | [Gesture tests](VISION.md) · [Held-out evaluator](holdout/evaluate.py) · [Six alternatives](COMPARISON.md) · [Roadmap](PLAN.md) |

## Try it on iPhone

Open **Pair iPhone.command** on the Mac, scan the code on trusted Wi-Fi and tap **Start run → Dictate**. Use the iPhone keyboard microphone, then tap **Apply**. The phone runs the simulation. JevOS can handle instructions on the Mac. [Pairing, voice and privacy](PHONE.md)

## What transfers

The shared engine reads grid-cell colors and scores arrow moves using distance, reachability, obstacles, regions and recent motion. It ran on Snake, Key maze, Prism rally and Courier. In a separate Gymnasium FrozenLake test it won 40/40 deterministic trials **after manual calibration**, 4/40 slippery trials and 0/80 with the prior game's calibration.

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

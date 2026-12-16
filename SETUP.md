# Advanced setup and testing

Start with the [browser demo](README.md#setup-instructions). For the benchmark in the README, follow the [blue squares instructions](TARGETS.md). For voice input, see [local Whisper setup](VOICE.md).

## Compose rules

Use a visible label with **seek** or **avoid**. Use **stay** with upper, lower, left, right, center or perimeter. Horizontal controls also support **align** and **intercept**. Join up to four rules with “and”. In grammar mode add a weight to a rule, for example `seek parcel and stay left weight 2`. The calibration panel allows new object names, colors, roles and control sets. No scripts are accepted.

**Dry run** records proposals without dispatch. **Export trace** saves timing, proposed actions, policy changes and evaluator metrics. No screenshots, voice or raw typed prompts are saved by the app. The benchmark harness adds its own test prompts.

## Optional local model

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

## Reproduce the tests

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

## Monitoring and external comparison

Open [Rounds.html](Rounds.html) and choose **Replay fixture**. Change the reward for scissors during the sequence. The fixture uses scripted labels. For a real local recording on macOS with Swift command line tools installed, run

```sh
node monitor/run.js "/absolute/path/to/clip.mp4" > hand-trace.json
```

Open the original clip and then the generated trace in Rounds. Keep one hand on each side of a landscape clip, and remove both between rounds. The extractor samples at 8 Hz for at most five minutes. It uses Apple Vision landmarks and a simple four-finger extension heuristic. The overlay is replayed from timestamped labels. For the learned pose classifier use --learned, or --split for two separate player crops. See the [photo holdout and paired tests](VISION.md). Performance on continuous natural play is unverified.

Open [Probes.html](Probes.html) to measure reaction and number recall with a person or external agent. It does not measure instruction-switch latency. See [methodology](RESEARCH.md) for upstream research and pricing context.

## Further reading

[Decision models](DECISIONS.md) · [Timing logs](results/) · [Other projects](COMPARISON.md) · [Roadmap](PLAN.md)

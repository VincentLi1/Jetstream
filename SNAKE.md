# Slipstream

A local-first computer-use experiment for Apple Silicon. Steer a running Snake agent with text while a separate controller keeps playing from pixels.

**Try it in Chrome** · Open [Snake.html](Snake.html), select **15 Hz**, and press **Start run**. Type “patrol the outer perimeter” and watch the objective change. Press an arrow key for manual takeover or Esc to stop. No server, model, account or permissions are needed for this version.

![Snake on the right edge of the board with the Perimeter objective active](preview.png)

[Measurements and research](RESEARCH.md) · [Plan](PLAN.md) · [Raw results](results/) · [Visual probes](Probes.html)

## What runs locally

The standalone demo uses word matching and a deliberately delayed 600 ms update to make concurrency visible. Before starting, choose Food, Tail, Perimeter or Upper. During play, type an instruction or click a preset. The optional MLX version routes **in-game text** through a local language model. Buttons select a preset directly. Both versions use the same hand-written movement controller.

In the 15 Hz MLX trial, two decisions continued under the previous policy during a 125 ms routing request. The switch took effect 153 ms after submission. This was a short, single-seed browser trial. The model chose among four objectives. It never saw the board or generated new controllers.

```mermaid
flowchart LR
  User[Text] --> Router[Local router]
  Router --> Check[Validate objective and revision]
  Check -->|Next tick| Policy[Active policy]
  Policy --> Worker
  Board[Canvas] -->|RGBA crop| Worker[Pixel worker]
  Worker --> Gate[Check version, deadline and key]
  Gate -->|Arrow event| Board
  Stop[Escape or stop] -->|Invalidate and terminate| Gate
```

The agent sees a calibrated 384 × 384 canvas crop. A worker extracts colors at cell centers, checks reachable space and ranks legal moves. The harness owns the game state and records scores. It never sends state, seeds, DOM references or future frames to the worker. This tests canvas readback and synthetic game input. It excludes system screen capture, display scanout and OS input latency.

## Reproduce

Use Node 22 or newer in this directory. No npm install is needed for the first four commands.

```sh
node build.js
node --test tests.js
node guard.js check
node guard.js bench > local-run.json
```

For the optional browser sweep, install Google Chrome and run these commands from this project directory.

```sh
npm install --no-save --package-lock=false playwright@1.58.2
node browser.js > browser-run.json
```

The sweep runs 1, 2, 5, 10 and 15 Hz in a fresh headless Chrome instance. It starts with Food and requests Perimeter after four ticks. Use **Export run** in the demo for per-frame metrics. Durations are milliseconds. UI p95 covers the last 100 frames with accepted decisions. Dry run calculates suggestions while the game continues straight. Manual mode allows external keyboard control.

### Optional local model

Use an Apple Silicon Mac, Python 3.11 and a trusted local copy of [Qwen2.5-Coder-1.5B-Instruct 4-bit](https://huggingface.co/mlx-community/Qwen2.5-Coder-1.5B-Instruct-4bit/tree/b3252a2f97102b1fb1571fec2c9b27219a8536be). Set MODEL to the directory containing the configuration, tokenizer and single safetensors file. Weights are not bundled.

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
export PYTHON="$PWD/.venv/bin/python"
export MODEL="/absolute/path/to/local/checkpoint"
node guard.js model "$MODEL"
node guard.js serve "$MODEL"
```

Open the printed temporary URL in Chrome. For an automated sweep, pass that URL as the first argument to `node browser.js` from another terminal. Keep the URL private. Control-C ends the session. The server accepts up to 100 requests over 15 minutes on loopback. It receives short instructions only. On failure, the previous objective stays active. Stop commands bypass inference. Unsupported text can still be misclassified by the forced-choice model.

### Memory policy for 16 GiB

The launcher checks macOS pressure and estimates available memory from free, speculative and inactive pages. It admits one MLX worker at normal pressure with at least 4 GiB reserve plus checkpoint size and 800 MiB overhead. It rejects weights over 950 MiB. During inference it checks every 250 ms and terminates the worker on warning pressure, a lost reserve, failed readings or RSS above 1,792 MiB. MLX receives a 1,200 MiB allocation limit and 64 MiB cache limit. The smaller regression worker has a 64 MiB JS heap and 256 MiB RSS ceiling.

These checks reduce OOM risk. They cannot guarantee headroom between samples or limit unrelated apps, Chrome or all shared GPU allocations. A refusal means leave the model off and use the standalone file. No automatic fallback to hosted services.

## External evaluation

Open [Probes.html](Probes.html) in a visible tab. On Reaction, click the circle once each time it turns green. Frequency controls the green deadline. Waits are randomized separately. On Perception, report the 20 flashed numbers in order. Export the result for each configuration. Record the model, mouse speed, display refresh rate, allowance before and after, missed trials and retries separately. Use identical settings across systems.

Timing starts in the animation callback that changes the page. This is a render submission proxy. Compositor delay is unknown. The probes cannot see an external agent’s capture, transmission or consumed-frame rates. Effective Hz measures correct distinct reports per elapsed second and includes recall. Ordered hits use the longest common subsequence. The probes currently require a person or external agent.

## Scope and license

No desktop control, voice, hosted calls, arbitrary code execution or screenshot retention. This is a browser research prototype. Breakout, gesture scoring, general policy synthesis and a signed Mac application remain future work. [MIT](LICENSE). Freefall was evaluated separately and its source is not bundled. Model licenses apply separately.

# Blue squares

Open [Targets.html](Targets.html) from the downloaded project in Chrome. Start a round and click each blue square as soon as you see it. After 60 seconds, **Save run** exports the event log locally.

## Results on the 16 GB M1 Pro Mac

| 60-second run | Hits | Misses | Mean reaction |
|---|---:|---:|---:|
| [Qwen-generated rule, seed 42](results/targets-compiled.json) | 1,775 | 0 | 30.9 ms |
| [Qwen-generated rule, seed 2026](results/targets-compiled-2026.json) | 1,752 | 0 | 31.5 ms |
| [Palette, seed 42](results/targets-palette.json) | 1,743 | 0 | 30.7 ms |
| [Palette, seed 2026](results/targets-palette-2026.json) | 1,730 | 0 | 31.2 ms |
| Skydive Fastest, recorded by OpenAI | 322 | Unreported | 178 ms |
| Skydive Default, recorded by OpenAI | 210 | Unreported | 276 ms |

[Watch the Qwen demo](demos/Slipstream-Compiled.mp4) or inspect the [earlier palette run](demos/Slipstream-Full-Run.mp4). The videos replay the target positions, click coordinates and timestamps in the browser logs.

## One model call per run

The slow layer receives only the text instruction. We used “Click every blue square as fast as you can.” Local [Qwen2.5-Coder 0.5B Instruct, 4-bit](https://huggingface.co/mlx-community/Qwen2.5-Coder-0.5B-Instruct-4bit/tree/6b16732e5af5cd9bd600186ad59fa618867ef7a4) produced `CLICK blue square` and exited. For seed 42, generation took 92.9 ms. Loading the model took 1.29 seconds. Launch through worker exit took 1.67 seconds, including the checkpoint digest. The browser started afterward. Setup is outside the 60-second timer.

The [model prompt](visual.py) gives the rule format and examples using other colors. Earlier pilots asking this small model for numeric hex codes yielded incorrect colors. The working version uses CSS names. The [interpreter](visual.cjs) validates a single instruction, resolves the named color through the browser and builds a hue filter. Each screenshot is sampled every two pixels. The interpreter groups neighboring matching pixels, rejects components of the wrong shape and chooses the largest match. Clicks stay inside the local test page. Generated text never runs as code.

The division of work matters. Qwen chooses the color and shape. The interpreter supplies the detector, 30° hue tolerance, saturation and brightness cutoffs, size, aspect ratio and fill rules. It supports saturated colors and simple filled squares, circles and non-square rectangles. It has no knowledge of target coordinates or the 16 × 16 grid. It does not learn these algorithms, discover the screen region or interpret arbitrary desktop instructions.

### Would the instructions change the clicks?

In the [control experiment](visual-check.cjs), Qwen received six different requests over the same screenshot. The objects included a blue square, a red square and a blue circle. All six rules [picked the requested object](results/visual-controls.json). Removing each requested object while leaving the distractors produced six abstentions. These are development checks, including a prompt example. They do not establish accuracy on unfamiliar instructions.

## What matches the public demonstration?

[Orfloat, Figure 5](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks) shows OpenAI’s 60-second target test. We counted 16 columns and 16 rows in the footage. One square lights up at a time and the next appears elsewhere. The [scoreboard at 1:00](https://media.orfloat.com/notes/openai-skydive/targets-1080p-d813000affa2.mp4#t=60) reports 210 hits and a 276 ms mean for Default, and 322 hits and a 178 ms mean for Fastest.

Our implementation is an independent reconstruction. The original source, random sequence, exact clock boundaries and input path were unavailable. We use a 560 × 560 CSS pixel canvas, a seeded sequence of 35 × 35 pixel cells and a fixed 60,000 ms wall clock. A successful click schedules the next target on the next animation frame. Wrong clicks and clicks while a new target is pending count as misses. They never advance the sequence. The page ignores clicks at or after the deadline.

## What does Slipstream see?

[The runner](targets.cjs) uses a headless Chrome window. It reads cropped PNG screenshots through Playwright and sends synthetic mouse clicks. It uses the page controls to start, detect completion and download results. The selection code never reads the target index or generator state. The two older baselines use the [same locator](locate.cjs) as the earlier reaction experiment. It samples pixels on a five-pixel stride and returns the centroid and mean RGB of a single selected region.

- **Compiled** runs the generated rule described above.
- **Palette** uses a blue threshold. This is a task-specific baseline with no model calls.
- **JevOS** uses a brightness threshold for location. Local JevOS sees RGB text and decides whether to click for each detected target. Every trial contains a single blue square, so this task measures speed with a simple decision. It cannot establish discrimination accuracy on other colors.

The board measures elapsed time from drawing the target to receipt of the click. The mean includes successful clicks only. Time between hits also includes the wait for the next animation frame. The one-minute hit count is measured independently of the mean. A final unanswered target is not counted as an attempted click. No microphone, desktop capture permission or hosted inference is required.

## Reproduce the runs

Use Node 22 or later and Chrome. Run the palette baseline in the project directory.

```sh
npm install --no-save --package-lock=false playwright@1.58.2 pngjs@7
node targets.cjs palette 42 my-palette.json
```

For the model-generated rule, use a trusted local copy of the [pinned 0.5B MLX checkpoint](https://huggingface.co/mlx-community/Qwen2.5-Coder-0.5B-Instruct-4bit/tree/6b16732e5af5cd9bd600186ad59fa618867ef7a4) with the tokenizer files. On Apple Silicon, from the project directory run

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
export PYTHON="$PWD/.venv/bin/python"
export POLICY_DIR="/absolute/path/to/the/0.5B/checkpoint"
node visual-check.cjs > controls-run.json
node targets.cjs compiled 42 visual-run.json 'Click every blue square as fast as you can.'
```

The worker runs under the same memory guard. Unsupported or malformed model output stops the run. There is no fallback to the palette baseline. The runner stores the instruction, generated rule, checkpoint hash, load and compilation times, resolved policy and browser measurements together.

For JevOS on Apple Silicon, follow [the model setup instructions](DECISIONS.md), then run

```sh
export DECISION_DIR="$PWD/.decision-model"
export PYTHON="$PWD/.decision-env/bin/python"
export SLIPSTREAM_METAL=1
node targets.cjs jevos 42 my-jevos.json
```

The commands above use seed 42. Change the integer to try another sequence. The model is warmed before timing. The timed runner allows up to 4,096 requests for the minute, retaining the existing guard, model lock, timeout and per-request token bound. If the guard declines to load the model, free memory and retry.

Run `node --test targets.test.cjs` to recompute the seeded target sequence, click geometry and aggregate results from the committed logs. The tests also exercise a miss, a duplicate click and the deadline.

The edited demo replays the first six seconds and the final five seconds at recorded speed, with the jump labeled. The ring marks the last click. Counts and means use the complete minute. The source video and its assets are not redistributed.

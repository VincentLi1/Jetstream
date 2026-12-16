# Blue squares

Open [Targets.html](Targets.html) from the downloaded project in Chrome. Start a round and click each blue square as soon as you see it. After 60 seconds, **Save run** exports the event log locally.

## Results on the 16 GB M1 Pro Mac

| 60-second run | Hits | Misses | Mean reaction |
|---|---:|---:|---:|
| [Palette, seed 42](results/targets-palette.json) | 1,743 | 0 | 30.7 ms |
| [Palette, seed 2026](results/targets-palette-2026.json) | 1,730 | 0 | 31.2 ms |
| Skydive Fastest, recorded by OpenAI | 322 | Unreported | 178 ms |
| Skydive Default, recorded by OpenAI | 210 | Unreported | 276 ms |

[Watch the full seed 42 replay](demos/Slipstream-Full-Run.mp4). This animation uses the target positions, click coordinates and timestamps from the browser log. The player runs at 60 frames per second. A three-second results card follows the one-minute round. The second seed produced 13 fewer hits, a difference of 0.75%.

The local runs use a configured color detector. A separate model-per-target run was blocked by the Mac’s memory guard. No JevOS result is included for this task. Skydive was not run locally. Its scores come from the video linked below.

## What matches the public demonstration?

[Orfloat, Figure 5](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks) shows OpenAI’s 60-second target test. We counted 16 columns and 16 rows in the footage. One square lights up at a time and the next appears elsewhere. The [scoreboard at 1:00](https://media.orfloat.com/notes/openai-skydive/targets-1080p-d813000affa2.mp4#t=60) reports 210 hits and a 276 ms mean for Default, and 322 hits and a 178 ms mean for Fastest.

Our implementation is an independent reconstruction. The original source, random sequence, exact clock boundaries and input path were unavailable. We use a 560 × 560 CSS pixel canvas, a seeded sequence of 35 × 35 pixel cells and a fixed 60,000 ms wall clock. A successful click schedules the next target on the next animation frame. Wrong clicks and clicks while a new target is pending count as misses. They never advance the sequence. The page ignores clicks at or after the deadline.

## What does Slipstream see?

[The runner](targets.cjs) uses a headless Chrome window. It reads cropped PNG screenshots through Playwright and sends synthetic mouse clicks. It uses the page controls to start, detect completion and download results. The selection code never reads the target index or generator state. Both modes use the [same locator](locate.cjs) as the earlier reaction experiment. It samples pixels on a five-pixel stride and returns the centroid and mean RGB of a single selected region.

- **Palette** uses a blue threshold. This is a task-specific baseline with no model calls.
- **JevOS** uses a brightness threshold for location. Local JevOS sees RGB text and decides whether to click for each detected target. Every trial contains a single blue square, so this task measures speed with a simple decision. It cannot establish discrimination accuracy on other colors.

The board measures elapsed time from drawing the target to receipt of the click. The mean includes successful clicks only. Time between hits also includes the wait for the next animation frame. The one-minute hit count is measured independently of the mean. A final unanswered target is not counted as an attempted click. No microphone, desktop capture permission or hosted inference is required.

## Reproduce the runs

Use Node 22 or later and Chrome. Run the palette baseline in the project directory.

```sh
npm install --no-save --package-lock=false playwright@1.58.2 pngjs@7
node targets.cjs palette 42 my-palette.json
```

For JevOS on Apple Silicon, follow [the model setup instructions](DECISIONS.md), then run

```sh
export DECISION_DIR="$PWD/.decision-model"
export PYTHON="$PWD/.decision-env/bin/python"
export SLIPSTREAM_METAL=1
node targets.cjs jevos 42 my-jevos.json
```

Both runs use seed 42. Change the integer to try another sequence. The model is warmed before timing. The timed runner allows up to 4,096 requests for the minute, retaining the existing guard, model lock, timeout and per-request token bound. If the guard declines to load the model, free memory and retry.

Run `node --test targets.test.cjs` to recompute the seeded target sequence, click geometry and aggregate results from the committed logs. The tests also exercise a miss, a duplicate click and the deadline.

The edited demo replays the first six seconds and the final five seconds at recorded speed, with the jump labeled. The ring marks the last click. Counts and means use the complete minute. The source video and its assets are not redistributed.

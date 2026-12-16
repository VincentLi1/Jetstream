# Gesture recognition and reaction speed · 16 December 2026

[Six-project cost and latency comparison and Qwen reruns](COMPARISON.md)

[Watch the interactive match](Match.html) · [Try the fixed-target test](Reaction.html) · [Raw summary](results/vision-summary.json) · [Attribution](MEDIA.md)

## Can a local decision beat a person or Skydive?

The strongest evidence is about one specific behavior. On this M1 Pro, a learned color classifier found the green circle in a screenshot and clicked it in a mean of 24.8 ms for 20 fixed targets. It made no false clicks. A person in this loop would also wait for the display and physically operate a mouse.

[Woods et al. (2015)](https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2015.00131/full) reported mean simple visual reaction time of 231 ms in 1,469 adults aged 18–65, or 213 ms after their hardware correction. The study used a different stimulus and protocol. Its measurement is a reference point, not a matched control. Try the local page to measure your own ten fixed-target trials. No human participant was tested for this report.

[OpenAI](https://openai.com/index/meet-skydive/) reports 17× and 26× faster visual response at Default and Fastest versus GPT-6.1 Terra in the prior ChatGPT computer-use interface on Fast. [TechCrunch](https://techcrunch.com/2026/12/14/openais-skydive-offers-high-speed-voice-controlled-computer-use/) attributes 300 clicks/minute on Fastest to OpenAI researcher Hanson Wang. This corresponds to 200 ms between successive clicks at that rate. A pipelined system can issue successive actions much closer together than the time it needs to react to a new event. Dividing this interval by a relative-speed ratio would not establish Default latency. The [Sparks report](https://x.com/csparks1919/status/2132942884378972233) describes reactions generally within 500 ms on “Fast.” The exact configuration and distribution are unknown.

No Skydive trial was run. Goal changes, visual reactions and continuous click throughput are separate clocks. Local inference removes a remote hop, but compute speed, sampling, pipeline overlap, model quality and actuator overhead all matter. Our prior [141 ms median rewrite](EXPERIMENTS.md) measures bounded text-to-rule translation.

## Screenshot to click

[Reaction harness](reaction.cjs) · [Browser fixture](Probes.html)

Two seeds, 1021 and 1022, each supply ten fixed and ten randomized target positions, with randomized waits between 350 and 1,200 ms. The target remains green for one second. All controllers saw the same sequences within each condition. Coordinates are derived from PNG samples every five pixels in the visible field. The evaluator uses the DOM to start, find the crop, detect completion and export results. It does not read the target's state to choose a click. The clock starts in the animation callback immediately before a green update and ends in the click handler. Chrome ran headless on macOS. This excludes display scanout, physical input, camera latency and macOS desktop capture. Background system load was not isolated. The short runs are sensitive to browser scheduling.

| Engine | Correct / 40 | False clicks | Fixed mean | Random mean | Pooled p95 |
|---|---:|---:|---:|---:|---:|
| Handwritten color threshold | 40 | 0 | 19.55 ms | 20.8 ms | 29.8 ms |
| Nearest RGB centroid | 40 | 0 | 24.8 ms | 17.2 ms | 30.0 ms |
| Qwen Coder 0.5B, RGB | 0 | 4 | — | — | — |
| Qwen Coder 1.5B, RGB | 0 | 4 | — | — | — |

The nearest-centroid model fits three classes to nine authored color examples, three per class. It is a tiny supervised color classifier, not a general VLM. Neither the palette nor the task changed during the run.

The language models receive the detected object's average RGB on changes, then choose A (click) or B (wait) by constrained logits. The median model times were 33.2 ms and 78.0 ms, respectively. Both predicted click even on red, so the first click was early and the one-click latch never rearmed. This accounts for four false clicks across four batches and zero eligible green responses. The models produced an answer on every color change. Missing reactions have no latency percentile. The [full summary](results/vision-summary.json) also contains the follow-up dominant-color-name trials. Both models again chose click for all 80 observations and registered zero hits per 40-target run. These results are specific to the prompt, action codes and checkpoints. Do not generalize them to every typed decision model.

## Real hand photographs

The [RPS-CV dataset](https://github.com/DrGFreeman/rps-cv-data-science) contains 2,188 real 300 × 200 hand images under controlled lighting on a green background. Actual file counts were 726 rock, 712 paper and 750 scissors. The folder counts differ slightly from the archive description. All file hashes were unique. The original full-set hand heuristic got 1,347/2,188 correct, including 157/750 scissors. Missed hands and uncertain predictions count as errors.

The benchmark assigned a photo to the test split if its first eight SHA-256 hex digits interpreted as an integer had remainder zero modulo five. This gave 1,749 training and 439 test images. Training filenames and test filenames do not overlap. This is an internal image split, not a subject-disjoint or outside-camera evaluation. The original heuristic was evaluated before developing alternatives.

| Model | Correct on the same 439 photos | Accuracy |
|---|---:|---:|
| Original finger extension heuristic | 264 | 60.1% |
| Apple Vision plus five nearest hand poses | 409 | 93.2% |
| Green-screen shape plus five nearest silhouettes | 433 | 98.6% |

[Predictions, hashes, timings and confusion matrices](results/gestures.json). Pose uses normalized distances between all 21 hand landmarks. The detector missed 23 test images, all rock. Shape uses foreground segmentation, a 30 × 20 normalized mask and bounding box aspect ratio. The shape method is unsuitable for ordinary rooms without a controlled backdrop.

## What the video demonstrates

The match pairs 18 held-out photos in nine ordered combinations, selected by ascending content hash per class. Each round contains a 0.75 s reset and a 2.25 s reveal. One side is mirrored. FFmpeg encodes the source clip. The classifier then reads decoded frames at 8 Hz without labels. The browser replays saved predictions through the project's scoring code. A double-points rule for scissors starts at 12 seconds. Two consecutive reveals confirm a round, and two consecutive absent samples rearm counting.

| Pipeline on the same clip | Correct pairs | Missed | Wrong pairs | Duplicates |
|---|---:|---:|---:|---:|
| Vision, full frame | 2 | 4 | 3 | 0 |
| Vision, one crop per player | 7 | 2 | 0 | 0 |
| Green-screen silhouette | 9 | 0 | 0 | 0 |

The demo uses the last row. Its final score is 4–4. This tests a real photo classifier with staged resets and timing. No naturally continuous two-person match was measured. Repeated frames of one pose are not separate independent examples.

## Reproduction

From this directory use Node 22+, the same Mac tools as the [setup guide](SETUP.md#optional-local-model), Python 3.11, FFmpeg and Chrome. Model weights are not required for the two fastest paths. Install Playwright 1.58.2 and pngjs 7.0.0 together.

```sh
npm install --no-save --package-lock=false playwright@1.58.2 pngjs@7.0.0
node reaction.cjs reflex reflex-run.json 2
node reaction.cjs learned learned-run.json 2
node --test tests.js
node report-vision.js
```

For MLX, launch the memory-guarded server as described in README. Set REACTION_URL to its printed base URL with /color appended. Run each mode in a separate server session because of the 100-request budget.

```sh
node reaction.cjs mlx rgb-run.json 2
NAMED=1 node reaction.cjs mlx named-run.json 2
```

For hand evaluation, unpack the [original ZIP](https://dl.dropboxusercontent.com/s/sr1iui3zfdk0o53/rps-cv-image.zip) to a local directory and set RPS to its absolute path. Its SHA-256 is 1a258810ec72bb49cf6370122d7cd8706ebd4287a64bd27b32f6af11332f5ee3. The following commands regenerate the local feature banks from those images.

```sh
python3.11 -m venv .vision
.vision/bin/python -m pip install -r monitor/requirements.txt
node monitor/run.js --photos "$RPS" > vision.jsonl
VECLIB_MAXIMUM_THREADS=1 .vision/bin/python monitor/photos.py "$RPS" vision.jsonl gestures-run.json
.vision/bin/python monitor/clip.py prepare "$RPS" gestures-run.json pairs-run.mp4
.vision/bin/python monitor/clip.py score pairs-run.mp4 > shape-run.json
node monitor/run.js --learned pairs-run.mp4 > pose-run.json
node monitor/run.js --split pairs-run.mp4 > split-run.json
```

Use [Rounds.html](Rounds.html) for your own clip plus its matching trace. Try --split for a recording with one player on each side. Keep the two hands separated and remove both during resets. The native process is memory-guarded and limited to five minutes of input. Current Swift builds warn about two deprecated AVFoundation APIs.

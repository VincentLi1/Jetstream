# Transfer and instruction timing · 16 December 2026

Apple M1 Pro, 16 GiB shared memory, macOS 15.5, Chrome 159 and Node 24.10.0. All inference ran locally. No Skydive account or paid API was used. Raw traces include failures.

## Was the controller specific to Snake?

The first one was. The new [engine](src/lab/core.js) and [worker](src/lab/worker.js) never receive an environment name, seed, score, DOM object, physics state or move recommendation. They receive a visual dictionary, allowed keys, compiled rules and RGBA pixels. The [fixture definitions](src/lab/scenes.js) still specify grids, roles, colors and examples. The engine assumes a regular grid, recognizable center colors, axis-aligned movement and, for interception, simple reflective boundaries.

The new lab's first policy comes from a deterministic compiler. During play the optional language model composes a bounded rule list over current labels. It cannot discover new actuators or invent new algorithms. Its operation vocabulary is shared. Typed validity does not guarantee intent.

### Independent holdout

[Gymnasium FrozenLake-v1](https://gymnasium.farama.org/environments/toy_text/frozen_lake/) was selected after the engine, worker, runtime and model rewrite code were [hashed](results/frozen.sha256). Only the existing core controller and grammar execute in this test. The evaluator verifies the hashes, creates 20 maps per size at frozen-cell probability 0.8 with seeds 101–120, and repeats each map under both dynamics. The agent process receives rendered pixels and calibration only. The evaluator maps arrow replies to Gymnasium's documented discrete actions and scores terminal rewards. This bypasses desktop input. No LLM or browser latency is measured here.

| Grid and movement | Prior Courier calibration | Manual visual calibration | Random actions |
|---|---:|---:|---:|
| 4 × 4 deterministic | 0/20 | 20/20 | 0/20 |
| 8 × 8 deterministic | 0/20 | 20/20 | 0/20 |
| 4 × 4 slippery | 0/20 | 4/20 | 2/20 |
| 8 × 8 slippery | 0/20 | 0/20 | 0/20 |

[240 trials](results/held-out.json) · [Calibration](holdout/lake.json) · [Evaluator](holdout/evaluate.py)

The prior dictionary lost the actor in every trial and issued no inputs. This is a stale-calibration control. There is no autonomous setup path. I inspected rendered examples before testing, including the start, movement and a fall. I mapped the walker, ice, hole and flag center colors, identified holes as obstacles and used “seek flag.” Ice needed its own label because its color is close to the walker. Grid dimensions were supplied for both sizes. No layout, route or transition probabilities were supplied. All 40 deterministic wins used six or fourteen moves. The slippery failures show the cost of assuming that an intended move will happen. A separate inspection of CliffWalking found that the goal cell center matched the floor. No success claim is made for it.

## How long does a rewrite take?

The final MLX test uses the 1.5B checkpoint and cached environment identified in [prior measurements](RESEARCH.md). The model was loaded before the first request. Timers start in the submit handler. There is no added wait in Lab. Each scene starts at seed 42 and 10 Hz. Six changes are submitted per scene with approximately 430 ms of observation after the first new decision. These are short repeated trials with correlated tick phases. The median averages the two central samples for even counts. Nearest-rank p95 equals the maximum for these small sets.

| Elapsed time from submit | Canonical p50 | Canonical p95 | Paraphrase p50 |
|---|---:|---:|---:|
| Acknowledgment assignment | 0.1 ms | 1.9 ms | 0.15 ms |
| Compiled and validated | 141.5 ms | 242.8 ms | 140.8 ms |
| Active at next boundary | 218.8 ms | 315.4 ms | 191.4 ms |
| First decision, including Wait | 221.4 ms | 321.1 ms | 192.8 ms |
| First different decision, when observed | 232.9 ms | 740.4 ms | 318.0 ms |

[Canonical trace](results/live-15.json) · [Paraphrase trace](results/live-paraphrase-15.json) · [Recorded demo trace](results/demo.json)

The prior policy also scores each new frame until the two choices differ. The comparison holds the observation fixed. It does not simulate an alternate trajectory. Divergence occurred in 16/18 canonical and 13/18 paraphrased changes before replacement or stop. Missing events are excluded only from the divergence row. A wait counts as a decision. Actual dispatched arrow timings are recorded as firstKey. UI acknowledgment precedes paint. Input audio, typing, real screen capture, hardware delivery and display latency are excluded.

Canonical timing includes the first request (242.8 ms). The six Snake changes alone had a 177.5 ms median rewrite and 221.4 ms median first decision. Fast-loop medians were 3.2 ms for Snake, 1.2 ms for Prism rally and 2.6 ms for Courier. No deadline miss was recorded across 140 canonical and 139 paraphrase frames. The canonical run used 1,827 local input tokens and no sampled text. The model chose logits for each clause. In the separate 351-frame recording the six rewrites took 96–221 ms. The first change stayed consistent with prior choices for 4.54 seconds. The telemetry is drawn in the app during the run.

### Accuracy and failure history

| Experiment | Exact rule match | Interpretation |
|---|---:|---|
| [Grammar](results/switch-grammar.json) | 18/18 | All requests were within its language. Median rewrite 0.2 ms. |
| [0.5B token decoder](results/switch-05.json) | 12/18 | Median rewrite 67.65 ms. |
| [1.5B token decoder](results/switch-15.json) | 9/18 | Median rewrite 157.8 ms. |
| [Revised 1.5B prompt](results/revised-15.json) | 12/18 | [Six of 18 paraphrases](results/intent-15.json) correct in independent requests. |
| [Object-first compiler](results/grounded-intent-15.json) | 17/18 | Same paraphrase development set. Exact object names bind before classification. |
| [Final live compiler](results/live-15.json) | 18/18 | Familiar wording across three fixtures. [17/18](results/live-paraphrase-15.json) on reused paraphrases. |
| [Additional phrasing](results/bounded-transfer.json) | 13/18 | Separate authored prompts. Mistakes included seeking an object the user wanted to avoid. |

The additional set scored [16/18](results/transfer-15.json) before limiting horizontal-only operations to appropriate scenes. This constraint addressed an unsafe motion choice but reduced language accuracy. The final data reflects that tradeoff. A conjunction can also split a single phrase incorrectly. No output is trusted with desktop privileges.

The earlier [free-form](results/paraphrases-15.json), [grounded](results/grounded-browser-15.json) and [axis-restricted](results/bounded-browser.json) pilots stopped early on some Snake instructions. A flood search had counted reversing through the current actor as a possible exit. Excluding its footprint for continuously moving controls fixed the observed dead end. All original pilot data is retained.

### Game regression

The [software raster replay](results/replay.json) uses five seeds (1, 2, 3, 42, 99), with no model or real-time pacing. Both legacy and shared controllers averaged 17.6 apples in 200 frames and survived all five normal runs. The idle baseline collided on tick eight. Prism rally is an original paddle benchmark. Across five 600-frame runs, prediction and simple alignment both returned 60/60 and destroyed 97 panels in total each. No measured advantage for prediction. Courier collected 44 parcels in five 200-frame runs. The compound left-side preference prevented all deliveries, illustrating how high weights can conflict with the primary goal.

## Monitoring and comparison limits

The [round scorer](Rounds.html) uses a generic visual-event latch and a task-specific gesture adapter built on [Apple Vision](https://developer.apple.com/documentation/vision/vndetecthumanhandposerequest). The label fixture counted four rounds, including a tie, with an in-play reward change. A [negative test](results/no-hands.json) processed 305 samples of the lab recording, all absent. The first sample took 7.94 s including initialization, median processing was 35.2 ms. Neither test measures real gesture recognition accuracy.

[OpenAI's Skydive comparison](https://openai.com/index/meet-skydive/) reports relative visual-to-click speed. [Christian Sparks's post](https://x.com/csparks1919/status/2132942884378972233) reports visual reactions. Neither provides a matched goal-change benchmark. The old demo's deliberate 600 ms wait served only to show concurrency. Subtracting it cannot estimate model rewrite time. No parity, savings multiplier or general desktop performance claim is supported.

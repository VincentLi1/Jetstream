# Experiment log · 15 December 2026

**Decision.** Start with a standalone pixel benchmark. Keep the timing loop independent of speech and provider sessions. Reuse Freefall’s native client and confirmation path for a later desktop adapter. The first experiment asks whether movement can continue while the user changes objectives.

Test machine was an Apple M1 Pro with 8 CPU cores and 16 GiB shared memory, macOS 15.5, Node 24.10.0 and Chrome 159.0.8154.59. Memory pressure initially returned level 2. After tabs closed it returned level 1 and an estimated 8,034 MiB available. The first guarded attempt yielded no model output when available memory dipped near 6 GiB. Admission now accounts for actual weight size separately from the runtime reserve. The guard follows the same pressure and child RSS approach as an existing local Qwen research runner.

## Text routing

[12 prompts](cases.json), three per objective, fixed order. One cold process per model, then one forward pass per instruction. Restrict the next-token logits to A through D, take argmax and keep the model loaded. No sampled text. Times include template formatting, tokenization, forward pass and synchronized result. Warm medians exclude the first prompt. Each MLX run processed 776 input tokens. Weight hashes and individual predictions are in the linked JSON.

| Local router | Correct | Load ms | First ms | Warm median ms | Peak RSS MiB |
|---|---:|---:|---:|---:|---:|
| [Word overlap](results/local.json) | 8/12 | — | — | — | — |
| [Coder 0.5B](results/qwen-0.5B.json) | 5/12 | 1,362 | 170 | 36.2 | 532 |
| [Coder 1.5B](results/qwen-1.5B.json) | 11/12 | 1,565 | 132 | 101.6 | 1,089 |

The 1.5B checkpoint chose Food for “Follow the end of the snake.” Word overlap abstentions count as failures. This small authored set overlaps the examples used to design the routers. It provides a smoke test, with no independent estimate of generalization. Neither checkpoint is a visual model.

Both [0.5B](https://huggingface.co/mlx-community/Qwen2.5-Coder-0.5B-Instruct-4bit/tree/6b16732e5af5cd9bd600186ad59fa618867ef7a4) and [1.5B](https://huggingface.co/mlx-community/Qwen2.5-Coder-1.5B-Instruct-4bit/tree/b3252a2f97102b1fb1571fec2c9b27219a8536be) are existing Apache-2.0 MLX 4-bit conversions. The cached Python 3.11 environment used MLX 0.32.5, MLX-LM 0.32.2 and Transformers 4.57.6 from an older environment. That Transformers version predates MLX-LM’s declared minimum. A [separate clean 0.5B run](results/clean-install-0.5B.json) verified the install with Transformers 5.27.1. Treat the environments separately.

## Browser switch test

[Live local MLX](results/browser-mlx.json), seed 42. One short trial per speed. Requested “Patrol the outer perimeter” after tick four. The 1.5B process stayed warm across runs. Each change used 65 input tokens, one request, no image submission and no generated text. All five switches succeeded. All scores were zero during these short switches.

| Hz | Decisions | p50 / p95 ms | Request ms | Activation ms | Old decisions during change | Misses |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 15 | 2.9 / 6.7 | 305 | 933 | 0 | 0 |
| 2 | 15 | 2.3 / 15.9 | 130 | 452 | 0 | 0 |
| 5 | 15 | 2.2 / 15.1 | 127 | 153 | 0 | 0 |
| 10 | 15 | 2.1 / 15.8 | 145 | 152 | 1 | 0 |
| 15 | 15 | 1.5 / 14.1 | 125 | 153 | 2 | 0 |

Clock starts before drawing and ends after synthetic key dispatch. A miss means no timely result by the next tick. Request includes local HTTP, activation includes waiting for the next tick. Acknowledgment measures synchronous UI state assignment (0–0.1 ms), excluding paint. The 15 observations per rate make nearest-rank p95 the maximum. The JS timer can drift. These runs measure in-page responsiveness at requested rates, not guaranteed wall-clock throughput.

In the [simulated 600 ms delay](results/browser.json), 0, 1, 3, 6 and 9 old-policy decisions continued respectively. The [initial pilot](results/browser-pilot.json) inherited Perimeter across trials and included an extra tick during screenshot capture. It is excluded from switch comparisons. The rerun explicitly resets Food. Later cancellation and manual takeover hardening passed a separate interactive smoke check.

### Longer deterministic regression

[Software raster](results/local.json) uses simplified rectangles and the same cell centers. No browser, wall-clock pacing or worker transport. All 20 runs reached 200 ticks without collision at seeds 1, 2, 3, 42 and 99. Food averaged 17.6 apples (15–19). Perimeter spent 96.5% of observations on an edge versus 14.7% for Food. Upper spent 96.8% in the upper half versus 53.2%. Tail averaged 2.06 Manhattan cells from the tail versus 8.14 for Food. Tail also grew much less, so the distance metric is confounded by body length. Add matched-length replays before interpreting it as tracking skill.

Cloud inference charges were $0 for these local tests. Compute, memory and electricity are real costs. No idle-hour, energy, speech or hosted usage measurements were collected. Do not extrapolate a savings multiple.

## Upstream and comparison points

- [Freefall source pin](https://github.com/walidboulanouar/freefall/tree/b015caacb838178b6cb7855e0b2e413e052725a5), MIT, © 2026 Freefall contributors. The [v0.2.0 release](https://github.com/walidboulanouar/freefall/releases/tag/v0.2.0) points to e92774592e0f7502c630040acdf3fe2df6da1872, distinct from the measured checkout. It ships an Apple Silicon macOS 14+ DMG, Linux and Windows previews, checksums and SBOM. The README documents Gatekeeper friction and no Developer ID signature. The build script supports optional signing, notarization and stapling. Keep its permission walkthrough, push-to-talk, overlay, dry run and emergency controls when integrating. Verify artifacts independently.
- In the pinned tree, src/freefall/brain/loop.py streams commands to an async dispatcher and watches mutations. capture/ring.py bounds retained frames. live/agent.py selects the newest frame, gates by activity, diffs and crops. Live is experimental and uses provider tools. The local Whisper option and Live have incompatible audio privacy assumptions. A future adapter should send proposed actions through the same safety gate, invalidate on focus loss and never bypass native confirmations.
- [Unmodified Planner fixture](results/freefall.json) ran with Python 3.11.4, Pillow 13.0.0, websockets 15.0.1 and the upstream speed script. Reproduce at the source pin with `PYTHONPATH=src python scripts/bench_speed.py --runs 2 --scenario search`. Both searches succeeded. End-of-speech to acknowledged action was 2,185 and 1,932 ms. Each used four model-frame handoffs. The default fake planner injects 1,200 ms to first token, 300 ms speech processing and 400 ms safety decision with jitter. This validates harness operation. It cannot be ranked against Snake. Native [Live](https://github.com/walidboulanouar/freefall/blob/b015caacb838178b6cb7855e0b2e413e052725a5/src/freefall/bench_live.py) requires FixtureApp and background Accessibility input. It was left unrun to preserve browser-only isolation.
- [Skydive announcement](https://openai.com/index/meet-skydive/) lists 5, 10 and 25 weekly Default hours for Pro 100/200/500 and 2.7 Fastest hours for Pro 500. At the brief’s monthly prices and 4.345 weeks/month, full allocation gives about $4.60 and $42.62 per available hour. The [rate card](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-plus-and-pro-plans) gives 25/250 credits per 30 seconds, equivalent to 3,000/30,000 per hour. Subscription allocation differs from per-call cost. No account session, internal tokens or paired trial was observed. The [launch video](https://www.youtube.com/watch?v=suIHOhNhgao) resolved to a title only. Footage was unavailable for independent analysis.
- [Christian Sparks’s original post](https://x.com/csparks1919/status/2132942884378972233) was located through a [readable mirror](https://teapawt.org/csparks1919/status/2132942884378972233). It describes flashed numbers and a green bubble, roughly 3–5 perceived updates/s and generally ≤500 ms reactions on “Fast.” Sample size, action speed and equivalence to Default are unverified. The official announcement separates mouse speed from model speed.
- [MCJev](https://haoailab.com/blogs/mcjev/) reports a roughly 24 ms median decision on a Blackwell deployment using DiffusionGemma-26B-A4B and single-pass constrained reads. The public pool included GB200 and B200. The harness computes game facts and filters legal moves in code, sending roughly 1,760 prompt tokens per tick. The 70% result is for 870 Block UHC rounds within 1,795 public rounds across modes and 54 people. Neither the timing nor result demonstrates pixel-to-key control on a laptop.
- [JevOS](https://github.com/feder-cr/jev/tree/2383312e05b4379aee3432140f44b06eaa53dddd) exposes typed text probabilities with an OpenVINO INT8 path. [Decision-model-bench](https://github.com/supreethbare/decision-model-bench/tree/f69fd43641ef756715e2238b36f0b40be36a3958) compares hosted Jev, Open-Jev-2B and Needle on enterprise routing. Check calibration and abstention on held-out prompts before escalation. [MLX-LM](https://github.com/ml-explore/mlx-lm) won the first implementation slot because compatible weights and runtime were already present. [llama.cpp](https://github.com/ggml-org/llama.cpp) with GGUF and constrained output remains an unmeasured alternative.
- [Real-Time Action Chunking](https://www.pi.website/research/real_time_chunking) preserves already committed actions during inference. Here the analogous boundary is a game tick. No diffusion chunking is implemented. [OSWorld](https://osworld-v2.xlang.ai/) is a later long-horizon evaluation. The linked page displayed 2.0 while OpenAI names 2.1. Pin a task revision before comparison.

## Open questions

Can a learned visual backend handle palette and scale changes without losing deadlines? How much does cropping reduce model usage at fixed success? Can the compiler synthesize a new validated decision space beyond presets? Next compare synchronous and asynchronous routing on identical frame sequences, add a no-op baseline and repeat across seeds. Record energy and actual active time before hourly claims.

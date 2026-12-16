# Slipstream benchmark audit · 16 December 2026

Slipstream runs the tested tasks on a 16 GiB M1 Pro with no inference bill. The closest evidence for a practical advantage is the speed of a repeated action once its trigger is known. No shared test establishes an overall winner. Other projects also support local execution.

## What each project timed

These are the maintainers’ measurements. Hardware, inputs, sample sizes and stopping points differ. Costs exclude hardware, power and existing subscriptions. A blank price means no comparable hourly figure was found.

| Project and source | Reported measurement | Cost evidence |
|---|---|---|
| [Freefall](https://github.com/walidboulanouar/freefall/blob/df37774d3d7c7da9dc87eb2af8f74bdb2ba6e594/README.md#L372) | One screenshot, five judgments in 736 ms via Decisions. Responses took 2,619 ms to first text. Single run with different endpoints. | Local options and provider billing. No measured hourly bill found. |
| [Opensky](https://github.com/saadkamal/opensky/blob/934ab9f4fbcc4925136253956fc5ab4d10c453bf/README.md#how-fast-is-it) | 266 ms from generated speech ending to offscreen scroll, no model call. Local Qwen3-VL 2B took 1.14 s to point from a screenshot, 7/7. Gemini Live took 1.16–1.31 s from speech end to action request. | [Estimates](https://github.com/saadkamal/opensky/blob/934ab9f4fbcc4925136253956fc5ab4d10c453bf/docs/costs.md) for 30 commands per hour. Local $0, OpenAI Realtime mini $0.22, Gemini Live $0.63 for ten minutes shared or $3.08 for continuous sharing. |
| [Altitude](https://github.com/carbongotfound/altitude/blob/ebfea04d604b479f571d7184971b23e68db9ba8f/docs/REPORT.md#benchmarks) | 17–18 ms capture, 195 ms transcription for 2.7 s speech, 21 ms warm local first token (5.3 s cold). Independent component tests. | Local, subscription or API. |
| [localdive](https://github.com/EschatiaLabs/localdive/blob/05e1bcf5a97afffd4a3c1b89ae1627080cd087ae/docs/comparison.md) | No measured response latency found. | Free local setup. |
| [Opendive](https://github.com/BOT-HARI-01/opendive/blob/9b29cd0bbe45348e5fd1a23856398e4893aade18/docs/BENCHMARKS.md) | 0.027 ms for a 160 × 90 grayscale difference, 0.00084 ms for command parsing. No live provider timing in this benchmark. | Free local speech and shortcuts. Model provider costs vary. |
| [OpenSkydive](https://github.com/nafisfaysal/OpenSkydive/blob/3fdacc372ddf80f18f7cb0e863e9c843c08784a5/README.md#performance) | Warm “Click Star” text to visible change in 65 ms with labels or 88 ms with OCR. Continuous voice took 767 ms from speech end. A polite variant took 85 ms with exact labels or 2.49 s via Qwen and Dexter. | Free local paths. Optional provider billing. |

[OpenSkydive’s paired test](https://github.com/nafisfaysal/OpenSkydive/blob/3fdacc372ddf80f18f7cb0e863e9c843c08784a5/benchmarks/README.md) measured “Start the music” at 341 ms versus 605 ms for an older Freefall revision. Both got 10/10 on that request with local Qwen3-4B. The clock began with text and labels ready and ended at the first correct virtual action. This excludes speech, capture and desktop input. Slipstream has no result on those screens.

## Scope of the local measurements

[Policy trials](EXPERIMENTS.md) cover three authored simulations. The median of 18 familiar instructions was 141.5 ms through validation and 221.4 ms through the first decision, including waits. Only 13/18 additional phrasings compiled correctly. The [reaction trials](VISION.md) time a rendered stimulus update in headless Chrome through the synthetic click handler. Physical display, microphone, desktop capture and hardware input are outside that measurement.

The controller transfers when supplied with object definitions. On FrozenLake the old calibration failed every episode. Manual calibration produced 40/40 deterministic wins and 4/40 slippery wins. The calibrated controller, gestures, browser demos and guarded compiler are prototypes. Remaining work includes automatic scene understanding, robust open-ended instructions, natural gesture footage, matched desktop and cost trials, native voice and control with safe interruption, and a signed application.

## Diagnosing the Qwen failure

The [Qwen Coder models](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct) rank two next tokens from text. [Jev](https://typesafe.ai/) is designed to answer typed decision questions and supply probabilities. We have no Jev measurement.

Each [0.5B](results/labels-0.5B.json) and [1.5B](results/labels-1.5B.json) trace contains ten prompts × seven distinct recorded RGB triples. Each row includes exact messages, candidate tokens in click/wait order, logits and the unrestricted top token. Both models picked A on every original and reversed mapping. With raw RGB and Yes/No, both always answered No. With a supplied color name and Yes/No, both scored 7/7. The seven triples represent just two nearly constant colors. This is a diagnostic on reused data. The local code already identifies the dominant channel, leaving the model a simple word mapping.

### Browser rerun with the question changed

Each row uses the same 20 fixed and 20 randomized positions. All four paths hit 40/40 with zero false clicks. Median and nearest-rank p95 use the pooled click times. Model-only medians cover 80 requests per model, including waits.

| Path | Median | p95 | Model only |
|---|---:|---:|---:|
| [Threshold](results/reaction-reflex.json) | 20.1 ms | 29.8 ms | — |
| [Nearest color](results/reaction-learned.json) | 26.9 ms | 30.0 ms | — |
| [Named Yes/No 0.5B](results/yes-no-0.5B.json) | 64.7 ms | 75.1 ms | 34.8 ms |
| [Named Yes/No 1.5B](results/yes-no-1.5B.json) | 105.8 ms | 115.0 ms | 80.2 ms |

Follow [the existing harness instructions](VISION.md) with SLIPSTREAM_YES_NO=1 set on the guarded server process and NAMED=1 on the browser runner. Omit the server flag for the original A/B control. The benchmark-specific prompt lives in reaction_fixture.py. The shared controller, worker, runtime and rewrite code still match their pre-holdout hashes. A regression test checks 48 combinations of palette, label and target direction using explicit scene descriptions. This tests control after calibration. Automatic object discovery remains open.

## How the projects distribute their work

[Freefall](https://github.com/walidboulanouar/freefall#install) links a macOS disk image. [Opensky](https://github.com/saadkamal/opensky#download) pairs release downloads with checksums and a short demo. [Altitude](https://github.com/carbongotfound/altitude#install) offers a disk image and Homebrew. [localdive](https://github.com/EschatiaLabs/localdive#quick-start) documents package managers. [Opendive](https://github.com/BOT-HARI-01/opendive/releases) publishes Linux packages and links recordings. [OpenSkydive](https://github.com/nafisfaysal/OpenSkydive#quick-start) includes a guided practice task.

The Slipstream preview ships a ZIP, checksums, short recordings and a practice task that opens in Chrome. The optional local models download separately. A signed Mac installer and package-manager distribution remain future work.

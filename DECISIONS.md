# Local binary decisions on Apple Silicon

[Back to Jetstream](README.md) · [Benchmark generator](decision_bench.py) · [Guarded worker](decide.py) · [JavaScript client](decision-client.cjs)

The [independent JevOS v4 release](https://huggingface.co/feder-cr/jev/tree/95575aec49b6e90a30c94fef3d59b315dd060780) accepts text evidence and a yes/no question. The adapter follows the [upstream binary prompt](https://github.com/feder-cr/jev/blob/2383312e05b4379aee3432140f44b06eaa53dddd/src/prompt.hpp) and normalizes the logits for 0 and 1 in a single forward pass. It does not generate text. We used the 4-bit GGUF with llama.cpp. TypeSafe's [hosted Jev](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost) was never called. No cloud inference charges were incurred.

## Results on a 16 GiB M1 Pro

One pass per configuration. Each saw identical state and question strings, with its own token format. Each question had a binary answer. Qwen2.5 Coder Instruct used 4-bit MLX with Yes and No tokens. The 72 authored questions have 36 positive answers. Different questions about the same state are correlated. Treat this as a diagnostic, with no population-level accuracy claim.

| Answer source | Correct | Warm median | Warm p95 | First inference | Peak process RSS |
|---|---:|---:|---:|---:|---:|
| [Qwen 0.5B](results/decisions-0.5B.jsonl) | 36/72 | 27.7 ms | 28.6 ms | 69.8 ms | 526 MiB |
| [Qwen 1.5B](results/decisions-1.5B.jsonl) | 46/72 | 72.5 ms | 73.9 ms | 125.4 ms | 1,087 MiB |
| [JevOS CPU](results/decisions-jevos.jsonl) | 65/72 | 72.5 ms | 82.5 ms | 87.1 ms | 1,228 MiB |
| [JevOS Metal](results/decisions-jevos-metal.jsonl) | 64/72 | 28.5 ms | 29.7 ms | 322.7 ms | 749 MiB |

Warm time covers tokenization to score for requests 2–72. It excludes process startup, loading, IPC, capture and actuation. The first CPU process took 19.9 s to initialize, including imports and digest verification. The subsequent Metal process initialized in 584 ms. They ran in that order and had different cache conditions. Process RSS omits potentially significant GPU allocations. The existing 4 GiB reserve and 1,792 MiB process limit stayed enabled. The guard terminated an earlier OpenVINO INT8 attempt before its first result. No INT8 score is available.

| Question group | Qwen 0.5B | Qwen 1.5B | JevOS CPU | JevOS Metal |
|---|---:|---:|---:|---:|
| Enabled controls | 6 | 6 | 12 | 12 |
| Named colors | 6 | 12 | 12 | 12 |
| Raw RGB | 6 | 7 | 11 | 11 |
| Status descriptions | 6 | 8 | 12 | 12 |
| Numeric thresholds | 6 | 7 | 10 | 10 |
| Cursor direction | 6 | 6 | 8 | 7 |

Each row has 12 cases. In the Metal run the model sometimes endorsed both left and right for the same target. It incorrectly endorsed moving right from x=22 to x=16 with a score of 0.886. The two-token score is uncalibrated. Use explicit arithmetic for coordinates and thresholds. Keep permissions, safety gates and action validation outside model control. The worker is an optional source of decisions. It does not replace the existing policy compiler or issue desktop input.

## Run locally

Use Python 3.11 and Node 22+ on Apple Silicon. From the project directory, the setup script downloads the pinned wheel, dependencies and 591 MiB public checkpoint once. The worker checks its SHA-256 digest on each launch. Subsequent runs are offline.

```bash
bash setup-jevos.sh
export PYTHON="$PWD/.decision-env/bin/python"
export DECISION_DIR="$PWD/.decision-model"
export SLIPSTREAM_METAL=1
echo '{"id":1,"state":"The upload has finished.","question":"Is the upload complete?"}' | node guard.js jevos "$DECISION_DIR"
python3 decision_bench.py | node guard.js jevos "$DECISION_DIR" > my-run.jsonl
python3 decision_bench.py my-run.jsonl
```

Unset SLIPSTREAM_METAL for CPU. For Qwen use the [MLX environment](SETUP.md#optional-local-model) and replace the backend and directory with `qwen /path/to/checkpoint`. The worker normally allows 256 requests (4,096 for the guarded timed benchmark), 256 tokens per request, and three minutes per session. Use one model at a time. If the guard declines admission, wait for normal pressure and more available memory.

For browser trials install [the reaction harness dependencies](VISION.md) and run `node reaction.cjs jevos jevos-run.json 2` with the same exported variables. A separate warmup question precedes browser timing. The model receives the average RGB of the bright region and the instruction. The browser harness handles object location, change detection and synthetic clicks. It never sends a screenshot to a hosted provider.

## Browser results with raw RGB

[Recorded trials](results/reaction-jevos.json) on Metal hit all 40 targets with zero false clicks. Median stimulus-to-click latency was 53.5 ms and nearest-rank p95 was 70.2 ms. Model-only median was 38.3 ms over 80 requests. Timing starts in the animation callback and ends in the synthetic click handler. The trials use the same two seeds as [the earlier tests](COMPARISON.md). They repeat a single palette and objective. The earlier successful Qwen browser runs received color names through an HTTP adapter, so the paired text benchmark above is the cleaner model comparison.

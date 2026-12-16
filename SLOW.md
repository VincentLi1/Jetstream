# Can JevOS rewrite the rules?

The slow layer translates text into movement rules while the previous rules keep running. The standalone lab uses a grammar. The research preview adds a local JevOS option alongside the original MLX compiler.

## Try the local model

On an Apple Silicon Mac with Node 22+, Python 3.11 and Chrome, run these commands in the unpacked folder. Setup fetches the pinned 591 MiB checkpoint and Python dependencies. The server stays local and requests no API key.

```sh
bash setup-jevos.sh
zsh "Start JevOS.command"
```

Click **Start run** before entering a free-form instruction. Try `Move closer to the tail`, then `Eat the food`. Read the active rules after each change. Press Esc to stop the game. Control-C in Terminal stops the server. It also expires after 15 minutes or stops accepting new requests after 100 submissions. If the guard declines admission, close an unused application and retry, or use Lab.html for grammar mode.

### Try Qwen 3B instead

Stop the previous session first. After the setup above, download the pinned IQ2_M version and start its server. Open the loopback URL it prints in Chrome. For the less compressed Q3_K_S checkpoint, substitute `q3` for `q2` in both commands.

```sh
python3.11 fetch-slow.py q2
PYTHON="$PWD/.decision-env/bin/python" node guard.js serve-slow .slow-models q2
```

## Results

Each model received the same 54 English instructions, object labels and allowed movement axes. We scored exact agreement with the full expected rule list including weights and order. Each group has 18 examples. The development prompts were reused during earlier tuning. The transfer group was previously evaluated. The challenge group was written before running this comparison. All three use the same three simulations and include related phrasings.

<!-- results -->

| Local compiler | Development | Transfer | New challenge | Overall | Median | p95 |
|---|---:|---:|---:|---:|---:|---:|
| [Qwen2.5 Coder 1.5B · 4-bit](results/slow-coder.json) | 17/18 | 13/18 | 10/18 | 40/54 | 116.1 ms | 201.3 ms |
| [SmolLM2 1.7B · IQ4_XS](results/slow-smol.json) | 14/18 | 13/18 | 6/18 | 33/54 | 145.5 ms | 254.7 ms |
| [Qwen2.5 3B · IQ2_M](results/slow-q2.json) | 17/18 | 17/18 | 15/18 | 49/54 | 255.8 ms | 396.7 ms |
| [JevOS v4 · Q4_K_M](results/slow-jevos.json) | 17/18 | 16/18 | 15/18 | 48/54 | 113.5 ms | 177.8 ms |

The 3B Q3_K_S checkpoint did not meet the memory admission threshold during the test window.

Times cover the compiler call after loading, including the first prediction. They exclude HTTP, browser validation, tick scheduling and action dispatch. Each instruction was tested once per configuration on a 16 GiB M1 Pro. The two older Qwen timing tables in [Experiments](EXPERIMENTS.md) use a different browser clock. Small timing differences here are inconclusive.

JevOS and Qwen 3B IQ2_M both passed 46 examples and failed three together. Of the five disagreements, Qwen succeeded on three and JevOS on two. One extra correct answer on this small set gives little evidence of a general accuracy advantage. For interactive use, try JevOS first.

**What changed.** JevOS ranks each available operation with a separate yes/no question. The instruction models choose a letter in one pass per clause. The [GGUF runner](slow.py) uses llama.cpp and Metal. [Qwen Coder](rewrite.py) runs in MLX. These results compare complete compiler configurations, including quantization and prompts. They do not isolate model size. None can create new operations or recognize unknown objects.

**Failure examples.** JevOS correctly avoided the tail for “Don't go anywhere near the tail” but selected seek for “Keep your distance from the dock”. The clause splitter also breaks “between the parcel and yourself” at “and”. A structurally valid plan can still reverse intent. The preview limits actions to the simulation and leaves the grammar available.

## Reproduce the comparison

Use the same environment as the local setup above. For JevOS the following prints the 54 prompts, pipes them to the supervised worker without labels for the correct answers, and evaluates its output separately.

```sh
export PYTHON="$PWD/.decision-env/bin/python"
node slow-bench.js | node guard.js slow .decision-model jevos > predictions.jsonl
node slow-bench.js predictions.jsonl > scores-run.json
```

To try another [pinned model](slow-models.json), use `python3.11 fetch-slow.py smol` and replace `.decision-model jevos` with `.slow-models smol`. The other IDs are `q2` and `q3` for the two quantizations of Qwen2.5 3B. Their checkpoints are about 1.06 and 1.35 GiB. The larger file limits apply only to these digest-checked candidates. Admission still requires the full file size plus 800 MiB overhead and 4 GiB reserve at normal pressure. The same 1,792 MiB worker RSS ceiling applies. GPU memory can exceed process RSS.

For the MLX baseline, start the [Qwen server](SETUP.md#optional-local-model), set LAB_URL to its private URL ending in /lab, and run the following from a second terminal.

```sh
for split in transfer challenge paraphrases; do
  FORMAT=grounded AXIS=1 CASES="$split.json" node eval-text.js > "$split-run.json"
done
```

The [decision benchmark](DECISIONS.md) separately evaluates one binary question at a time. A full policy rewrite can require several questions.

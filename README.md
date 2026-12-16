# Jetstream

**Jetstream reacts 4.5× faster than Skydive (Default).**

Jetstream is an open-source alternative to OpenAI Skydive that runs locally on a laptop, for free. This research preview was tested on a 16 GB M1 Pro Mac.

## Think slowly. React quickly.

Jetstream uses a two-layer architecture. The slow layer can use a language model to turn your spoken or typed instruction into rules. The fast layer can use a decision model like JevOS to pick the next move from what’s on screen. You can change the goal mid-game while Jetstream keeps playing.

In the maze, say “Collect the key,” then “Now seek the exit.” Watch the scout turn back and leave the key behind.

[![Watch Jetstream play Snake, change course in a maze and click blue squares](demos/compiled.jpg)](demos/Jetstream-Compiled.mp4)

[Watch the 54-second tour with compiled rules](demos/Jetstream-Compiled.mp4) · [Watch JevOS decide on every target](demos/Jetstream-JevOS.mp4) · [Setup instructions](#setup-instructions)

## How does it compare with Skydive?

| Metric | Jetstream (JevOS) | Skydive Default | Skydive Fastest |
|---|---:|---:|---:|
| Cost | **Free** | $120/hr | $1,200/hr |
| Latency | **61.3 ms** | 276 ms | 178 ms |

*The 4.5× speedup compares mean latency on the blue squares test, from each square appearing to a click. Jetstream hit [884 of 884 targets](results/targets-jevos.json) with synthetic browser clicks in a [recreation of the 60-second test](TARGETS.md). Skydive’s times come from [OpenAI’s separate recording](https://media.orfloat.com/notes/openai-skydive/targets-1080p-d813000affa2.mp4#t=60), documented by [Orfloat in Figure 5](https://orfloat.com/notes/openai-skydive/#what-fits-between-two-clicks).*

*Jetstream has no inference fees. Hardware and electricity are excluded. Skydive estimates assume $0.04 per purchased credit after included usage, at [OpenAI’s rates](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-plus-and-pro-plans) of 50 credits/min for Default and 500 for Fastest.*

## Setup instructions

1. [Download the preview](https://github.com/VincentLi1/Jetstream/archive/refs/heads/main.zip), unzip it and open **Lab.html** in Chrome.
2. Press **Start run**. While Snake moves, type `seek food and stay upper` and press **Apply**.
3. Switch to `chase tail` and watch Snake change course. Press **Esc** to stop.

The browser demo uses a built-in command grammar. For voice control, follow the [local Whisper setup](VOICE.md). For more flexible instructions, [run JevOS or Qwen on Apple Silicon](SLOW.md).

[Reproduce the blue squares benchmark](TARGETS.md) · [Advanced setup and tests](SETUP.md) · [Source license](LICENSE) · [Media license](MEDIA.md)

## Limitations

We’ve done little testing beyond the games and visual tasks shown here. Currently a research preview.

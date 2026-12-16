# Implementation plan · 15 December 2026

1. Pin Freefall, verify its offline runner, profile this Mac and gate model memory. Establish a lightweight local routing baseline.
2. Ship a self-contained, seeded browser game. Pass only board pixels to a worker. Measure keyboard dispatch, collisions, adherence and missed deadlines.
3. Exercise latest-instruction replacement with a bounded classifier. Compare against a schema-constrained local compiler when memory allows.
4. Reuse the scheduler for randomized reaction and perception fixtures, then paddle tracking and consented gesture video. Compare matched inputs and include failures.
5. Integrate through Freefall’s client and safety gate after verifying permission revocation, physical input priority and release of held keys. Test voice, then packaging and notarization.

No cloud spending or desktop input in this iteration. Each step needs reproducible evidence before a public performance claim.

## 16 December update

The shared controller, bounded rule compiler, guarded MLX tests, three local simulations and third-party holdout are implemented. Gesture scoring has a label fixture and a negative video test. See [experimental evidence](EXPERIMENTS.md).

Next evaluate consented positive hand clips, automatic scene calibration and risk-aware planning under noisy movement. Collect matched goal-change trials on an external system before drawing a latency comparison. Voice control is available in the [browser lab](VOICE.md). Native desktop control remains outside the prototype.

## Gesture and reaction follow-up

[Real photo tests and screenshot reaction trials](VISION.md) are complete. Next use independent consented footage with natural hand motion, evaluate reset detection, and compare identical click conditions with an authorized Skydive session.

## Research preview

The [compiler comparison](SLOW.md) adds a local JevOS backend to the browser lab. The optional launcher uses the same memory supervisor and loopback restrictions as the Qwen server. The offline entry point remains Lab.html. The next experiment should test instructions containing conjunctions inside one relationship and report intent reversals separately from overall accuracy.

## Phone preview and external evaluation

[Mobile controls](PHONE.md) use the same simulation and controller. Validate actual iPhone Dictation on a trusted home network. Measure voice-end to first action separately from transcript-to-plan time.

[Realtime-Bench](https://github.com/RealtimeAgents/Realtime-Bench) publishes 20 tasks with a five-minute wall clock and 1 FPS observations. Its [public Pong task](https://github.com/RealtimeAgents/Realtime-Bench/blob/main/docs/public_tasks.md) requires six returns before three computer points. First build an adapter for the official screenshot and action interface in a Linux environment with Apptainer. Keep its observation cadence and restrictions intact. Report manual calibration and any development exposure. A comparison with Skydive requires results on the same tasks, settings and clock. No Realtime-Bench or Skydive run is claimed.

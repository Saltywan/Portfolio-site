---
summary: "Working out from the text alone whether someone speaking Thai has finished their turn."
---

A voice agent has to know when you've stopped talking. Waiting for silence adds a delay, and it goes wrong when someone hesitates. This paper decides from the transcript instead, using cues such as the particles that end Thai sentences.

We used Thai subtitles from the YODAS corpus, and compared prompting small language models with fine-tuning them.

- **Typhoon2 1B**, fine-tuned: 0.88 F1, about 110 ms on a CPU.
- **Qwen3 0.6B**, fine-tuned: 0.87 F1, about 90 ms on a CPU.

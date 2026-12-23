---
summary: "Working out from the text alone whether someone speaking Thai has finished their turn."
---

A voice agent has to know when you've stopped talking. Waiting for silence adds a delay and can cause the agent to cut in during a hesitation. We tested whether a model could make that decision from the transcript, using clues such as Thai sentence-final particles.

We used Thai subtitles from the YODAS corpus, and compared prompting small language models with fine-tuning them.

- **Fine-tuned Typhoon2-1B** reached 0.881 F1 at about 110 ms per prediction on CPU.
- **Fine-tuned Qwen3-0.6B** reached 0.866 F1 at about 90 ms per prediction on CPU.

![Receiving the certificate of presentation at ICSEC 2025](../../assets/photos/paper-icsec-2025.jpg)

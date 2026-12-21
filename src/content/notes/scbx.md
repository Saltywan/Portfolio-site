---
title: "SCBX R&D and Innovation Lab"
timeline: 2025-scbx-intern
company: "SCBX R&D and Innovation Lab"
role: AI Engineer Intern
start: "2025-06"
end: "2025-07"
date: 2025-07-31
tags: [Work, AI]
logo: SCBX
preview: "Helping a Thai voice agent know when to reply."
summary: "Worked on Thai speech recognition and turn detection for a conversational pipeline."
---

I worked on speech and conversation features in the R&D lab, all in Thai.

## Knowing when someone has finished talking

A voice agent has to decide when it's its turn. Waiting for silence is slow, and people pause in the middle of a sentence, so the agent either lags or interrupts.

I worked on deciding from the words instead. Thai helps here, because sentences often end in particles that give it away. We compared prompting small language models with fine-tuning lightweight ones, and the small fine-tuned models could decide almost instantly.

It became a paper at IEEE ICSEC 2025, [Thai Semantic End-of-Turn Detection for Real-Time Voice Agents](https://arxiv.org/abs/2510.04016).

## Speech recognition

I also compared and fine-tuned Thai speech recognition models. We ended up with a Whisper Medium that was smaller and faster than what was there before.

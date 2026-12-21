---
name: Video chaptering
summary: "Splits YouTube transcripts into titled chapters. LoRA took T5Gemma 2B from 0.15 to 0.50 boundary F1."
sortMonth: "2026-11"
tags: [Uni, AI]
url: https://github.com/Saltywan/llm-video-chaptering
---

This was a group project for a text analytics class. My part was having a language model read the transcript and write the chapters directly.

I fine-tuned four open models with LoRA on 1,000 videos from the YTSeg dataset, then tested them on 1,448 others. The score is F1 on exact chapter boundaries, before and after fine-tuning:

- **T5Gemma 2B:** 0.15 to 0.50
- **T5Gemma 9B:** 0.00 to 0.48
- **Qwen3.5 9B:** 0.40 to 0.37
- **Gemma 4 12B:** 0.45 to 0.34

Qwen and Gemma 4 reason before they answer. My training data only had the answers, so they reasoned less after training and scored lower.

I trained those two again on their own best answers with the reasoning kept in. On a smaller set of 200 videos, Qwen went from 0.42 to 0.44 and Gemma 4 stayed at 0.46.

Long videos are still hard for all of them.

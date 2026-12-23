---
name: Video Chaptering
summary: "Splits YouTube transcripts into titled chapters. LoRA took T5Gemma 2B from 0.15 to 0.50 boundary F1."
sortMonth: "2026-11"
tags: [Uni, AI]
url: https://github.com/Saltywan/llm-video-chaptering
links:
  - { label: T5Gemma adapter, href: "https://huggingface.co/Saltywan/t5gemma-2b-2b-ytseg-chaptering-lora" }
  - { label: Qwen RFT adapter, href: "https://huggingface.co/Saltywan/qwen3.5-9b-ytseg-chaptering-rft-lora" }
featured: 2
---

This was a group project for text analytics. One system found topic shifts by comparing sentence embeddings on either side of a possible cut. Another trained a Transformer to score each sentence as a possible chapter start. My part was seeing if a language model could pick the cuts and come up with the titles in one go.

## From transcript to chapters

I used the English transcripts and sentence-level chapter labels from YTSeg. I numbered the sentences and packed them into windows of up to 8,192 input tokens. Each window could see up to 16 context sentences on either side. I kept each predicted cut only from the window that owned that sentence, then stitched the JSON lists of starts and titles back together.

## What LoRA changed

I trained a LoRA adapter for each model on one pass over 1,000 training videos. On the 1,448-video test split, I counted a cut as correct only if it lined up with the exact reference sentence. The table averages boundary F1 over videos. A malformed outline from any window gave that video a zero.

| Model | Zero-shot | LoRA |
| --- | ---: | ---: |
| T5Gemma 2B–2B | 0.149 | **0.500** |
| T5Gemma 9B–2B | 0.003 | 0.484 |
| Qwen3.5 9B | 0.403 | 0.365 |
| Gemma 4 12B | 0.451 | 0.344 |

For T5Gemma 2B–2B, the number of failed videos dropped from 477 to four. On the 970 videos where both versions returned valid outlines, F1 still went from 0.222 to 0.544. The gains included better cuts as well as cleaner output. Qwen and Gemma 4 went the other way. Training them on the final outline alone shortened their reasoning and lowered their scores.

## Rejection-sampling fine-tuning

I tried RFT on those two models. Each base model answered a training window four times. I kept the candidate with the best boundary F1 when it reached at least 0.5, then trained on both its reasoning and its final outline. The larger run sampled all 1,306 training windows and kept 599 for Qwen and 573 for Gemma 4.

On 200 development videos, Qwen moved from 0.420 zero-shot to 0.440 with RFT, and Gemma 4 went from 0.459 to 0.464. Both models spent more time reasoning again. The uncertainty on Qwen’s gain included zero, and these runs were scored only on development videos. Long transcripts were still the weakest part of the pipeline. [Results and failure analysis](https://github.com/Saltywan/llm-video-chaptering/blob/main/reports/failure-analysis.md)

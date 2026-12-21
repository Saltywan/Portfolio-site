---
name: Thai Binoculars
summary: "An early project that detected LLM-generated text in Thai."
sortMonth: "2024-04"
tags: [Competition, AI]
url: https://github.com/Saltywan/Binoculars
relatedTimeline:
  - 2024-apicta-binoculars
  - 2024-ticta-binoculars
  - 2024-higher-ed-innovation-binoculars
backlog: true
---

## What it does

It guesses whether a piece of Thai text was written by a person or an AI.

It builds on Binoculars, a method from another research team. Two similar language models read the same text, and you compare how surprised each one is. AI text tends to be unsurprising in a way that human text isn't, and nothing needs training.

## What we changed

The original was set up for English with the Falcon models. We swapped in Typhoon, a Thai model, and worked out new cut-off scores for Thai. The demo takes pasted text or a PDF.

## Looking back

This was early on, and it shows. The repo is broken and the models are old now. I've left it alone instead of tidying it up, because that's how it was. It still took us to three award events in 2024, including one in Brunei.

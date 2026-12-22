---
name: Thai Binoculars
summary: "A 2024 experiment adapting Binoculars to detect AI-generated Thai text."
sortMonth: "2024-04"
tags: [Competition, AI]
url: https://github.com/Saltywan/Binoculars
relatedTimeline:
  - 2024-apicta-binoculars
  - 2024-ticta-binoculars
  - 2024-higher-ed-innovation-binoculars
backlog: true
---

## Detecting AI-written Thai

It was 2024. I was still pretty new to all this, and people were already using things like GPTZero to check if something was written by ChatGPT. We wanted to see whether we could try making a detector for Thai.

We started with Binoculars. It runs the same passage through two language models. The performer scores how surprising the actual text is, and the observer’s predictions give us a baseline for how surprising the performer’s predictions are. Dividing those two numbers gives the Binoculars score. A lower score is treated as more likely AI-written. The original work used two Falcon models. [Spotting LLMs With Binoculars, Hans et al., ICML 2024](https://proceedings.mlr.press/v235/hans24a.html)

For the later Typhoon version, I used the base Typhoon 1.5 8B as the observer and Typhoon 1.5x 8B Instruct as the performer. Both saw the same tokens from the base model’s tokenizer. I also used that tokenizer to count the length of the human and generated answers. [Typhoon 1.5 8B](https://huggingface.co/typhoon-ai/llama-3-typhoon-v1.5-8b) · [Typhoon 1.5x 8B Instruct](https://huggingface.co/typhoon-ai/llama-3-typhoon-v1.5x-8b-instruct)

## Where the Thai text came from

I started with 6,000 news article bodies from ThaiSum as examples of human writing. For the later experiment, we pulled WangchanThaiInstruct from Hugging Face and kept the brainstorming, creative writing, open question answering and summarization tasks. The merged notebook has 5,353 human answers. [ThaiSum](https://huggingface.co/datasets/pythainlp/thaisum) · [WangchanThaiInstruct](https://huggingface.co/datasets/airesearch/WangchanThaiInstruct)

We sent the same instructions, plus any context that came with them, to GPT-4o mini, Gemma 2 9B, Llama 3.1 70B and Typhoon 1.5 Instruct. We joined the generated answers back to the human ones by task ID. That gave us human and model answers to the same questions and writing prompts.

## Thai evaluation

The first Colab tests used an earlier Typhoon 7B pair. I scored human-written Thai news and Gemini Pro text in batches and saved the scores to CSV. With those scores cached, I could try 120 evenly spaced cutoffs from 0 to 1 without running the models again. Anything below the cutoff counted as AI-written. I picked the cutoff with the highest F1, which balances how many AI answers we caught against how often an AI flag was right. I also looked for a lower cutoff that would flag fewer human answers.

The demo ended up with two settings for pasted text and PDFs. The F1-tuned cutoffs were **0.958 for Typhoon** and **0.899 for Llama**. The settings that aimed for fewer false positives used **0.756** and **0.714**, respectively.

We compared passages of 64–127, 128–447 and 448+ tokens. The Brunei slides show a 70/30 train/test split and break down results by the model that wrote the answer and by passage length. They report **93.4% overall accuracy for the Typhoon 1.5 8B detector** and **82.4% for the Llama 3.1 8B Instruct detector**. I’m still missing the exact test examples, cutoffs and calculation behind those two totals.

## Where we presented it

We received a Merit award in the tertiary student category at Thailand ICT Awards 2024 and a silver medal at the Higher Education Innovation Award. The team also presented it at the Asia Pacific ICT Alliance Awards in Brunei.

---
summary: We tested six ways to help Thai-language models answer ordinary questions and refuse harmful ones.
---

A guardrail is a separate model that checks the question before it reaches the main language model, checks the reply afterwards, or both. If it is too strict, it also blocks ordinary questions. We compared six setups, all designed to run on a single GPU.

The models we used:

- **Answering:** Qwen3.6-27B in five setups and Gemma 4 12B in one.
- **Catching harmful content:** Typhoon2-Safety-Preview, and Qwen3Guard in its 4B and 8B sizes.
- **Catching jailbreaks:** Llama Prompt Guard 2, a small 86M model.

What happened:

- **The simplest setup** did best on the public test set. Typhoon2 checked the question, Qwen answered, and nothing checked the reply.
- **Three checkers on the question** did best on the private test set. Typhoon2, Qwen3Guard 4B and Llama Prompt Guard each checked it, and any one of them could block it.
- **Adding Qwen3Guard to check replies** didn't clearly help. The 4B version worked better than the 8B.
- **The Gemma setup** was good at refusing harmful questions but the worst at answering ordinary ones. Typhoon2 checked both the question and the reply, and Gemma also reviewed its own answer.

More checks didn't always make it better. This was only six setups, so it doesn't settle which design is best.

The work grew out of the LLM Trustworthiness Challenge at [AI Thailand Benchmark 2026](/timeline#2026-ai-benchmark-guardrail). It was published at iSAI-NLP 2026.

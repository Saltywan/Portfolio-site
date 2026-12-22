---
summary: We tested six ways to help Thai-language models answer ordinary questions and refuse harmful ones.
---

A guardrail can screen a question before it reaches the language model, check the reply after generation, or do both. We compared six configurations to see how those choices affected safety and helpfulness.

One check before generation gave the highest score on the public evaluation split. Three checks before generation scored highest on the private split. In some configurations, checking replies too rejected answers that were already safe.

The work grew out of the LLM Trustworthiness Challenge at [AI Thailand Benchmark 2026](/timeline#2026-ai-benchmark-guardrail). It was accepted at iSAI-NLP 2026.

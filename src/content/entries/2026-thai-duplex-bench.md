---
summary: "A benchmark for how voice models handle live conversation in Thai."
---

A voice model that listens while it talks has to deal with interruptions, pauses and quick replies like “ครับ”. We built a benchmark to test that in Thai, and to check whether a model stays in a customer-service role.

It has 555 test items. Most of the audio is synthetic, but the listener-reply items use real conversations from the LOTUSDIS corpus.

We ran three systems as a first baseline:

- **GPT Realtime Mini** answered fastest and handled interruptions best, but scored lowest on the service tests.
- **Gemini Live** was slower, and scored close to the top on the service tests.
- **A basic pipeline** of speech recognition, a language model and speech synthesis was the slowest. It scored about the same as Gemini Live on service, but couldn't handle interruptions in our setup.

None of them were good at short Thai listener replies. The best got the timing right 15% of the time. The service scores came from an AI judge, so they are estimates.

These results are probably outdated by now. The GPT and Gemini versions we tested were from December 2025, and a lot of new voice models have come out since.

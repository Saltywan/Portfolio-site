---
summary: "A benchmark for Thai voice models that listen and talk at the same time."
---

A voice model that can listen while speaking has to decide what to do when someone interrupts or says a quick “ครับ” to show they are listening. We built Thai-Duplex-Bench to measure those behaviours in Thai.

It has 555 test items and 1,015 audio files, in two parts:

- **Conversation:** 330 items on taking turns, short listener replies and interruptions.
- **Service:** 225 items on staying in role and following instructions, set in banking, airlines, hospitals, insurance and online shopping.

The dataset combines audio derived from LOTUSDIS with synthetic speech. In our evaluation, GPT Realtime Mini responded faster than Gemini Live and handled interruptions better. Gemini Live was better at matching Thai listener cues. A pipeline with separate speech recognition, language, and speech synthesis models scored highest on the service-role tests.

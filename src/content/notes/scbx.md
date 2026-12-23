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
preview: "Thai speech recognition and turn detection."
summary: "I built a turn detector for a Thai call-center voice agent and worked on faster speech recognition."
---

From 5 June to 31 July 2025, I worked on a Thai call-center voice agent in the R&D lab. A caller could pause halfway through explaining a problem and the agent would jump in. It could happen several times in the same call, making it hard to finish what you were saying.

![In an SCBX internship T-shirt, next to the SCBX sign](../../assets/photos/work-scbx-2025.jpg)

## Call-center turn detection

The agent used speech recognition (ASR) to turn the caller’s audio into text, a large language model (LLM) to write the reply, and text-to-speech (TTS) to read it back. I built a turn detector that sat between speech recognition and the language model. It checked the transcript so far to decide whether to keep listening or hand it to the language model for a reply.

## Thai speech recognition

I compared and fine-tuned Thai speech recognition models, including Whisper Medium. The goal was to reduce inference time and model size while keeping transcripts accurate. I evaluated the recognizers on their own and tested them end to end in the conversation pipeline.

## Turn-detection paper

We later ran a separate study using Thai subtitles from the public YODAS corpus to compare turn-detection methods. I was the first author of [Thai Semantic End-of-Turn Detection for Real-Time Voice Agents](/timeline/2025-thai-semantic-eot) at IEEE ICSEC 2025.

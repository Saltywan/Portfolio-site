---
name: jpext
summary: "Japanese subtitles for YouTube, with furigana, romaji and click-a-word meanings."
sortMonth: "2026-11"
tags: [Hobby, Vibe]
url: https://github.com/Saltywan/jpext
featured: 1
---

## What it does

It's a Chrome extension I made for learning Japanese from YouTube. Under each line it shows the reading over the kanji, optional romaji, and the English for each phrase.

- Click a word to see its meaning and save it to a vocab list.
- Words I'm learning get underlined in later subtitles. Words I know lose their furigana.
- A transcript sits beside the video, where I can save, replay and loop lines.

## How it works

The extension reads the Japanese captions YouTube has already loaded. A small helper on my computer, written with Bun, looks up words in the JMdict dictionary and asks a language model to fix the captions, split them into phrases and translate them. It can also transcribe the audio with Whisper as a second source.

Nothing runs by itself. Each video starts idle, and I start each step.

There's also a lite mode without the helper, with furigana, romaji and common meanings only.

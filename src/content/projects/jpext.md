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

## YouTube captions and local ASR

I can use YouTube’s Japanese captions or have the Bun helper transcribe the audio on my Mac. The local path uses `yt-dlp` to get the audio, FFmpeg to decode five-minute chunks, and **Whisper Large V3 Turbo** through `mlx-whisper` to get Japanese text with word timestamps. It starts with the chunk I’m watching and shows the transcript a chunk at a time. If I stop halfway through, it can pick up from the chunks it hasn’t finished.

The chunks overlap so Whisper can hear words that run across a seam. Each word belongs to the chunk where it starts, so it only shows up once. The helper can rejoin a line split by a seam and use YouTube captions to fill clear gaps where Whisper missed speech. Those fills get estimated timings. When the language model cleans up a Whisper line, it keeps the same start and end times so the text still lines up with the audio.

## Readings and translation

The Mac helper uses SudachiPy with the core Sudachi dictionary to split each line into words and get their readings, dictionary forms and parts of speech. I use those readings for the furigana above kanji. For click-to-look-up meanings, the helper keeps the English entries from JMdict, a Japanese dictionary, in SQLite. It uses the spelling, reading and part of speech to rank matches. If a subtitle says 食べた, clicking 食べ can bring up 食べる (“to eat”). [SudachiPy](https://pypi.org/project/SudachiPy/) · [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html)

A language model can clean up the Japanese, split a line into phrases with English glosses, and translate the whole line. YouTube’s captions can also give it a wording hint while the ASR track keeps control of the timing.

Each video starts idle, and I start transcription and language-model processing myself. The extension also has a lite mode that uses Kuromoji for readings and a smaller set of JMdict entries for common word meanings directly in Chrome.

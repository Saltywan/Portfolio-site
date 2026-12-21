---
name: AniLearn
summary: "Turns a Thai maths or physics problem into a step-by-step animated solution, with a teacher approving it before students see it. Top 10 at AIS JUMP THAILAND."
lede: "Turns a Thai maths or physics problem into a step-by-step animated solution, with a teacher approving it before students see it."
sortMonth: "2026-09"
tags: [Hackathon, AI]
when: "Sep 2026"
team: Jumbo37
timeline: 2026-ais-jump-hackathon
links:
  - { label: Repo, href: "https://github.com/Saltywan/AISJump26-Jumbo37" }
---

## What it does

A teacher types in a maths or physics problem, or uploads a photo of one. The app writes a page that draws the solution step by step, in Thai. The teacher checks it, and only then can students open it, step through it and ask questions about that problem.

We made it because a textbook shows one still picture, and one teacher with a full classroom can't draw every solution by hand.

## How it works

Gemini 3.8 Flash writes each page on top of a JavaScript library we made for the steps, formulas and drawing. Then a checker opens the page in a real browser and looks for overlapping labels, broken formulas and drawings that never move.

The pages contain code written by a model, so they run in a locked-down frame on a separate address and can't reach the rest of the app. The app itself is React, FastAPI and PostgreSQL.

On our 68 test problems, letting the model think longer cut overlapping labels from 35 to 23.

## The hard part

If the model misreads a photo, it makes a perfect page for the wrong problem, and every automatic check passes. So each page has to say which problem it read, and the teacher compares that with the photo before publishing.

The checker fooled us too. It reported zero problems twice while it was broken. Now there is one page that is built to fail, and if the checker doesn't catch it, we don't trust the rest.

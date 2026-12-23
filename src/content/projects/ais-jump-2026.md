---
name: AniLearn
summary: "Turns a Thai math or physics problem into a step-by-step animated solution, with a teacher approving it before students see it. Top 10 at AIS JUMP THAILAND."
lede: "Turns a Thai math or physics problem into a step-by-step animated solution, with a teacher approving it before students see it."
sortMonth: "2026-09"
tags: [Competition, AI]
when: "Sep 2026"
team: Jumbo37
timeline: 2026-ais-jump-hackathon
links:
  - { label: Repo, href: "https://github.com/Saltywan/AISJump26-Jumbo37" }
---

## What it does

A teacher types in a math or physics problem, or uploads a photo of one. The app writes a page that draws the solution step by step, in Thai. The teacher checks it, and only then can students open it, step through it and ask questions about that problem.

We made it because a textbook shows one still picture, and one teacher with a full classroom can't draw every solution by hand.

## Model evaluation

We tried Gemini, GPT, Qwen, DeepSeek and other models on Thai math and physics problems. We checked whether the calculations made sense, whether the diagrams rendered, and how readable the steps were. Gemini 3.8 Flash gave us the best balance of quality and cost for this task. On our 68-problem set, raising its reasoning setting reduced overlapping labels from 35 to 23.

## Animation system

We wrote Thai prompts for the solution steps and built an HTML shell to control how those steps appeared. The model supplied the math, the explanations and drawing instructions. The shell handled layout, step controls and animation. It used SVG for scenes such as force diagrams, JSXGraph for coordinate geometry and plots, and KaTeX for equations. Keeping the controls and drawing rules in JavaScript meant we could fix the renderer and replay existing pages.

A browser checker steps through the pages and flags overlaps, broken formulas and missing animation. The generated pages run in a sandboxed frame on a separate origin.

## Teacher review

The checks can catch display problems, so we also reviewed whether the diagrams actually explained the right thing. In a separate 20-problem run, all final answers matched the answer key, and four physics diagrams were misleading or wrong. The review screen shows the problem the model read next to the original upload, so a teacher can catch a misread photo or a bad diagram before publishing.

![Our team on stage at the JUMP THAILAND Hackathon 2026 demo day](../../assets/photos/comp-ais-jump-2026-team.jpg)

![Group photo in front of the AIS Academy backdrop, September 2026](../../assets/photos/comp-ais-jump-2026.jpg)

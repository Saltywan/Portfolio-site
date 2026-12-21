---
name: Peer
summary: "Lets Codex, Claude Code and Antigravity consult each other and hand off work."
sortMonth: "2026-09"
tags: [Hobby, Vibe, AI]
url: https://github.com/Saltywan/Peer
featured: 2
---

## What it does

I use Codex, Claude Code and Antigravity. Peer lets one of them ask another for a second opinion or hand work over, without me copying text between them.

- **Consult:** read the code and answer, without changing anything.
- **Work:** make the change and report back.
- **Debate:** two of them go back and forth for a few rounds.

Conversations have names, so an agent can come back later and carry on where it left off.

## How it works

It's a Python script with no dependencies. It runs each tool's own command line and uses that tool's own saved sessions, so there's no server and no separate chat history.

Most of the work is permissions. Each tool has its own idea of what "read-only" means, so Peer sets the right limits for each one and never turns the safety checks off by default.

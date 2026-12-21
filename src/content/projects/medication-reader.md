---
name: Medication Reader
summary: "Turns photos of Thai medicine labels into an editable list a pharmacist checks, and flags possible drug interactions offline."
sortMonth: "2026-11"
tags: [Hackathon, AI]
when: "Nov 2026"
timeline: 2026-codex-hackathon
image: ../../assets/photos/medication-reader-review.jpg
imageAlt: "The review screen: two medicines read from a label photo, and a warning that warfarin and aspirin together can increase bleeding risk."
url: https://github.com/Saltywan/Medication-Reconciliation
---

## What it does

Patients often arrive with medicines from several places. A pharmacist takes a photo of the labels, and the app turns it into a list they can edit. When the list is right, they copy it into the hospital system or download it.

It also checks the list for possible interactions and repeated ingredients. If it can't assess a pair, it says so instead of staying quiet.

## How it works

An OpenAI model finds each package in the photo and reads the label. Every field it fills in has to quote the words it came from, and the code checks the value against that quote. Anything unclear stays blank for the pharmacist.

Medicines are matched to the Thai Medicines Terminology, about 34,000 products. The interaction rules come from FEST, a Norwegian database. Both sit in SQLite, so the checks work without internet or an API key.

## The hackathon

It was the Sea x OpenAI Regional Codex Hackathon in November 2026. We built it as a team, and I worked on the offline drug data, the matching and parts of the review screen.

It's a prototype. Only about 31% of the Thai products map to the interaction data, so an empty result doesn't mean a combination is safe.

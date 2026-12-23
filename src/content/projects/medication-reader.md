---
name: Medication Reader
summary: "Turns Thai medicine-label photos into a draft medication list for pharmacists to review during patient intake."
sortMonth: "2026-11"
tags: [Competition, AI]
when: "Nov 2026"
timeline: 2026-codex-hackathon
team: John67
image: ../../assets/photos/medication-reader-review.jpg
imageAlt: "Medication review screen with two example entries and a potential interaction flagged for review."
url: https://github.com/Saltywan/Medication-Reconciliation
links:
  - { label: Hackathon, href: "https://luma.com/39zve8ph" }
featured: 1
---

## Medication reconciliation at intake

When a patient transfers hospitals or comes in for urgent care, the receiving team may have medicine bags from several clinics and only part of the history. A label can tell staff what was dispensed. Staff still have to find out what the patient is actually taking.

We built an intake prototype that turns photos of Thai medication labels into editable rows. Staff can compare the rows with the original labels, correct the details, mark current use and export a dated handoff. The demo used a mock hospital import with a pharmacist approval step.

## Label evidence and local checks

An OpenAI model identifies separate packages in a photo and extracts fields such as medicine name, strength and directions. The review shows where each suggestion came from so staff can verify it. For example, the app can turn the Thai directions for morning, midday and evening doses into three editable schedule entries.

In the local review flow, staff can confirm a match against Thai Medicines Terminology and check for possible interactions or shared ingredients. The checks use local SQLite copies of the catalog and Norway’s FEST data. The FEST mapping covers only part of the Thai catalog, and the review marks pairs it cannot assess.

## Sea x OpenAI Regional Codex Hackathon

Our four-person team, John67, pitched the prototype as Med Rec in Bangkok on 21 November 2026. We were one of 40 teams selected from nearly 300 applicant teams. That was 145 participants out of more than 1,160 individual applicants. [Opening remarks](https://mdes.go.th/news/detail/11842-%E0%B8%A3%E0%B8%A1%E0%B8%8A-%E0%B8%94%E0%B8%B5%E0%B8%AD%E0%B8%B5-%E0%B9%80%E0%B8%9B%E0%B8%B4%E0%B8%94%E0%B8%87%E0%B8%B2%E0%B8%99--Sea-x-OpenAI-Regional-Codex-Hackathon--%E0%B8%AB%E0%B8%99%E0%B8%B8%E0%B8%99%E0%B8%84%E0%B8%99%E0%B9%84%E0%B8%97%E0%B8%A2-%E0%B9%80%E0%B8%9B%E0%B8%A5%E0%B8%B5%E0%B9%88%E0%B8%A2%E0%B8%99%E0%B8%9C%E0%B9%88%E0%B8%B2%E0%B8%99%E0%B8%88%E0%B8%B2%E0%B8%81%E0%B8%9C%E0%B8%B9%E0%B9%89%E0%B9%83%E0%B8%8A%E0%B9%89%E0%B8%AA%E0%B8%B9%E0%B9%88%E0%B8%99%E0%B8%B1%E0%B8%81%E0%B8%9E%E0%B8%B1%E0%B8%92%E0%B8%99%E0%B8%B2-%E0%B9%82%E0%B8%8A%E0%B8%A7%E0%B9%8C%E0%B8%A8%E0%B8%B1%E0%B8%81%E0%B8%A2%E0%B8%A0%E0%B8%B2%E0%B8%9E%E0%B8%97%E0%B8%B1%E0%B8%81%E0%B8%A9%E0%B8%B0-AI-%E0%B9%83%E0%B8%99%E0%B8%95%E0%B8%A5%E0%B8%B2%E0%B8%94%E0%B9%82%E0%B8%A5%E0%B8%81) · [Event recap](https://brandinside.asia/sea-openai-regional-codex-hackathon/)

Two of my teammates were pharmacy students at Chulalongkorn University (RxCU). We worked together on what a pharmacist needs to check before accepting a medication entry. I worked on Thai product matching, the local reference data and parts of the review screen.

We used Codex on scoped implementation and testing tasks while building the prototype.

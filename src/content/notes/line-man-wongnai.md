---
title: "LINE MAN Wongnai"
timeline: 2026-lmwn-intern
company: "LINE MAN Wongnai"
role: Machine Learning Engineer Intern
start: "2026-06"
end: "2026-07"
date: 2026-07-31
tags: [Work, AI]
logo: LMWN
preview: "Personalized menu suggestions at checkout."
summary: "I took a checkout recommendation model into production and built an agent-assisted workflow for model deployment."
---

From 2 June to 31 July 2026, I worked on two projects at LINE MAN Wongnai. The first brought personalized suggestions to checkout. The second focused on shortening the work between training a model and serving it in the app.

## People Also Order

People Also Order suggests menu items that go with what is already in your cart. Our data science intern trained a LightGBM model to personalize the order of those suggestions. I took the trained ranker into production and worked with our software engineering intern on the interface between checkout and the model service.

I built the gRPC serving layer, integrated feature retrieval, and used k6 to see how the model service handled expected peak traffic. I tuned the serving code and helped roll out the new ranker in stages.

## Agent-assisted model deployment

I built a workflow that used an AI coding agent and the team’s existing deployment libraries to turn a training project into a service. Scripts handled repeatable work like running benchmarks. The agent helped diagnose bottlenecks and propose changes, and engineers reviewed interface and rollout decisions.

I tried the workflow on People Also Order and in mock runs. The People Also Order trial shortened the time spent preparing and tuning that model for production.

At the end, our project was one of six picked to present to the CEO and CTO.

![Three of us at the office next to a giant LINE MAN mascot, two with a red line drawn across their eyes, holding a card that reads "Junior 2026 Capstone Project, Winner"](../../assets/photos/work-lmwn-2026.jpg)

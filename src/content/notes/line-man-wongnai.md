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
summary: "Shipped a personalized ranker to the checkout page and built an agentic workflow for deploying models."
---

I worked on People Also Order, the suggestions you see at checkout in the LINE MAN app.

## What I did

- Put a personalized LightGBM ranker on the checkout page. It picks which menu items to suggest to each person.
- Built the service around it with gRPC and connected it to the feature store.
- Load tested it with k6 and tuned it for busy hours.
- Released it in stages, starting with a small share of real traffic.

I also built an agentic workflow that helps with deploying and tuning models, which made getting a model to production about twice as fast.

At the end, our project was one of six picked to present to the CEO and CTO.

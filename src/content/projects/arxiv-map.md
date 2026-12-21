---
name: arXiv cs.AI map
summary: "A year of AI research abstracts, clustered with BERTopic."
sortMonth: "2025-05"
tags: [Hobby, AI]
url: https://saltywan.github.io/Arxiv-Clustering/
links:
  - { label: Website, href: "https://saltywan.github.io/Arxiv-Clustering/" }
  - { label: Repo, href: "https://github.com/Saltywan/Arxiv-Clustering" }
featured: 3
---

## What it does

It's a map of about 36,000 AI paper abstracts from arXiv, from March 2024 to March 2025. Papers about similar things sit close together, and you can zoom in and hover to read them.

## How it works

Each abstract becomes a vector. UMAP squashes the vectors down, HDBSCAN finds the dense groups, and BERTopic works out which words describe each group. That gave 113 topics, plus papers that didn't fit anywhere.

GPT-4o then turned each group's keywords into a short label.

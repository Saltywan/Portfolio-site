---
name: arXiv cs.AI Map
summary: "An interactive map of 36,585 arXiv abstracts using Stella embeddings and BERTopic."
sortMonth: "2025-05"
tags: [Uni, AI]
url: https://saltywan.github.io/Arxiv-Clustering/
links:
  - { label: Website, href: "https://saltywan.github.io/Arxiv-Clustering/" }
  - { label: Repo, href: "https://github.com/Saltywan/Arxiv-Clustering" }
featured: 3
---

## What’s on the map

For a uni project, I took 36,585 abstracts from arXiv’s `cs.AI` category, covering March 2024 to March 2025. Each dot is a paper. You can zoom into a group, hover to see titles, and search the map.

## From abstracts to clusters

I started with a CSV of titles, abstracts and submission dates. The notebook loads precomputed abstract embeddings from **`NovaSearch/stella_en_400M_v5`**. UMAP reduces those vectors to five dimensions using cosine distance. HDBSCAN then finds dense groups, with a minimum cluster size of 50.

That first pass gave me **112 topics**, with 13,657 papers in the outlier bucket. I used BERTopic’s embedding-based outlier step to assign those papers to the existing topics, then recomputed the topic representations. BERTopic uses class-based TF-IDF to find words and two-word phrases that stand out in a cluster. I gave GPT-4o representative abstracts and keywords and asked for a label of up to five words.

## Drawing the map

I ran UMAP again on the original embeddings to get two coordinates per paper for the browser. The map uses those coordinates for position and the five-dimensional clustering result for color. DataMapPlot exports it as an interactive HTML page. The notebook also groups submissions by month and plots how the topics change over time. [BERTopic notebook](https://github.com/Saltywan/Arxiv-Clustering/blob/main/Bertopic.ipynb)

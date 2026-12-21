---
summary: "A class Kaggle with five separate tasks on game player data. 1st on the public and private leaderboards."
---

- **Finding cheaters:** LightGBM, XGBoost and CatBoost stacked together, with a tuned threshold.
- **Player segments:** the same kind of stack, 0.967 macro F1 in cross-validation.
- **Monthly spending:** another stack, trained on absolute error.
- **Sorting images into five classes:** a fine-tuned ConvNeXt V2, 0.989 macro F1 on validation.
- **Spotting odd accounts without labels:** a PCA-based detector from PyOD.

The notebooks are in the repo.

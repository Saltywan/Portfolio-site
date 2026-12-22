---
summary: "Forecasting monthly electricity use from very little data. I did this one alone."
---

There were 114 rows of training data and three series to forecast.

I used TimesFM, a forecasting model that comes already trained. A linear regression handled the extra columns first, then TimesFM forecast what was left over. I also tried averaging it with Chronos and a Temporal Fusion Transformer.

I finished fourth out of 77 on Kaggle. Super AI Engineer’s official results gave me the third-place award.

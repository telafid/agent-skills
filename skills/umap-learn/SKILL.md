---
name: umap-learn
description: Reduce dimensions with UMAP (umap-learn) when the user asks for a 2D or 3D embedding plot, UMAP before clustering with HDBSCAN, UMAP features for a classifier, supervised or semi-supervised UMAP, densMAP, Parametric UMAP, or how to tune n_neighbors, min_dist and metric.
---

# Reduce dimensions with UMAP

UMAP keeps local neighborhoods. It does not keep global distances, cluster sizes or densities. Use it to look at data or to prepare features. Do not read distances between clusters on a UMAP plot as real distances.

## 1. Prepare the input

1. Remove or impute NaN and infinite values. UMAP rejects them.
2. Scale continuous features when their units differ, for example with `StandardScaler`. For counts or text, use a suitable metric such as `cosine` or `hellinger` instead.
3. Remove exact duplicate rows or count them. Many duplicates can break the neighbor graph.
4. For more than about 100 features, consider PCA to 50 components first. It is faster and often removes noise.
5. Do not name a local file `umap.py`. It hides the installed package.

## 2. Choose the parameters for the goal

| Goal | `n_neighbors` | `min_dist` | `n_components` |
|---|---|---|---|
| Plot for people | 15 (default) | 0.1 (default) | 2 |
| Show fine local structure | 5 to 10 | 0.0 to 0.1 | 2 |
| Show broad structure | 50 to 200 | 0.5 | 2 |
| Input for density clustering | 30 | 0.0 | 5 to 10 |
| Features for a model | 15 to 30 | 0.0 to 0.1 | 5 to 20 |

Use `metric="cosine"` for embeddings and text vectors, `"euclidean"` for scaled continuous data, `"jaccard"` for binary sets, and `"precomputed"` with a distance matrix. Try two or three settings and show them side by side. A single plot is one view, not the truth.

## 3. Fit and transform

```python
import umap
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

reducer = make_pipeline(StandardScaler(), umap.UMAP(n_neighbors=15, min_dist=0.1, random_state=42))
emb_train = reducer.fit_transform(X_train)
emb_test = reducer.transform(X_test)
```

- When UMAP feeds a model, fit it on the training split only, and call `transform` on the validation and test splits. Fitting on all rows leaks the structure of the test rows into the features. Put UMAP inside a scikit-learn `Pipeline` so that cross-validation refits it per fold.
- Supervised UMAP (`fit(X, y)`) uses the labels. Never fit it with test labels. Its plot separates the classes by design, so it does not show that the classes are separable.
- For semi-supervised UMAP, set the label of unlabeled rows to `-1`.

## 4. Cluster with UMAP and HDBSCAN

```python
from sklearn.cluster import HDBSCAN

emb = umap.UMAP(n_neighbors=30, min_dist=0.0, n_components=10, random_state=42).fit_transform(X_scaled)
labels = HDBSCAN(min_cluster_size=50).fit_predict(emb)
```

- Fit a separate 2D UMAP for the plot. Cluster on the higher dimensional embedding.
- Report the noise fraction (label `-1`). Do not drop noise points without saying so.
- Check stability: repeat with three or more seeds and compare labels with the adjusted Rand index. Also compare with clustering on PCA output without UMAP.
- Use external labels, when they exist, only to evaluate. Do not tune on them and then report the same score.

## 5. Check the embedding

- Measure how well local neighbors are kept with `sklearn.manifold.trustworthiness(X, emb, n_neighbors=15)`. Values near 1 are good.
- Color the plot by known variables, including technical ones such as batch or site. A cluster that follows the batch is an artifact, not biology or behavior.
- When a downstream model uses the embedding, compare it with the same model on the raw or PCA features.

## 6. Reproducibility

Set `random_state` for repeatable results on the same software and hardware. With `random_state` set, UMAP runs on one thread and is slower. Leave it unset for speed when exact repeats do not matter. Coordinates can rotate or flip between runs, so compare neighborhoods or cluster labels, not raw coordinates.

## Advanced options

For densMAP, Parametric UMAP, AlignedUMAP, inverse transforms and the full parameter list, read [parameters and variants](references/parameters-and-variants.md).

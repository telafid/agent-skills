# Parameters and variants

## Main parameters of `umap.UMAP`

| Parameter | Default | Effect |
|---|---|---|
| `n_neighbors` | 15 | Size of the local neighborhood. Larger values keep more global structure |
| `min_dist` | 0.1 | How tightly points pack. 0.0 gives dense clumps, good for clustering |
| `n_components` | 2 | Output dimensions |
| `metric` | `"euclidean"` | Distance in the input space. Also `"cosine"`, `"manhattan"`, `"correlation"`, `"hellinger"`, `"jaccard"`, `"precomputed"` |
| `spread` | 1.0 | Scale of the embedded points, used with `min_dist` |
| `n_epochs` | Auto | More epochs give a more converged layout |
| `learning_rate` | 1.0 | Step size of the optimization |
| `init` | `"spectral"` | `"random"` or an array. Spectral is more stable |
| `random_state` | None | Seed. Forces one thread |
| `transform_seed` | 42 | Seed for `transform` |
| `low_memory` | True | Lower memory use for the neighbor search |
| `target_metric` | `"categorical"` | Metric for `y` in supervised UMAP |
| `target_weight` | 0.5 | Balance of data and labels in supervised UMAP |
| `densmap` | False | Keep local density |
| `unique` | False | Merge exact duplicates before the fit |

## densMAP

`umap.UMAP(densmap=True, dens_lambda=2.0)` adds a term that keeps the local density of the input. Use it when the size or spread of a cluster carries meaning. It is slower than plain UMAP.

## Parametric UMAP

```python
from umap.parametric_umap import ParametricUMAP

embedder = ParametricUMAP(n_components=2)
emb = embedder.fit_transform(X_train)
emb_new = embedder.transform(X_new)
```

It trains a neural network encoder, so `transform` is fast for new data. It needs TensorFlow and Keras. Check the installed versions first.

## Inverse transform

`reducer.inverse_transform(points)` maps 2D points back to the input space. It works only for some metrics and is an approximation. Use it to explore, not to generate data.

## AlignedUMAP

`umap.AlignedUMAP().fit(list_of_arrays, relations=list_of_dicts)` embeds related datasets (for example time slices) so that matched points stay near each other. Each dict maps row indices of one slice to row indices of the next.

## Useful outputs

- `reducer.embedding_` holds the training embedding.
- `reducer.graph_` holds the fuzzy neighbor graph as a sparse matrix. Connected components of this graph show disconnected groups.
- `umap.plot.points(reducer, labels=y)` draws the embedding. It needs the `umap-learn[plot]` extra.

## Performance

The neighbor search dominates on large data. Reduce with PCA first, or use a GPU version such as cuML `UMAP`. Check that the GPU version gives a similar trustworthiness score before you switch.

# Model selection

Start simple. Add complexity only when the validation score improves by more than the variance across folds.

## Supervised models

| Situation | First choice | Then try |
|---|---|---|
| Tabular data, mixed types | `HistGradientBoostingClassifier` or `HistGradientBoostingRegressor` | `RandomForest*` |
| Need coefficients or a simple model | `LogisticRegression`, `Ridge`, `Lasso`, `ElasticNet` | Splines with `SplineTransformer` |
| Many sparse features (text) | `LogisticRegression` or `LinearSVC` on `TfidfVectorizer` | `SGDClassifier` |
| Few rows, smooth boundary | `SVC` with RBF kernel, scaled | `KNeighborsClassifier` |
| Very large data | `SGDClassifier`, `SGDRegressor` with `partial_fit` | `HistGradientBoosting*` |

## Scaling needs

| Needs scaling | Does not need scaling |
|---|---|
| SVM, KNN, linear models with penalties, MLP, PCA | Decision trees, random forests, gradient boosting |

## Categorical features

- `OneHotEncoder(handle_unknown="ignore")` for low cardinality features and linear models.
- `OrdinalEncoder` for tree models. `HistGradientBoosting*` also accepts `categorical_features="from_dtype"`.
- `TargetEncoder` for high cardinality features. It uses internal cross fitting, so keep it inside the pipeline.

## Unsupervised models

| Goal | Estimator | Check |
|---|---|---|
| Clusters with known count | `KMeans`, `MiniBatchKMeans` | Silhouette, stability across seeds |
| Clusters of any shape, with noise | `HDBSCAN`, `DBSCAN` | Fraction of noise points |
| Soft clusters | `GaussianMixture` | BIC across component counts |
| Linear reduction | `PCA` | Explained variance ratio |
| Visualization | `TSNE` (or UMAP, see the umap-learn skill) | Do not read distances between clusters |
| Outliers | `IsolationForest`, `LocalOutlierFactor` | Inspect the top cases by hand |

## Hyperparameters that matter most

| Estimator | Parameters |
|---|---|
| `LogisticRegression` | `C`, `penalty`, `class_weight` |
| `HistGradientBoosting*` | `learning_rate`, `max_leaf_nodes`, `min_samples_leaf`, `l2_regularization`, `max_iter` with `early_stopping` |
| `RandomForest*` | `n_estimators`, `max_features`, `min_samples_leaf` |
| `SVC` | `C`, `gamma` |
| `KNeighbors*` | `n_neighbors`, `weights` |

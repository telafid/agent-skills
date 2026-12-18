# aeon estimator catalog

Import paths for aeon 1.x. Check the API reference of the installed version, because experimental modules change.

## Forecasting (experimental)

| Estimator | Import | Notes |
|---|---|---|
| `NaiveForecaster` | `aeon.forecasting` | `strategy` is `"last"`, `"mean"`, `"seasonal_last"` or `"drift"` |
| `RegressionForecaster` | `aeon.forecasting` | Needs `window`. Supports `direct_forecast` |
| `ARIMA`, `AutoARIMA` | `aeon.forecasting.stats` | Parameters `p`, `d`, `q` |
| `ETS`, `AutoETS` | `aeon.forecasting.stats` | Use `iterative_forecast` for a path |
| `Theta`, `TAR`, `AutoTAR`, `TVP` | `aeon.forecasting.stats` | Univariate |
| `TCNForecaster`, `DeepARForecaster` | `aeon.forecasting.deep_learning` | Need TensorFlow |

## Classification

| Estimator | Import | Use |
|---|---|---|
| `MiniRocketClassifier`, `RocketClassifier`, `MultiRocketClassifier`, `Arsenal` | `aeon.classification.convolution_based` | Fast, strong default |
| `KNeighborsTimeSeriesClassifier` | `aeon.classification.distance_based` | Small data, DTW baseline |
| `ElasticEnsemble` | `aeon.classification.distance_based` | Accurate, slow |
| `HIVECOTEV2` | `aeon.classification.hybrid` | Accurate, very slow |
| `Catch22Classifier`, `TSFreshClassifier` | `aeon.classification.feature_based` | Interpretable features |
| `ShapeletTransformClassifier` | `aeon.classification.shapelet_based` | Interpretable subsequences |
| `TimeSeriesForestClassifier`, `DrCIFClassifier` | `aeon.classification.interval_based` | Interval features |
| `InceptionTimeClassifier`, `ResNetClassifier`, `FCNClassifier` | `aeon.classification.deep_learning` | Need TensorFlow and large data |

## Regression

| Estimator | Import |
|---|---|
| `MiniRocketRegressor`, `RocketRegressor` | `aeon.regression.convolution_based` |
| `KNeighborsTimeSeriesRegressor` | `aeon.regression.distance_based` |
| `DrCIFRegressor` | `aeon.regression.interval_based` |
| `InceptionTimeRegressor` | `aeon.regression.deep_learning` |

## Clustering

| Estimator | Import | Notes |
|---|---|---|
| `TimeSeriesKMeans` | `aeon.clustering` | `distance="dtw"`, `averaging_method="ba"` for DBA |
| `TimeSeriesKMedoids` | `aeon.clustering` | Any aeon distance |
| `KASBA` | `aeon.clustering` | Elastic k-means variant |

## Transformations

| Transform | Import |
|---|---|
| `Rocket`, `MiniRocket`, `MultiRocket` | `aeon.transformations.collection.convolution_based` |
| `Catch22`, `TSFresh` | `aeon.transformations.collection.feature_based` |
| `Normalizer`, `MinMaxScaler`, `SimpleImputer` | `aeon.transformations.collection` |

## Distances

`aeon.distances` gives `dtw_distance`, `ddtw_distance`, `wdtw_distance`, `erp_distance`, `edr_distance`, `lcss_distance`, `twe_distance`, `msm_distance`, `euclidean_distance` and pairwise forms such as `dtw_pairwise_distance`. Set `window` for DTW to limit warping.

## Series tasks (experimental)

| Task | Estimator | Import |
|---|---|---|
| Anomaly detection | `STOMP`, `MERLIN`, `LeftSTAMPi`, `KMeansAD` | `aeon.anomaly_detection.series.distance_based` |
| Anomaly detection | `IsolationForest` | `aeon.anomaly_detection.series.outlier_detection` |
| Segmentation | `ClaSPSegmenter`, `BinSegmenter` | `aeon.segmentation` |
| Similarity search | `MASS` | `aeon.similarity_search.subsequence` |

## Data loading

- `aeon.datasets.load_classification(name, split="train")` and `load_regression(name, split="train")` download UCR, UEA and Monash archives. They need network access the first time.
- `load_from_ts_file(path)` reads a local `.ts` file.

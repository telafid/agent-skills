# Model patterns

Short PyMC patterns for common structures. Adapt the priors to the units of the data.

## Linear regression with standardized predictors

```python
with pm.Model(coords={"feature": cols}) as m:
    X_ = pm.Data("X", X_std)
    alpha = pm.Normal("alpha", y_mean, 2 * y_sd)
    beta = pm.Normal("beta", 0, y_sd, dims="feature")
    sigma = pm.HalfNormal("sigma", y_sd)
    pm.Normal("y", alpha + X_ @ beta, sigma, observed=y, shape=X_.shape[0])
```

The `shape=X_.shape[0]` argument lets `pm.set_data` change the number of rows for predictions.

## Hierarchical model, centered and non-centered

Centered form. Use it when each group has many rows:

```python
theta = pm.Normal("theta", mu, tau, dims="group")
```

Non-centered form. Use it when groups have few rows or the sampler reports divergences:

```python
z = pm.Normal("z", 0, 1, dims="group")
theta = pm.Deterministic("theta", mu + tau * z, dims="group")
```

## Robust regression

```python
nu = pm.Gamma("nu", 2, 0.1)
pm.StudentT("y", nu=nu, mu=mu, sigma=sigma, observed=y)
```

## Counts with overdispersion

```python
alpha = pm.Exponential("alpha", 1.0)
pm.NegativeBinomial("y", mu=pm.math.exp(eta), alpha=alpha, observed=counts)
```

Add `log(exposure)` to `eta` when units have different exposure.

## Logistic regression

```python
p = pm.math.invlogit(alpha + X_ @ beta)
pm.Bernoulli("y", p=p, observed=y)
```

Use priors such as `Normal(0, 1)` or `Normal(0, 1.5)` on standardized predictors. Wide priors on the logit scale put most mass on 0 or 1.

## Prediction for a new group

Draw a new group effect from the population distribution in each posterior draw:

```python
post = idata.posterior
rng = np.random.default_rng(4)
theta_new = post["mu"] + post["tau"] * rng.standard_normal(post["mu"].shape)
```

This keeps the uncertainty between groups. A prediction from `mu` alone is too narrow.

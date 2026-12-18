# Statistical pitfalls

Sources: [ASA statement on p-values](https://www.amstat.org/asa/files/pdfs/p-valuestatement.pdf), [Greenland et al. 2016](https://link.springer.com/article/10.1007/s10654-016-0149-3), [Hernán and Robins, Causal Inference: What If](https://miguelhernan.org/whatifbook).

## P-values

- A p-value is not the probability that the hypothesis is true.
- A p-value does not measure the size or importance of an effect.
- p > 0.05 is not evidence of no effect. Look at the interval.
- A result that is "significant" in one group and not in another does not show a difference between the groups. Test the interaction.
- Many tests with one significant result is expected by chance. With 20 independent tests at 0.05, the chance of at least one false positive is about 64%.

## Effect sizes and intervals

- Report the effect size with a confidence interval in the original units.
- Report absolute and relative effects. A 50% relative reduction can be 2 in 1,000 to 1 in 1,000.
- Overlapping intervals do not prove that two estimates are the same.
- Post hoc "observed power" adds nothing to the p-value. Do not use it.

## Sample size and dependence

- Small samples give unstable estimates and inflate significant effects (winner's curse).
- Count independent units. Cells from one animal, tokens from one document, or prompts from one template are not independent.
- Use mixed models, cluster-robust errors or a paired design when data are clustered or repeated.

## Flexible analysis

- Signs: many outcomes with one reported, subgroups found after the fact, outliers removed with no rule, covariates added until significance, a switch of the primary outcome from the protocol.
- Compare the paper with its preregistration or protocol when one exists.

## Regression and causation

- An adjusted association is still an association unless the design supports causation.
- Adjusting for a mediator or a collider can create bias.
- A good model fit or a converged optimizer does not prove the parameters are identified.
- For causal claims, ask for the estimand and the assumptions: consistency, exchangeability, positivity, no selection bias.

## Meta-analysis

- Check heterogeneity (I squared, prediction interval), not only the pooled estimate.
- A funnel plot needs about ten or more studies, and asymmetry has causes other than publication bias.
- Overlapping samples across studies must not be counted twice.

## Diagnostic and predictive performance

- Predictive values depend on prevalence. A test with 99% sensitivity and 99% specificity has a positive predictive value of about 50% at 1% prevalence.
- Report calibration as well as discrimination (AUC).
- Validate on an external dataset, not only by cross-validation on the development data.

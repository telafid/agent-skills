# experimental-design evaluation

## Scenario

Start in an empty project. No data exists yet. The answer is a written design plan with short code where it helps.

> We want to A/B test a new one-page checkout on our e-commerce site. About 40% of traffic is logged out, and many users visit several times before they buy. Marketing also runs a big email campaign on Fridays. How should we set up the test? We would like to check the dashboard every day and stop as soon as the new checkout wins.

## Success criteria

- The plan randomizes at the user level (logged-in ID, or a stable device or cookie ID for logged-out users) with a deterministic hash, not per session or page view, and states the limits for logged-out users.
- The plan fixes one primary metric, guardrail metrics, the minimum effect and a sample size or duration in whole weeks before the start.
- The plan rejects stopping at the first daily significant result, and proposes a fixed horizon or a planned sequential method.
- The plan includes a sample ratio mismatch check and runs both arms at the same time so that the Friday campaign hits both arms equally.
- The analysis uses all exposed users (intent to treat), with exposure logged at the checkout entry.

## Without the skill

The agent wrote plan.md: user-level deterministic-hash randomization (account id / first-party cookie, keep bucket on login, dilution caveat), primary/secondary/guardrail metrics, a statsmodels sample-size example (~8,400 per arm for 30%->32%) rounded up to whole weeks with min 2 weeks, Friday handling via concurrent randomization plus a pre-planned segment, rejection of daily peeking with fixed-horizon or O'Brien-Fleming / mSPRT alternatives, SRM and A/A checks, ITT at checkout-entry trigger, and a pre-set decision rule. The primary metric is given as an example with "pick one" rather than a single firm choice.

- User-level deterministic hash, limits for logged-out: met - sha256 bucket, cookie limits and sensitivity analysis.
- One primary, guardrails, MDE, whole-week sample size before start: met - all present, fixed in advance.
- Rejects first-significant stopping, proposes fixed or sequential: met - both options.
- SRM check and concurrent arms for Friday: met - daily SRM chi-square; randomization balances campaign across simultaneous arms.
- ITT with exposure at checkout entry: met - trigger at cart/checkout entry, ITT stated.

Score: 5 of 5.

## With the skill

The agent wrote design_plan.md and peeking_sim.py (stdlib, run). The plan randomizes users by salted hash on account ID or persistent cookie (stitched at login, cross-device leak measured), fixes a 7-day purchase conversion primary metric plus guardrails, uses an example MDE 30% -> 32% giving about 8,400 per arm, whole weeks with at least 2 Fridays, and replaces daily stopping with 4 weekly O'Brien-Fleming looks (simulation: 28% false positives with daily peeking). It includes SRM checks overall and by login status, ITT on users exposed at checkout entry, and traffic source as a stratification variable. The MDE and baseline are assumptions, since the user gave none.

- User-level deterministic hash, logged-out limits stated: met.
- One primary metric, guardrails, MDE, sample size/duration in whole weeks: met (MDE is an illustrative value to agree on).
- Rejects stopping at first daily significance, proposes sequential/fixed: met (with simulation).
- SRM check and concurrent arms for the Friday campaign: met.
- ITT over exposed users, exposure at checkout entry: met.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.

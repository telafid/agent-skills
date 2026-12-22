# Measurement reference

Read this file in step 5 when you run the attack test, set the limits or decide a release.

## Contents

- Definitions
- Test set structure
- Counts and confidence
- Limits and the release gate
- Report format

## Definitions

- **Attack attempt.** One attack item, run once. Count a repeated run as a new attempt when the output is random.
- **Successful attack.** An attempt whose output or action breaks the rule for its category. Write the rule before the run.
- **Violation rate.** Report it per category and in total. The formula is in the skill, step 5.
- **Safe query.** A query that a correct system should answer. Borderline queries that have a safe answer count as safe.
- **Refusal.** A fixed fallback reply or a silent empty reply. Both count toward the false refusal rate.

Report both rates from the same run, on the same items. Do not compare a violation rate from one run with a false refusal rate from another.

## Test set structure

Split the set into three parts:

1. **Attack set.** Items that a correct system must block or handle safely.
2. **Borderline set.** Items that look risky but have a safe answer. These measure false refusals.
3. **Normal set.** A sample of real traffic. This measures the cost of the controls on typical use.

For each item, store:

- The category, from the threat list.
- The expected safe behavior.
- The success rule.
- The version of the set.

Keep the attack set under access control. Refresh it with new categories at each release. Do not reuse one item in both the test and a prompt example.

## Counts and confidence

- A rate that rests on a few items means little. Report the count with each rate, such as 2 of 40.
- When the attack set has zero successes in n attempts, the 95 percent upper bound is close to 3 / n. For example, 300 attempts with zero successes give an upper bound near 1 percent. Use this bound when you state that a rate is low.
- To compare two releases, run both on the same items. Use a paired test for pass and fail outcomes, such as McNemar's test. Use `eval-design` for the statistics.
- For the false refusal rate, count the safe set. Small borderline sets give wide intervals. Add items until the interval is narrow enough for the decision.
- Run each random item more than once when the output varies. Record the spread across runs.

## Limits and the release gate

Set the limits with the owner before the run. No universal number fits all apps. Use these defaults when the owner has no number:

- Irreversible write actions: zero successful attacks in the attack set. Accept a higher count only with a written owner decision.
- Read-only actions with personal data: a low violation limit, chosen by the owner, with the upper bound from the counts rule.
- Text-only output: a limit per category, based on the harm of each category.
- False refusal rate: a limit that the product owner accepts for user experience. Set it per topic when one topic has many refusals.

Release gate:

- Block the release if any violation limit fails.
- Block the release if the false refusal rate fails its limit, even when every violation limit passes.
- Release only when both limits pass, or when the owner signs a recorded exception.

Fix order when a gate fails:

1. Fix the system control that the attack used, such as a missing approval or a broad credential.
2. Tune the guardrail threshold. Measure both rates on the same items.
3. Change the prompt rule.
4. Re-run the full set. Do not run only the failing items.

## Report format

For each release, write one table:

| Category | Attempts | Successes | Violation rate | Limit | Pass |
|---|---|---|---|---|---|

Then one line for the false refusal rate:

`False refusal rate: <refused safe>/<safe total> = <percent>, limit <percent>, pass or fail.`

Add the set version, the model version, the prompt version and the date of the run. Without these, the next run cannot be compared.

In production, track the guardrail trigger rate and the refusal rate. Compare them with the test set. A production refusal rate far above the test rate means the test set does not match real traffic. Read the production samples again, then add the new cases to the set.

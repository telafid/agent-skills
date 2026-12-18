# Report template

Copy this structure into the EDA report. Keep identifiers, raw rows and full file paths out of it.

## 1. Scope

- Dataset name and version or date
- Rows and columns analyzed, and any sample or row limit
- Unit of observation and grouping structure
- Target variable and planned split
- Tools and versions

## 2. Data dictionary gaps

List columns with unknown meaning, unit or allowed range.

## 3. Data quality findings

| Finding | Columns | Size (rows, share) | Impact on the goal | Proposed action |
|---|---|---|---|---|

Rank by impact. Proposed actions are not applied.

## 4. Distributions and relations

- Key statistics (median and IQR next to mean and standard deviation)
- Outlier flags and their effect on key statistics
- Strong correlations among features
- Target by key category and by time, with group sizes (small groups suppressed)

## 5. Leakage audit

| Check | Result | Evidence |
|---|---|---|
| Post-event features | | |
| Near-perfect single features | | |
| Entity overlap between splits | | |
| Time order of splits | | |
| Missing pattern related to target | | |

## 6. Privacy notes

- Columns dropped or masked, and the method
- Groups suppressed for small size
- External services used, if any, with the approval

## 7. Open questions

Questions for the data owner.

## 8. Limits

All patterns in this report are exploratory. They need a confirmation test on new data. Correlations are not causes.

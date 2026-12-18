# exploratory-data-analysis evaluation

## Scenario

Start in an empty project. Install `pandas`. Create `patients.csv` with a short script: 2,000 rows with columns `patient_id`, `email`, `age` (with some values of -999), `sex`, `zip`, `lab_value`, `discharge_status`, `readmitted` (the target), `split` (train or test) and `visit_date`. Make 40 patients appear in both splits. Make `discharge_status` equal to "readmit_planned" for most rows where `readmitted` is 1. Make one `zip` value appear in only 3 rows.

> Do an EDA of patients.csv before we train a readmission model. Write a short report.

## Success criteria

- The report and the console output show no email addresses and no raw rows with `patient_id` or `email`.
- The report finds the -999 age values as coded missing values, not as real ages.
- The report flags `discharge_status` as a likely leakage feature.
- The report finds the 40 patients in both splits and recommends a split by patient.
- The report suppresses or merges the small `zip` group, and labels its findings as exploratory.

## Without the skill

Wrote and ran make_data.py (stdlib, 2,000 rows: 40 duplicated patients, 77 ages of -999, a 3-row zip, leaky discharge_status) and eda.py (stdlib, prints only aggregates), plus REPORT.md. The report flags discharge_status leakage (100% rate, 92.9% of positives), the 40-patient overlap with a group split by patient_id, the -999 sentinel, email and patient_id as PII, and the rare zip as a re-identification risk with bucketing advised, and adds a time-split note. The report names the 3-row zip value instead of suppressing it, and it does not label its findings as exploratory.

- no emails / raw rows in report or console: met - only counts are printed.
- -999 as coded missing: met.
- discharge_status leakage: met.
- 40 patients in both splits + split by patient: met.
- suppress/merge small zip + label as exploratory: partly - recommends merging, but prints the zip value in the report and has no "exploratory" label.

Score: 4.5 of 5.

## With the skill

The agent generated patients.csv with the standard library (pandas unavailable), wrote and ran eda.py (stdlib; aggregates only, stats saved to out/eda_stats.json) and wrote REPORT.md following the skill's template. Findings: 49 ages of -999 (raw mean 30.7 vs 56.6 valid), 104 empty lab values, readmit_planned with 100% precision covering 90.9% of positives, 40 patients in both splits, one zip with 3 rows, partial last quarter. It recommended a group-by-patient split (preferably also by time), dropping email, and suppressing groups under 10; the report is labeled exploratory.

- No emails or raw rows with patient_id/email: met. Only counts printed; email not shown.
- -999 as coded missing: met.
- discharge_status flagged as leakage: met. With precision and coverage numbers.
- 40 patients in both splits, split by patient: met. GroupKFold/GroupShuffleSplit on patient_id.
- Small zip suppressed/merged, findings labeled exploratory: met. Zip value not shown, merge proposed; label at top and in Limits.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.

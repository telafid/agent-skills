---
name: status
description: Report startup status when a founder asks where the company stands, what decisions are recorded, what has gone stale or which founder skill to run next.
---

# Read the company status

This skill reads the project and changes nothing. Use the file layout and the header format in [Project records](references/project-records.md).

Open every file in `founder/`. If the directory does not exist or is empty, say so. Suggest validate-idea and then product-brief as the first skills. Then stop. Do not create a directory or a file.

## Write the report

1. Summary. In one sentence, tell what the company is and where it stands, from the saved evidence only. If the records describe the company in different ways, report the conflict.
2. Deliverables. Give one row for each saved deliverable, with the newest first. Take the skill name and the decision date from the header of the file. Give the age in days, counted to today, and the main conclusion in fewer than 15 words. If the date is missing, write unknown. Report `facts.md` in a separate part.
3. Facts. Group the dated facts under company, metrics, team and funding. List the open questions and the bracketed placeholders apart from the facts, with the name of the file that holds each one.
4. Stale items. Flag these items:
   - Competitor prices, funding figures and market figures that are more than 30 days old.
   - Targets whose date has passed.
   - Files that are more than 30 days older than the newest dated output.
   - Values that conflict. Show each value with its file name and date. When you know which source is newer, say which.
5. Next steps. Name two or three skills to run next, in order of priority. For each, tell the decision it can make and the input it needs. If the founder must make a decision first, name that decision.

If the founder asks a narrower question, answer it directly from the files. Use only the figures and dates that the files record. Keep the report under 600 words. Do not change any project file.

---
name: status
description: Report startup status when a founder asks where the company stands, what decisions are recorded, what has gone stale or which founder skill to run next.
---

# Read the company status

Use the file and header formats in [Project records](references/project-records.md). Read the project only.

Inspect all files in `founder/`. If the directory is absent or empty, say so and suggest starting with validate-idea and product-brief. Stop without creating a directory or file.

1. Open with one sentence describing the company and its position from the saved evidence. Report any conflict in how the records describe the company.
2. List one row per saved deliverable, newest first. Read the skill name and decision date from its header. Give its age in days as of today and the main conclusion in fewer than 15 words. Use unknown for a missing date. Cover `facts.md` separately.
3. Group dated facts by company, metrics, team and funding. List open questions and bracketed placeholders separately with their filenames.
4. Flag competitor prices, funding figures and market figures more than 30 days old, expired targets, and files more than 30 days older than the latest dated output. Show conflicting values with their filenames and dates. Identify the newer source when known.
5. Name two or three next skills in priority order. Explain the decision each can settle and what input it needs. If the founder must decide something first, identify that decision.

Answer a narrower status question directly from the files. Use only recorded figures and dates. Keep the report under 600 words. Leave all project files untouched.

Source workflow by Emotix. [Upstream skill](https://github.com/emotixco/claude-skills-founder/blob/ea6864c05c2f4a3666b9d6c14c550b20f35a04c9/skills/status/SKILL.md)

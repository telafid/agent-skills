# Tasks: research, enrich, FindAll and monitor

Official docs: [processors](https://docs.parallel.ai/task-api/guides/choose-a-processor), [research basis](https://docs.parallel.ai/task-api/guides/access-research-basis), [task groups](https://docs.parallel.ai/task-api/group-api), [FindAll candidates](https://docs.parallel.ai/findall-api/core-concepts/findall-candidates), [Monitor](https://docs.parallel.ai/monitor-api/monitor-migration-guide). Checked against CLI 0.9.3. These jobs run remotely and can take minutes. All of them cost money. Confirm the processor tier with the user when cost matters.

## Polling policy

- Use `--no-wait` for long jobs, then `poll` with bounds such as `--timeout 45 --poll-interval 5`.
- Report progress between polls.
- Stop local waiting after the agreed time budget. With no budget, stop after about 27 minutes and give the user the ID and status. The remote job continues.
- Never write an unbounded polling loop. Never submit the job again. Resume the same ID.

## Research

Processor tiers: `lite`, `base`, `core`, `pro`, `ultra`, some with `-fast` variants. Higher tiers are deeper, slower and more expensive. Name the processor explicitly so the run can be repeated. List the processors that the CLI knows with `parallel-cli research processors --json`.

```bash
parallel-cli research run \
  "Survey peer-reviewed evidence on test-time compute scaling for LLM reasoning, 2024 to 2026. Prefer primary papers and official benchmark reports." \
  --processor pro --text -o research-report
```

- With `--text`, the report goes to `research-report.md` and metadata to `research-report.json`. With `--json`, stdout has only metadata. Read the file named in `output.content_file`.
- `--dry-run` previews the request with no API call. Existing outputs need `--force` to overwrite.
- Async: add `--no-wait --json`, keep `run_id` (`trun_...`) and `interaction_id`, then:

```bash
parallel-cli research status "trun_xxx" --json
parallel-cli research poll "trun_xxx" --timeout 45 --poll-interval 5 -o research-report
```

- For a direct follow-up on the same topic, pass `--previous-interaction-id <id>`. Do not reuse an interaction ID across topics or users.
- `failed` and `cancelled` are final states. They are not results.

## Enrich

```bash
parallel-cli enrich suggest "Find the license and latest release date of each library" --json

parallel-cli enrich run \
  --source-type csv --source libraries.csv --target enriched.csv \
  --source-columns '[{"name":"library","description":"Python package name"}]' \
  --enriched-columns '[{"name":"license","description":"SPDX license id","type":"str"},{"name":"latest_release","description":"Date of the latest PyPI release","type":"str"}]' \
  --processor core --dry-run
```

- Build the column JSON with a serializer. Include a stable row key in the source columns.
- Inline `--data` supports CSV output only. For JSON output, use `--source-type json` with a JSON file.
- Remove `--dry-run` to run. For async, add `--no-wait --json`, then `parallel-cli enrich status "tgrp_xxx" --json` and `parallel-cli enrich poll "tgrp_xxx" --timeout 45 --poll-interval 5`.
- The CLI poll output drops the research basis. If the user needs sources per field, say so.

## FindAll

```bash
parallel-cli findall run "Open-source LLM inference servers that support speculative decoding" --dry-run --json
parallel-cli findall run "Open-source LLM inference servers that support speculative decoding" \
  --generator core --match-limit 25 --json
```

- `--dry-run` still calls the ingest API to suggest the entity type and match conditions. Review them before a large run.
- Generators: `base`, `core` (default), `pro`. Match limit 5 to 1000.
- Exclude known entities with `--exclude` and a JSON array built by a serializer.
- Async: `--no-wait`, then `parallel-cli findall status|poll|result "findall_xxx" --json`. Cancel with `parallel-cli findall cancel "findall_xxx"`.

## Monitor

Create a monitor only when the user asks for recurring tracking. It runs and bills until cancelled.

```bash
parallel-cli monitor create "New releases of vLLM on GitHub" --frequency 1d --json
parallel-cli monitor list --json
parallel-cli monitor events "mon_xxx" --json
parallel-cli monitor cancel "mon_xxx"
```

- Frequency: a number plus `h`, `d` or `w`, from 1 hour to 30 days. Aliases `hourly`, `daily`, `weekly` work.
- Default processor is `lite`. `base` is more thorough and costs more.
- `--webhook <https-url>` sends events to an endpoint that the user owns and approved. Never put credentials in the webhook URL.
- A snapshot monitor (`--type snapshot --task-run-id "trun_xxx"`) repeats a completed research run.
- Tell the user the monitor ID and how to cancel it.

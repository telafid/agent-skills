# Upstream CLI

The bundled `tree.py` is a bookkeeping helper that the host agent drives. The upstream project [RUC-NLPIR/Arbor](https://github.com/RUC-NLPIR/Arbor) ships its own runtime with a coordinator, executors, checkpoints and a dashboard. The two state formats are not compatible. Do not mix them in one run.

## When to use which

| Situation | Use |
|---|---|
| The host agent (Claude Code, Codex, Pi) runs the loop with its own subagents | `scripts/tree.py` |
| The user wants a separate autonomous runtime that calls a model provider itself | `arbor-agent` CLI |
| No provider key is available | `scripts/tree.py` |

## Install

The PyPI package is `arbor-agent`. The PyPI package `arbor` is an unrelated neuroscience simulator with the same import name. Keep them in separate environments. Python 3.10 or later and Git are necessary.

```bash
uv tool install arbor-agent==0.1.4
arbor version
arbor doctor
```

`arbor doctor` checks the local install and the presence of configuration. It does not test a key or a model.

## Configure and run

`arbor setup` writes `~/.arbor/config.yaml`. Give credentials through environment variables such as `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`. Never commit them.

```yaml
max_cycles: 3
executor_max_turns: 10
ui:
  interaction_mode: review
```

```bash
arbor --cwd ./benchmark --config ./research_config.yaml --max-cycles 3
```

This command starts a real run that can cost money. It is not a dry run. Before you start it, set the evaluator, protected files, metric direction, resource limits and git destination. Promotion of the run trunk into the main branch is a separate git step.

The config field `merge_threshold` is a guideline for the model. It does not enforce a held-out gain. Check the gate evidence before you report a merge.

## Useful commands

| Command | Effect |
|---|---|
| `arbor report <session> --cwd <project>` | Build `REPORT.md` again from a session |
| `arbor replay --demo --html --out demo.html` | Export a recorded demo run with no model call |
| `arbor web <session>` | Serve a read-only monitor |

Native outputs go to `<project>/.arbor/sessions/<run_name>/`. A report can render from an empty session. A report file is not proof that an experiment succeeded.

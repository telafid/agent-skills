# Security

Checked against Pi 0.99.2. Official docs: [security](https://pi.dev/docs/latest/security).

## What Pi does not protect

Pi has no built-in sandbox. The `read`, `write`, `edit` and `bash` tools, all extensions and all package installs run with the permissions of the user who starts Pi. Prompt injection from repository files, comments, docs or build output is an expected risk.

## Project trust

Project trust controls only which project inputs Pi loads. Pi asks for trust when it finds `.pi/settings.json`, `.pi/mcp.json`, `.pi/extensions`, `.pi/skills`, `.pi/prompts`, `.pi/themes`, `.pi/SYSTEM.md` or a project `.agents/skills`. `AGENTS.md` and `CLAUDE.md` load with or without trust.

Non-interactive modes (`-p`, `--mode json`, `--mode rpc`) never ask. With the default `"ask"` and no saved decision, they skip trust-gated resources. `--approve` (`-a`) and `--no-approve` (`-na`) override this for one run. Decisions are saved in `~/.pi/agent/trust.json`.

## Run untrusted or unattended work in isolation

1. Run the whole `pi` process in a container, VM or remote sandbox.
2. Mount only the workspace. Use a read-only mount, or copy files in and out, when the host files must stay unchanged.
3. Do not mount the host `~/.pi/agent` unless the container must use host sessions and credentials.
4. Pass only the API keys that the task needs. Prefer short-lived keys.
5. Block network access when the task does not need it.
6. Review the diff before you copy results back.

Example:

```bash
docker run --rm -it \
  -v "$PWD":/work -w /work \
  -e ANTHROPIC_API_KEY \
  node:22 bash -lc 'npm install -g --ignore-scripts @earendil-works/pi-coding-agent && pi'
```

`-e ANTHROPIC_API_KEY` with no value passes the variable from the host environment. The key does not appear in the command line.

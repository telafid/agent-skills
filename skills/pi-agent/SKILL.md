---
name: pi-agent
description: Install, configure and build on Pi, the minimal terminal coding agent harness (@earendil-works/pi-coding-agent). Use when the user asks to set up Pi, add a provider, API key or local model (Ollama, vLLM, llama.cpp) in models.json, write a Pi skill, extension, package or prompt template, embed Pi with the SDK, drive it over RPC or JSON mode, parse Pi sessions, or run Pi safely in a container.
---

# Set up and build on Pi

Pi is a small terminal coding agent. It gives the model four default tools (`read`, `write`, `edit`, `bash`) and you extend it with TypeScript extensions, skills, prompt templates, themes and packages. The CLI and SDK ship in the npm package `@earendil-works/pi-coding-agent`. This skill was checked against Pi 0.99.2.

## 1. Check the installation first

```bash
node --version      # Pi needs Node.js 22.19 or later
pi --version        # compare with the version in the references
pi --help
```

If Pi is missing, install it without lifecycle scripts:

```bash
npm install -g --ignore-scripts @earendil-works/pi-coding-agent
```

If the installed version is not 0.99.x, read `pi --help` and the TypeScript declarations of the installed package before you copy an example. The API changes between releases.

## 2. Find the task in this table

| The user wants to | Read |
|---|---|
| Run Pi, use flags, add a provider key, add a local or custom model | [CLI, providers and models](references/cli-and-models.md) |
| Embed Pi in a Node app, call it from another language, read JSON events | [SDK, RPC and JSON mode](references/sdk-and-rpc.md) |
| Write an extension, a skill, a prompt template or a package | [Extensions, skills and packages](references/extensions-and-packages.md) |
| Run Pi on untrusted code or unattended | [Security](references/security.md) |

## 3. Choose the integration

- **SDK** for a Node or TypeScript app that needs types, direct state or in-process tools. Use `createAgentSession()` for one session. Use `createAgentSessionRuntime()` when the app must create, resume or fork sessions.
- **RPC mode** (`pi --mode rpc`) for a client in another language or when you need process isolation. The protocol is JSON lines on stdin and stdout.
- **JSON mode** (`pi --mode json "prompt"`) for a one-shot pipeline that only reads events.
- **Extension** for behavior inside Pi: custom tools, commands, event hooks, providers, path protection.
- **Package** to share extensions, skills, prompts and themes across machines.

## 4. Handle credentials through the environment

- Give API keys as environment variables, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `HF_TOKEN`. Pi also stores keys from `/login` in `~/.pi/agent/auth.json` with mode 0600.
- `auth.json` has priority over environment variables. If a key in the environment has no effect, look for an old entry there.
- In `models.json`, write `"apiKey": "$MY_KEY"` or a command such as `"!pass show my-key"`. Never write a literal key in a project file.
- Never print a key in output or logs.

## 5. Common pitfalls

- **RPC framing.** Split records on `\n` only. Node `readline` also splits on U+2028 and U+2029, which are legal inside JSON strings. Do not use it.
- **RPC completion.** A `success: true` response to `prompt` means "accepted". It does not mean "done". Subscribe to events before you send the prompt. Wait for `agent_settled`, not `agent_end`, because retries and queued work can follow `agent_end`. If the response says `disposition: "handled"`, no run started.
- **Correlation.** Send a unique `id` with each RPC command and match responses by `id`, not by order.
- **Local models.** A keyless local server still needs a placeholder `apiKey`, or its models do not show in `/model`. Set `compat.supportsDeveloperRole: false` for servers that reject the `developer` role.
- **llama.cpp router.** Start `llama-server` without `-m`, `--model` or `-hf`. With a model argument it runs in single-model mode.
- **Extension factories.** Do not start processes, sockets or timers in the default export. Start them in `session_start` and stop them in `session_shutdown`.
- **Skills not loading.** A skill with no `description` does not load. Project skills in `.pi/skills/` or `.agents/skills/` load only after the user trusts the project.

## 6. Keep it safe

Pi has no sandbox. Tools, extensions and packages run with the permissions of the user. Project trust only controls which project files Pi loads. It does not make the code safe. For an untrusted repository or an unattended run, put Pi in a container or VM, mount only the workspace, and pass only the keys that the task needs. Review third-party packages before `pi install`.

## 7. Verify the result

- For a configuration change, run `pi --list-models` or open `/model` and check that the model appears.
- For an extension, start `pi -e ./my-extension.ts` and call the tool or command once.
- For an RPC or SDK client, run one prompt end to end and check that your code receives `agent_settled`.
- Give the user the exact Pi version you tested against.

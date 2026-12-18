# CLI, providers and models

Checked against Pi 0.99.2. Official docs: [pi.dev/docs/latest](https://pi.dev/docs/latest).

## Everyday commands

```bash
pi                                   # interactive session in the current directory
pi -p "Summarize this codebase"      # print mode, one answer, then exit
cat README.md | pi -p "Summarize"    # piped input
pi @src/app.ts "Review this file"    # attach a file
pi -c                                # continue the last session
pi -r                                # pick a session to resume
pi --provider anthropic --model claude-sonnet-4-5
pi --model sonnet:high "Hard task"   # model pattern with a thinking level
pi --tools read,grep,find,ls -p "Review this repository"   # read-only tool set
pi --mode json "List files"          # JSON event stream
pi --mode rpc --no-session           # headless RPC, no session file
pi --list-models
```

Inside a session: `/model` (or Ctrl+L) changes the model. Shift+Tab cycles the thinking level. `!cmd` runs a shell command and sends the output to the model. `!!cmd` runs it without adding the output to the context. `/reload` loads changed context files and extensions again.

Pi reads `~/.pi/agent/AGENTS.md` and `AGENTS.md` or `CLAUDE.md` from the current and parent directories at startup.

## Provider keys

Set the key in the environment before you start Pi, or store it with `/login`.

| Provider | Variable |
|---|---|
| Anthropic | `ANTHROPIC_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Google Gemini | `GEMINI_API_KEY` |
| OpenRouter | `OPENROUTER_API_KEY` |
| Hugging Face | `HF_TOKEN` |
| Groq | `GROQ_API_KEY` |
| Mistral | `MISTRAL_API_KEY` |
| DeepSeek | `DEEPSEEK_API_KEY` |
| Together AI | `TOGETHER_API_KEY` |
| Fireworks | `FIREWORKS_API_KEY` |
| Amazon Bedrock | `AWS_BEARER_TOKEN_BEDROCK` |
| GitHub Copilot | `COPILOT_GITHUB_TOKEN` |

The full list is in the upstream `packages/coding-agent/docs/providers.md`. Subscription logins (ChatGPT, Claude, GitHub Copilot and others) use `/login` and store refresh tokens in `~/.pi/agent/auth.json`. `/logout` removes them. Entries in `auth.json` have priority over the environment.

## Custom and local models

Add providers in `~/.pi/agent/models.json`. Pi reads the file again each time you open `/model`.

```json
{
  "providers": {
    "ollama": {
      "baseUrl": "http://localhost:11434/v1",
      "api": "openai-completions",
      "apiKey": "ollama",
      "compat": { "supportsDeveloperRole": false, "supportsReasoningEffort": false },
      "models": [{ "id": "qwen2.5-coder:7b", "contextWindow": 32768 }]
    },
    "my-proxy": {
      "baseUrl": "https://llm.internal.example/v1",
      "api": "openai-completions",
      "apiKey": "$MY_PROXY_KEY",
      "models": [{ "id": "team-model" }]
    }
  }
}
```

Rules:

- Supported `api` values: `openai-completions` (most compatible), `openai-responses`, `anthropic-messages`, `google-generative-ai`.
- Only `id` is required per model. Defaults: `contextWindow` 128000, `maxTokens` 16384, `input` `["text"]`, cost zero.
- `apiKey` accepts `$VAR` or `${VAR}` interpolation and `!command` for a secret manager. Pi runs the command at each request with no cache. Wrap a slow command yourself.
- A model with no auth loads but does not show in `/model`. Keep a placeholder key for a keyless local server.
- `samplingParams` is merged into every request body for OpenAI-compatible APIs and wins over Pi's own values. Use it for `top_k` or `min_p`.
- For vLLM, SGLang and LM Studio, use the same shape as Ollama with the server's `/v1` URL.

## llama.cpp router

Start the router without a model argument:

```bash
llama-server --models-dir ~/models --no-models-autoload --jinja \
  --host 127.0.0.1 --port 8080 -c 32768
```

Then run `/login llama.cpp` in Pi, or set `LLAMA_BASE_URL=http://127.0.0.1:8080` (and `LLAMA_API_KEY` if the server uses `--api-key`). Use `/llama` to load, unload or download GGUF models. With `--no-models-autoload`, load a model with `/llama` before it appears in `/model`. Check the server with `curl http://127.0.0.1:8080/health`.

## Useful environment variables

| Variable | Effect |
|---|---|
| `PI_CODING_AGENT_DIR` | Config directory, default `~/.pi/agent` |
| `PI_CODING_AGENT_SESSION_DIR` | Session storage directory |
| `PI_OFFLINE` | No network at startup (update checks, package updates, telemetry) |
| `PI_SKIP_VERSION_CHECK` | No latest-version request |
| `PI_TELEMETRY` | `0` turns off install telemetry and attribution headers |

Inside Pi, bash commands see `PI_PROVIDER` and `PI_MODEL`. Read them to know which model runs. Do not guess from the system prompt.

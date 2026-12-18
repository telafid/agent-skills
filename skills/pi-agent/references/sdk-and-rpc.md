# SDK, RPC and JSON mode

Checked against Pi 0.99.2. Official docs: [SDK](https://pi.dev/docs/latest/sdk), [RPC](https://pi.dev/docs/latest/rpc).

## SDK

```bash
npm install @earendil-works/pi-coding-agent
```

```ts
import { createAgentSession, ModelRuntime, SessionManager } from "@earendil-works/pi-coding-agent";

const modelRuntime = await ModelRuntime.create();
const { session } = await createAgentSession({
  sessionManager: SessionManager.inMemory(),
  modelRuntime,
});

session.subscribe((event) => {
  if (event.type === "message_update" && event.assistantMessageEvent.type === "text_delta") {
    process.stdout.write(event.assistantMessageEvent.delta);
  }
});

try {
  await session.prompt("List the files in the current directory.");
  await session.waitForIdle();
} finally {
  await session.extensionRunner.emit({ type: "session_shutdown", reason: "quit" });
  session.dispose();
}
```

- `ModelRuntime.create()` resolves auth and models the same way as the CLI.
- `AgentSession` methods: `prompt`, `steer`, `followUp`, `subscribe`, `setModel`, `setThinkingLevel`, `compact`, `abort`, `dispose`, `waitForIdle`.
- `SessionManager` owns the persisted history. Assigning `session.agent.state.messages` does not change it. To restore history, pass entries to `SessionManager.inMemory(cwd, options, entries)` before you create the session.
- New, resume, fork, clone and import live on `AgentSessionRuntime` (`createAgentSessionRuntime()`). After each switch `runtime.session` is a new object. Subscribe again.

## RPC mode

```bash
pi --mode rpc --no-session [--provider <p>] [--model <m>]
```

The client writes one JSON command per line to stdin. Pi writes responses (`"type": "response"`) and events to stdout, one JSON object per line.

```json
{"id":"req-1","type":"prompt","message":"Run the tests and summarize failures"}
```

Rules for a correct client:

1. Split stdout on `\n` only and strip a trailing `\r`. Do not use Node `readline`, because it also splits on U+2028 and U+2029.
2. Give each command a unique `id`. Match the response by `id`.
3. A successful `prompt` response has `data.disposition` equal to `started`, `queued` or `handled`. It is not completion. Later failures arrive as events.
4. Wait for `agent_settled` for a run that started. `agent_end` can come before an automatic retry or queued work. A `handled` prompt starts no run and sends no `agent_settled`.
5. While a run streams, a new `prompt` needs `streamingBehavior` set to `steer` or `followUp`.
6. Extension dialogs send `extension_ui_request`. Answer with `extension_ui_response` and the same `id`, or the agent waits.

Other commands: `abort`, `get_state`, `get_messages`, `set_model`, `set_thinking_level`, `compact`, `bash`, `get_session_stats`, `new_session`, `fork`, `get_entries`, `get_last_assistant_text`, `get_commands`.

## JSON mode

`pi --mode json "prompt"` prints every session event as one JSON line, starting with a session header. Use it for one-shot pipelines with no control channel.

`message_update` events carry only deltas and a cumulative `usage`. To build the live message, start from `message_start` and apply deltas by `contentIndex`. Treat `message_end.message` as the final value. For tool calls, buffer `toolcall_delta` and read the full call from `toolcall_end`.

## Sessions

Interactive sessions are JSONL files under `~/.pi/agent/sessions/` (or `PI_CODING_AGENT_SESSION_DIR`). Each line is an entry with an id and a parent id, so a file holds a tree with branches. Use `get_entries` over RPC to read the full tree, including entries before compaction. `get_messages` returns only the current context.

# Extensions, skills and packages

Checked against Pi 0.99.2. Official docs: [extensions](https://pi.dev/docs/latest/extensions), [skills](https://pi.dev/docs/latest/skills), [packages](https://pi.dev/docs/latest/packages).

## Extensions

An extension is a TypeScript module. Pi loads it with jiti, so no build step is necessary.

Locations:

- Global: `~/.pi/agent/extensions/*.ts` or `~/.pi/agent/extensions/<name>/index.ts`
- Project: `.pi/extensions/` (only after the user trusts the project)
- For a quick test: `pi -e ./my-extension.ts`

```ts
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName === "bash" && event.input.command?.includes("rm -rf")) {
      const ok = await ctx.ui.confirm("Dangerous command", "Allow rm -rf?");
      if (!ok) return { block: true, reason: "Blocked by user" };
    }
  });

  pi.registerTool({
    name: "count_lines",
    label: "Count lines",
    description: "Count the lines of a text",
    parameters: Type.Object({ text: Type.String() }),
    async execute(_toolCallId, params) {
      const n = params.text.split("\n").length;
      return { content: [{ type: "text", text: String(n) }], details: {} };
    },
  });

  pi.registerCommand("hello", {
    description: "Say hello",
    handler: async (args, ctx) => ctx.ui.notify(`Hello ${args || "world"}`, "info"),
  });
}
```

Rules:

- The default export can be async. Do not start processes, sockets, watchers or timers in it. Start them in a `session_start` handler and stop them in an idempotent `session_shutdown` handler.
- `tool_call` can change `event.input` (with no new validation) or return `{ block: true, reason }`.
- `tool_result` handlers return partial patches (`content`, `details`, `isError`).
- `before_provider_request` can read or replace the request payload.
- `ctx.mode` is `tui`, `rpc`, `json` or `print`. `ctx.hasUI` is true in TUI and RPC. Use `ctx.mode === "tui"` to guard terminal-only features.
- Use the exported `CONFIG_DIR_NAME` instead of the literal `.pi`.

## Skills

Pi follows the [Agent Skills specification](https://agentskills.io/specification).

- Global locations: `~/.pi/agent/skills/` and `~/.agents/skills/`.
- Project locations (after trust): `.pi/skills/` and `.agents/skills/` up to the git root.
- To reuse skills of other harnesses, add `{ "skills": ["~/.claude/skills"] }` to settings.
- Frontmatter needs `name` (lowercase letters, digits and hyphens, 64 characters or fewer) and `description` (1024 characters or fewer). A skill with no description does not load.
- Pi lists only names and descriptions in the system prompt. The model reads `SKILL.md` when a task matches. To force a skill, type `/skill:<name>`.

## Prompt templates

Put Markdown files in `~/.pi/agent/prompts/` or `.pi/prompts/`. Each file becomes a slash command.

## Packages

A package bundles extensions, skills, prompts and themes.

```json
{
  "name": "my-pi-tools",
  "keywords": ["pi-package"],
  "pi": {
    "extensions": ["./extensions"],
    "skills": ["./skills"],
    "prompts": ["./prompts"]
  },
  "peerDependencies": { "@earendil-works/pi-coding-agent": "*", "typebox": "*" }
}
```

- List Pi core packages (`@earendil-works/pi-ai`, `pi-agent-core`, `pi-coding-agent`, `pi-tui`, `typebox`) in `peerDependencies` with `"*"`. Do not bundle them. A second copy creates separate classes.
- Put other runtime dependencies in `dependencies`. Pi installs with `npm install --omit=dev`.

```bash
pi install npm:my-pi-tools@1.0.0        # user settings
pi install -l git:github.com/org/repo@v1 # project settings, shared with the team
pi -e npm:my-pi-tools                   # try once without install
pi list
pi update --all
pi config                               # turn package resources on or off
```

A versioned npm spec or a git ref is pinned. `pi update` does not move it. Install the new ref to move it.

Common ecosystem packages: `pi-subagents` (delegation and parallel runs), `pi-mcp-adapter` (MCP servers), `pi-web-access` (web search and fetch), `pi-interview` (forms). Pi 0.99 also has built-in MCP support. Read the source of a third-party package before you install it, because it runs with your permissions.

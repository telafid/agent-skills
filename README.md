# Agent Skills

A collection of 16 skills for software design, startup work and learning. Ask your coding agent to compare ways to refactor a checkout flow, prepare your next customer interview, or price a product for its first buyers.

![An open index-card box with cards for a code diagram and a pricing grid.](assets/field-notes.webp)

## Quick start

Run this in your project to install one skill and its references.

```bash
npx skills add telafid/agent-skills --skill design-patterns
```

Then give your agent a real piece of work.

> We’re adding a fifth payment provider. Look at the checkout switch and show me what it would cost to keep it, use a function table, or introduce Strategy.

To choose from the whole collection, run `npx skills add telafid/agent-skills`. The skills work with Claude Code, Codex, Cursor, GitHub Copilot and other agents supported by the [skills CLI](https://github.com/vercel-labs/skills). [Browse on skills.sh](https://skills.sh/telafid/agent-skills)

## Refactor code

**design-patterns** helps you work through a design question, refactor one hotspot, or map a whole module. For a module review, the agent builds a *Refactor Map*. Each entry points to the code, explains why the next change will be hard, and compares three options with their costs. You choose which changes to make. [Open the skill](skills/design-patterns/SKILL.md)

In the checkout example, a function table may be enough if each provider is a stateless function. If each provider needs its own configuration and lifecycle, a Strategy object may earn its place. The catalog covers 22 Gang of Four patterns and includes a starting point for common code smells. [Look up a code smell](skills/design-patterns/references/smells-to-patterns.md)

## Build a startup

The founder skills share decisions through Markdown files in your project’s `founder/` directory. Start with the question you have today. Every skill includes the references it needs for a standalone installation.

### Research the idea

| Skill | What you can take into the next conversation |
| --- | --- |
| [validate-idea](skills/validate-idea/SKILL.md) | A seven-part scorecard, three affordable experiments and a build, pivot or stop decision. |
| [user-interviews](skills/user-interviews/SKILL.md) | A 25-minute interview script that asks about past behavior, plus a way to compare responses. |
| [persona-gen](skills/persona-gen/SKILL.md) | Three customer profiles ranked by urgency, willingness to pay and ease of reaching them. |
| [competitor-matrix](skills/competitor-matrix/SKILL.md) | A sourced comparison of alternatives, with pricing, feature gaps and a niche to investigate. |
| [product-brief](skills/product-brief/SKILL.md) | A brief that names the buyer, the problem, the first release and how to measure progress. |

### Scope, price and launch

| Skill | What you can use |
| --- | --- |
| [mvp-scope](skills/mvp-scope/SKILL.md) | A feature shortlist, a path to first value and a solo build estimate. |
| [pricing-strategy](skills/pricing-strategy/SKILL.md) | Three plans with prices, limits, margins and reasons to upgrade. |
| [go-to-market](skills/go-to-market/SKILL.md) | A launch calendar and a 90-day plan with channels, budgets and targets. |
| [landing-page](skills/landing-page/SKILL.md) | Page copy from headline to call to action, with an FAQ and search metadata. |
| [email-sequence](skills/email-sequence/SKILL.md) | Five to seven onboarding or re-engagement emails with timing and subject lines to test. |

### Track progress and prepare to raise

| Skill | What you can use |
| --- | --- |
| [metrics-dashboard](skills/metrics-dashboard/SKILL.md) | Five measures for your current stage and a weekly review sheet. |
| [fundraise-prep](skills/fundraise-prep/SKILL.md) | A readiness assessment, round size, investor selection criteria and a 12-week timeline. |
| [pitch-deck](skills/pitch-deck/SKILL.md) | A 12-slide investor outline or a draft of the one slide you’re working on. |
| [status](skills/status/SKILL.md) | A read-only report of saved decisions, stale figures and open questions. |

### How one skill picks up where another left off

> Write our landing page with the prices we already decided. We now have 18 pilot studios. Invite people to join the waitlist.

In the test project, the pricing file already listed Solo at **$37** and Team at **$89** per studio per month. The landing-page skill used both prices and updated the recorded pilot count from 12 to 18. A later status check surfaced the missing supplier price sheet and reported that the pricing decision was 61 days old. [Landing-page evaluation](evals/landing-page/results.md) · [Status evaluation](evals/status/results.md)

## Learn a technical topic

**visual-learning** teaches a STEM topic as a set of interactive videos. Tell your agent what you want to learn. It asks for your goal, writes a plan in phases and builds one phase at a time as an offline HTML page. Each scene asks for your prediction before it shows the answer, and every number comes from a checked source.

> I want to learn how LLM inference gets faster. I want to implement it myself.

A notebook in each phase keeps your text, LaTeX and diagrams for that study and phase. Run `python3 scripts/serve.py --open` from the skill folder to see your studies, progress, answers and notes in a local dashboard. The pages follow your language. [Open the skill](skills/visual-learning/SKILL.md) · [Evaluation](evals/visual-learning/results.md)

## Contributing

Each skill lives in `skills/<name>/`. Its evaluation lives in `evals/<name>/`, where you can compare runs with and without the skill. See the [contributor guide](AGENTS.md) for the file layout and test procedure.

```bash
python3 scripts/check.py --ts
npx skills add . --list
```

## Credits and license

The founder skills adapt workflows by Emotix. Each includes the upstream MIT license and links to the source revision. [Claude Skills for Founders](https://github.com/emotixco/claude-skills-founder)

The visual-learning skill includes KaTeX 0.19.1 for math, unchanged and with its MIT license. [KaTeX](https://katex.org)

The design-pattern references use original examples and follow Alexander Shvets’s pattern catalog. [Refactoring Guru](https://refactoring.guru/design-patterns) · [Content usage policy](https://refactoring.guru/content-usage-policy)

This collection is available under the [MIT license](LICENSE).

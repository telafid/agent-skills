# Agent Skills

A collection of 71 skills for software design, startup work, AI engineering, machine learning, data work, learning and video. Ask your coding agent to compare ways to refactor a checkout flow, size an A/B test, or train a model without leaking the test set.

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

## Build AI applications

These skills cover an LLM application from the first decision to production. Each one starts from a measurement or a symptom, so the agent finds the cause before it adds a component, a model or a GPU.

> Our RAG bot answers over 12,000 manuals and misses error codes. Should we buy a better embedding model?

| Skill | What the agent does with it |
| --- | --- |
| [ai-use-case-planning](skills/ai-use-case-planning/SKILL.md) | Decides if an AI feature is worth a build, and plans human roles, launch thresholds, milestones and maintenance on one page. |
| [model-selection](skills/model-selection/SKILL.md) | Filters models by hard limits, compares API and self-hosting, and reads public benchmarks with care. |
| [prompt-design](skills/prompt-design/SKILL.md) | Writes, splits and versions prompts, and accepts a change only after an eval run. |
| [llm-output-control](skills/llm-output-control/SKILL.md) | Fixes invalid, truncated, inconsistent or invented outputs, starting from the symptom. |
| [rag-design](skills/rag-design/SKILL.md) | Measures retrieval apart from generation, then picks one fix. Includes a retrieval metrics script. |
| [agent-design](skills/agent-design/SKILL.md) | Decides if an agent is justified, validates plans, classifies failures and gates write actions. |
| [llm-finetuning](skills/llm-finetuning/SKILL.md) | Chooses between prompting, RAG and finetuning, and plans the run. Includes a training memory script. |
| [dataset-engineering](skills/dataset-engineering/SKILL.md) | Builds, verifies and splits training data. Includes a near-duplicate and leakage script. |
| [inference-optimization](skills/inference-optimization/SKILL.md) | Names the serving bottleneck and orders the fixes. Includes scripts for memory and goodput. |
| [llm-security](skills/llm-security/SKILL.md) | Maps trust boundaries, adds defenses outside the model, and measures attacks and false refusals together. |
| [ai-app-architecture](skills/ai-app-architecture/SKILL.md) | Grows an app from one model call, one component at a time, with observability from the first release. |
| [user-feedback-design](skills/user-feedback-design/SKILL.md) | Collects explicit and implicit feedback, checks it for bias, and decides what it can train. |

Use [eval-design](skills/eval-design/SKILL.md) with all of them. The ideas come from Chip Huyen's *AI Engineering*.

A small model answered 12 scenarios without and with these skills, and a separate agent graded both answers blind. The answers without the skills scored 44 of 60, and the answers with the skills scored 55. In four new scenarios written after the last review, the scores were 15.5 and 18.5 of 20. One of the four was better without the skill. [Example: agent-design](evals/agent-design/results.md) · [The exception: inference-optimization](evals/inference-optimization/results.md)

## Work with models and data

These skills cover ML engineering and data science. Each one adds the checks that an agent tends to skip: a split that keeps one patient out of both sides, a baseline before a tuned model, a cgroup limit read before `n_jobs=-1`.

> Our clinic data has several visits per patient and 8% positives. Train a classifier and tell me how well it really does.

### Train and explain models

| Skill | What the agent does with it |
| --- | --- |
| [scikit-learn](skills/scikit-learn/SKILL.md) | Builds leakage-safe pipelines, splits by group or time, and compares against a dummy baseline with metrics that fit the class balance. |
| [transformers](skills/transformers/SKILL.md) | Pairs tokenizer and model, picks device and dtype, and fine-tunes or generates with current Trainer and chat-template APIs. |
| [pytorch-lightning](skills/pytorch-lightning/SKILL.md) | Structures training in a LightningModule and DataModule, with seeds, checkpoints and a test on the best weights. |
| [shap](skills/shap/SKILL.md) | Chooses the explainer and background data, states the output space and checks additivity. |
| [torch-geometric](skills/torch-geometric/SKILL.md) | Builds graph datasets and GNNs, and splits links so held-out edges stay out of message passing. |
| [umap-learn](skills/umap-learn/SKILL.md) | Fits UMAP on training rows only and checks embeddings against a simple baseline and across seeds. |
| [aeon](skills/aeon/SKILL.md) | Classifies, forecasts and detects anomalies in time series with splits by time and naive baselines. |
| [timesfm-forecasting](skills/timesfm-forecasting/SKILL.md) | Runs zero-shot forecasts with TimesFM, finds covariate leakage and backtests against a seasonal naive model. |
| [stable-baselines3](skills/stable-baselines3/SKILL.md) | Checks the environment, trains with several seeds and evaluates on a separate environment. |
| [pufferlib](skills/pufferlib/SKILL.md) | Vectorizes reinforcement learning environments and benchmarks steps per second before training. |

### Size and run the work

| Skill | What the agent does with it |
| --- | --- |
| [get-available-resources](skills/get-available-resources/SKILL.md) | Reads the real CPU, memory, GPU and container limits and plans workers from them. Includes a detector script. |
| [optimize-for-gpu](skills/optimize-for-gpu/SKILL.md) | Moves Python code to the GPU and proves that the result is correct and faster with a fair benchmark. |
| [modal](skills/modal/SKILL.md) | Deploys and serves models on Modal with secrets, warm loading, authentication and scale limits. |

### Prepare and explore data

| Skill | What the agent does with it |
| --- | --- |
| [polars](skills/polars/SKILL.md) | Writes lazy Polars pipelines and ports pandas code without null, NaN or type surprises. |
| [dask](skills/dask/SKILL.md) | Scales pandas and NumPy work, sizes partitions, and says when a job does not need Dask. |
| [vaex](skills/vaex/SKILL.md) | Processes tables larger than memory with converted files, batched statistics and no materialization. |
| [zarr-python](skills/zarr-python/SKILL.md) | Chooses chunks, shards and codecs for N-D arrays on local disk or object storage. |
| [exploratory-data-analysis](skills/exploratory-data-analysis/SKILL.md) | Profiles a dataset, finds sentinels, leakage and duplicates across splits, and redacts personal data. |
| [markitdown](skills/markitdown/SKILL.md) | Converts documents to Markdown for RAG with provenance and heading-based chunks. |
| [liteparse](skills/liteparse/SKILL.md) | Parses PDFs locally into text with page numbers and bounding boxes. |

### Analyze, plan and decide

| Skill | What the agent does with it |
| --- | --- |
| [statistical-analysis](skills/statistical-analysis/SKILL.md) | Selects the test from the data, checks assumptions, and reports effect sizes with intervals and corrections. |
| [experimental-design](skills/experimental-design/SKILL.md) | Plans A/B tests and studies before data collection: unit of randomization, stop rule and sample ratio check. |
| [statistical-power](skills/statistical-power/SKILL.md) | Calculates sample size and duration, with a sensitivity table. |
| [statsmodels](skills/statsmodels/SKILL.md) | Fits regression, GLM and time series models with exposure terms and diagnostics. |
| [pymc](skills/pymc/SKILL.md) | Builds Bayesian models with prior and posterior predictive checks and convergence diagnostics. |
| [scikit-survival](skills/scikit-survival/SKILL.md) | Models time to event with censoring, Uno's C and the integrated Brier score. |
| [networkx](skills/networkx/SKILL.md) | Analyzes graphs with the right weights and with methods that fit the graph size. |
| [pymoo](skills/pymoo/SKILL.md) | Solves multi-objective problems as Pareto fronts with explicit constraints and a rule to pick one solution. |
| [simpy](skills/simpy/SKILL.md) | Builds discrete-event simulations with a warm-up period and intervals over replications. |

### Show the results

| Skill | What the agent does with it |
| --- | --- |
| [matplotlib](skills/matplotlib/SKILL.md) | Draws figures with the object-oriented API, keeps gaps as gaps and starts bars at zero. |
| [seaborn](skills/seaborn/SKILL.md) | Draws statistical charts and aggregates repeated measures before it computes intervals. |
| [scientific-visualization](skills/scientific-visualization/SKILL.md) | Checks figures for truthful scales, shared color norms, contrast and final size. |
| [markdown-mermaid-writing](skills/markdown-mermaid-writing/SKILL.md) | Writes technical documents with Mermaid diagrams that render on the target host. |

### Research and AI engineering

| Skill | What the agent does with it |
| --- | --- |
| [eval-design](skills/eval-design/SKILL.md) | Designs evals for models, prompts, RAG and agents: the decision, the metric, the set size, calibrated judges and paired statistics. |
| [arbor](skills/arbor/SKILL.md) | Improves a model, prompt or agent with a hypothesis tree, a fixed evaluator and a held-out gate. Includes a tree script. |
| [pi-agent](skills/pi-agent/SKILL.md) | Installs, configures and drives the Pi terminal coding harness through its CLI, SDK and RPC mode. |
| [hugging-science](skills/hugging-science/SKILL.md) | Finds and checks scientific datasets and models on the Hugging Face Hub, with pinned revisions. |
| [paper-lookup](skills/paper-lookup/SKILL.md) | Finds and verifies papers through free scholarly APIs such as OpenAlex, arXiv and Crossref. |
| [literature-review](skills/literature-review/SKILL.md) | Runs a structured review with deduplication, PRISMA counts and citation checks. Includes a DOI check script. |
| [exa-search](skills/exa-search/SKILL.md) | Searches the web and extracts page text with Exa, with the key read from the environment. |
| [parallel-web](skills/parallel-web/SKILL.md) | Searches, extracts and enriches web data with Parallel, with a dry run before costly jobs. |
| [scientific-critical-thinking](skills/scientific-critical-thinking/SKILL.md) | Judges claims and benchmark results for test-set tuning, contamination and noise. |

### How the skills were tested

Process skills, where the value is a change in how the agent works, have an evaluation. Each one has a scenario with a trap that an agent tends to miss. One agent ran each scenario without the skill and another agent ran it with the skill. Across 11 scenarios, the runs without the skills met 41 of 53 success criteria. The runs with the skills met 52.5. The machine had no third-party Python libraries, so most code was written but not run. [Example: arbor](evals/arbor/results.md) · [Example: statistical-analysis](evals/statistical-analysis/results.md)

## Learn a technical topic

**visual-learning** teaches a STEM topic as a set of interactive videos. Tell your agent what you want to learn. It asks for your goal, writes a plan in phases and builds one phase at a time as an offline HTML page. Each scene asks for your prediction before it shows the answer, and every number comes from a checked source.

> I want to learn how LLM inference gets faster. I want to implement it myself.

A notebook in each phase keeps your text, LaTeX and diagrams for that study and phase. Run `python3 scripts/serve.py --open` from the skill folder to see your studies, progress, answers and notes in a local dashboard. The pages follow your language. [Open the skill](skills/visual-learning/SKILL.md) · [Evaluation](evals/visual-learning/results.md)

## Produce a video

**video-production** turns a proposal, a feature demo, a tutorial, an explainer or an update into a narrated video with captions word by word. It makes vertical videos for phone feeds, horizontal videos for meetings and docs, and square videos. The agent first writes a brief: the viewer, the outcome, the objection and the format. Then it writes the script for the voice, records it, times each word and directs the motion: each key scene gets a visible change in its content, a motion phrase and a planned handoff, recorded in a `MOTION.md` that the next video can reuse as a reference. Each element enters on the word that names it. It renders with HyperFrames and reviews the frames before the final render.

> Make a horizontal narrated video that asks our operations director to approve a 6-week test of the travel-time banner. She will watch it in Monday's meeting.

The voice comes from macOS, from a local Piper voice or from any text-to-speech tool that saves a WAV file. The motion method is original text based on the director and Motion.md guides of OpenMotion. [Open the skill](skills/video-production/SKILL.md) · [Evaluation](evals/video-production/results.md)

## Contributing

Each skill lives in `skills/<name>/`. A process skill also has an evaluation in `evals/<name>/`, where you can compare runs with and without the skill. See the [contributor guide](AGENTS.md) for the file layout and test procedure.

```bash
python3 scripts/check.py --ts
npx skills add . --list
```

## Credits and license

The founder skills are original text based on workflows by Emotix. Each links to the source revision in its metadata. [Claude Skills for Founders](https://github.com/emotixco/claude-skills-founder)

The machine learning, data and research skills are original text and code based on workflows from K-Dense’s Scientific Agent Skills. Each links to the source revision in its metadata. The markdown-mermaid-writing and timesfm-forecasting workflows come from Clayton Young (Superior Byte Works), and the exa-search workflow comes from Exa. [Scientific Agent Skills](https://github.com/k-dense-ai/scientific-agent-skills)

The AI application skills are original text and code based on ideas from Chip Huyen's *AI Engineering* (O'Reilly, 2025). They do not include text from the book. [AI Engineering](https://www.oreilly.com/library/view/ai-engineering/9781098166298/)

The motion direction method in video-production is original text based on the director, Motion.md and review guides of OpenMotion by nexu-io (Apache 2.0). [OpenMotion](https://github.com/nexu-io/openmotion)

The visual-learning skill includes KaTeX 0.19.1 for math, unchanged and with its MIT license. [KaTeX](https://katex.org)

The design-pattern references use original examples and follow Alexander Shvets’s pattern catalog. [Refactoring Guru](https://refactoring.guru/design-patterns) · [Content usage policy](https://refactoring.guru/content-usage-policy)

This collection is available under the [MIT license](LICENSE).

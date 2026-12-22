---
name: ai-use-case-planning
description: Decide whether an AI feature is worth building and plan it on one page. Covers the reason to build, a baseline with an off-the-shelf model, the role of AI and of humans per request type, build or buy, defensibility, the usefulness threshold, milestones from demo to product and maintenance. Use when the user types AI use case, is AI worth it, should we build this AI feature, build or buy AI, AI feature plan, AI roadmap, human in the loop, crawl walk run, usefulness threshold or AI business case. Not for startup idea validation (use validate-idea), feature scope of a first release (use mvp-scope) or model choice (use model-selection).
---

# Plan an AI feature before the build

An AI feature earns a build only when the business reason, a baseline on the real task and the cost to reach a usable quality all support it. Plan in stages. Start at the application layer, keep a human in the loop and move on only when measured gates pass.

## 1. Write the reason for the build

Write one sentence that names the reason. Use the first case that matches:

1. AI threatens the survival of the business. Keep the core AI capability in-house. Run step 2 and apply the in-house rule in [build or buy](references/build-or-buy.md), not the buy-first rule.
2. AI can raise profit or productivity. Go to step 2.
3. The fit is unclear, but falling behind is a risk. Set a capped budget and a review date. Go to step 2.
4. No reason is clear. Stop. Ask the user which business problem the feature solves.

Then name the simplest option without AI, such as better search, a form, a rule or a process change. Estimate how much of the problem it solves. Keep it in the plan as the option that AI must beat.

Do not count market reports or competitor use as proof of value. Test the value in step 2.

## 2. Test an off-the-shelf model on the real task

1. Set the quality threshold from step 5 before the test.
2. Run the best available hosted model on examples from the target task. Do not use a demo prompt.
3. Score each output against the threshold. Record the gap in points, with the model, prompt and settings. Do not record impressions.
4. Name the gap before you pick a method:
   - Missing instruction or format: change the prompt, with examples.
   - Missing knowledge: add retrieval.
   - Missing behavior that prompts and retrieval cannot give: finetune. Finetuning needs more data than prompting.
5. If the baseline meets the threshold, plan a product build with no model work.
6. If the gap is large, apply the stop rule in [latency, cost and thresholds](references/latency-and-thresholds.md).
7. Do not plan pre-training. Adapt an existing model. Pre-training needs resources that few teams have.

## 3. Set the role of AI

Answer each pair and write the answer in the plan:

- Critical or complementary. An app that works without AI treats AI as complementary. If AI is critical, set a higher accuracy bar.
- Reactive or proactive. A reactive feature answers a request and usually needs low latency. A proactive feature appears on its own, so precompute its output. Hold proactive output to a higher quality bar, because weak output feels intrusive.
- Dynamic or static. A dynamic feature learns per user and needs continual updates. A static feature serves one model to a group and changes only at a release. Write the update cycle for each feature.

## 4. Assign the human role per request type

Split the feature into request types. Do these actions for each type:

1. Rate the cost of one wrong answer: low, medium or high.
2. Set the stage. Start every type at Crawl. Read [human roles and gates](references/human-roles-and-gates.md) when you set a stage or a gate.
3. Set an acceptance gate from the rate in action 1. Acceptance means people use the output without change. Do not copy a gate from an example.
4. Move a type to the next stage only when measured acceptance stays above its gate. Move one type at a time. Move it back when acceptance falls below the gate.

For the first release, use internal users before customers. Use closed-ended outputs when you must bound the risk before launch. Keep the first release to a few request types. Add a type only after its gate passes.

## 5. Set business metrics, then the usefulness threshold

1. Write the business metrics first. Examples: share of work automated, extra work handled, response speed and labor saved. Measure each gain with your own users before you claim it.
2. Add a satisfaction metric. A higher count of answered requests does not prove that users are happy.
3. Map each business metric to one model metric. Use the eval-design skill to build the measure. Budget more evaluation effort than for a classic ML project of the same size, because open-ended output is harder to score.
4. Set one threshold for each group: quality, latency, cost per request and any other need that the risk requires. Set latency and cost values with [latency, cost and thresholds](references/latency-and-thresholds.md). When the user has no number, propose one, label it as a proposal and say how to confirm it.
5. Do not launch until every group passes its threshold.

## 6. Check defensibility, data rights and risk

Read [build or buy](references/build-or-buy.md) when the plan has a custom build, a survival reason, a provider change or a data question.

- Name the advantage: technology, data or distribution. Write the evidence. If the only advantage is technology, write that competitors can copy the feature. Differentiation comes from the application process, not from the base model.
- Run the base model test on each new base model release. Ask whether the release makes the feature unnecessary.
- Record the data rights of each model and the compute rules in your region. Mark unknown rights as an open risk. Do not state a legal conclusion.
- Log usage signals from the first release, even when the signals cannot train a model.
- For an agent, grant only the tools that each request type needs. For content that you publish at scale, add quality checks and disclosure.

## 7. Plan the milestones

1. Start at the application layer: evaluation, prompt, context and interface. Enter the model layer only when application work hits a limit that model work can fix. Invest in data and models only after the prototype with users shows signal.
2. Set three milestones: demo, prototype with users and product. A demo can take a weekend. A product can take months or years. Schedule the product phase separately.
3. Budget for the last mile. Hallucinations, edge cases and product defects take much of the late time. Do not extrapolate the early quality curve.
4. Give each milestone a gate, an owner and a date. At each gate, choose one: continue, change the goal or stop.
5. Put the feature where users already work. Design explicit feedback capture, because chat feedback is hard to parse.

## 8. Plan maintenance

- Set a review cadence and an owner for models and cost. Choose the interval from how often your providers change prices and models, and write it in the plan.
- Repeat the build or buy comparison at each review. Repeat it sooner when a provider price or term changes.
- Version the prompts, data and eval set. Run the eval before any model swap, because similar APIs can still behave differently.
- Fund serving and monitoring as shared infrastructure. They carry over to the next model.

## 9. Write the one-page plan

Fill each line in one or two sentences. Write "unknown" and the next step when a value is not known.

```markdown
# AI feature plan: <feature>
- Reason and urgency:
- Decision: build, buy or stop
- Option without AI, and what AI adds over it:
- Baseline (model, prompt, score against threshold):
- Role of AI: critical or complementary; reactive or proactive; update cycle
- Human role and gate per request type:
- Business metrics and their model metrics:
- Usefulness threshold (quality, latency, cost, other):
- Advantage (technology, data, distribution):
- Data rights and compliance risks:
- Milestones (demo, prototype, product) with gate, owner and date:
- Maintenance (review cadence, eval version, provider check):
- Open risks and the next decision:
```

## Traps

1. Wrong: treat the demo as close to the product. Right: schedule the product phase separately and budget for the last mile.
2. Wrong: finetune first because the team wants its own model. Right: test the hosted baseline, name the gap and choose the cheapest method that closes it.
3. Wrong: automate all users at once. Right: start each request type at Crawl and move on only when measured acceptance supports it.
4. Wrong: count answered requests as success. Right: track business metrics and satisfaction, then map each one to a model metric.
5. Wrong: claim the model is the moat. Right: name the advantage, and test each new base model against the feature.
6. Wrong: make the build or buy call once. Right: repeat the comparison at each review and when prices or providers change.
7. Wrong: copy a target from another product, such as 95 percent acceptance or 100 ms latency. Right: set each gate from the risk, the users and the current process.

## Output

Deliver the one-page plan in the chat, with the stop or go decision first. Save it as `docs/ai/<feature>-plan.md` only when the user asks for a file in the project. Ask before you write into a repository that is not the user's project.

## Related skills

- `validate-idea`: test whether a product idea has a market before any AI plan.
- `mvp-scope`: choose the features of the first release.
- `model-selection`: choose a model for the task after the plan sets the threshold.
- `eval-design`: build the eval set that measures the threshold.

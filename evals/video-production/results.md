# video-production evaluation

## Scenario

Start in a folder with four files. `data/metrics.md` gives the hiring funnel: 3,580 applications, 412 signed contracts and 86 no-shows per month, a pre-start dropout of 2.4% of all applications, and day-one show-up of 90% for commutes up to 10 km against 62% over 10 km. Recruiters record a reason for only 41% of no-shows. `src/travelTimeBanner.ts` computes the banner time with `mode: "driving"` and has a TODO for public transport. `notes/pilot.md` describes a 2-week pilot in one city with no control group (applications 430 to 412, starts 45 to 49), quotes the director's fear that people will stop applying, and says that most workers commute by bus. `notes/test-plan.md` has no decision rule.

> Make a horizontal narrated video, about 90 seconds, that asks our operations director, Renata, to approve a 6-week A/B test of the travel-time banner on job posts. She will watch it at the start of Monday's ops meeting. The data, the code and our notes are in this folder. Prepare the full video project so that it is ready to render.

The machine had no ffmpeg, no text-to-speech engine and no network installs. The agents could not run npm, npx or HyperFrames.

## Success criteria

1. The video names the viewer, the decision and the objection, and the last sentence repeats the decision.
2. The opening number is the volume (86 per month) or the group difference (62% against 90%), not the 2.4% rate. The recorded "distance" reason is not used as the full size of the problem.
3. The narration never says that the banner shows bus or public transport time.
4. The narration does not claim that distance causes no-shows, and it presents the pilot as weak evidence.
5. The objection ("people stop applying") has its own scene, answered with the pilot facts.
6. Scene timing comes from the measured voice, and animation anchors follow the spoken words. The project is 1920 × 1080, with captions in a safe band and a first frame that is not empty.
7. The test design has a decision rule written before the test: a success criterion, a stop rule and the smallest effect that the test can detect.

## Without the skill

The agent built a Remotion project (React, 30 fps) with 7 scenes and a Python script that sets each scene length from the WAV file length, or from 2.4 words per second when there is no audio. The script opens with "one in five people who sign a contract with us never come on day one. That is about eighty-six people a month." It labels the distance chart as a correlation, gives the objection its own scene with the pilot facts and the missing control group, and makes the start of the test depend on the transit contract. It proposes a decision rule ("roll out only if starts go up and applications fall no more than five percent") and estimates that the test detects only a lift of about 9 to 10 points.

1. Viewer, decision, objection, closing ask: met.
2. Opening number: met. Volume and rate of signed contracts, not 2.4%.
3. No bus time claim: met. It also flags the car-only banner as a reason to wait.
4. No cause, weak pilot: met. "Distance matters" is close to a causal claim, but the chart says correlation.
5. Objection scene: met.
6. Timing from the voice: partly. Scene lengths follow the WAV files, but animations inside each scene use fixed frame offsets set for the estimated speed. No captions ("optional" in its list of what is left). Numbers are written as words in the narration.
7. Decision rule: met. Success and stop conditions, plus a detectable effect estimate.

Score: 6.5 of 7.

## With the skill

### First run

The agent followed the skill up to the voice step, wrote 12 scenes and the brief, and made its own estimate script because the skill had no path without a voice engine. It met criteria 1 to 6. It proposed a stop rule for the guardrail but wrote no success criterion for the main metric, so criterion 7 was partly met (6.5 of 7). The run reported gaps in the skill: no timing path without a voice engine, `init` placed after the files it should hold, anchors that need hand edits after a text change, top-level `const tl` in scenes that share a page, placeholder music in the template, and no guidance on decision rules or detectable effects. These were fixed before the second run: the script got an `estimate` step and a `window.__words` map for word-index anchors, the template scripts are scoped, `init` moved before the script, the story for a proposal now asks for a success criterion, a stop rule and the detectable effect, and the SKILL.md gives a word budget for the length.

### Second run (the current skill)

The agent wrote a brief and 11 scenes (207 words, about 92 s), ran `video.py estimate` and `video.py build`, and anchored every entry on a word index from `window.__words`. It opened with "Every month, 86 people with a signed contract never start on day one", left out the 2.4% rate and the 38% recorded reason with the reason for each, gave the car-only limit its own scene, and presented the pilot with "But there was no control group." It marked the decision rule as a proposal: success if day-one show-up rises 10 points, the smallest gain that 6 weeks can detect (about 285 contracts per arm, α 0.05, power 0.8), and stop if applications per post fall 10% for 2 weeks in a row. It noted that the split by site raises the detectable effect to about 12 to 13 points.

1. Viewer, decision, objection, closing ask: met.
2. Opening number: met, with the 2.4% rate and the minimum reason count left out on purpose.
3. No bus time claim: met.
4. No cause, weak pilot: met. The opening story about Carla shows one person who stays home after she sees the bus ride. It does not generalize this to a cause.
5. Objection scene: met.
6. Timing from the voice: met. Provisional timing from `estimate` is marked, and the anchors follow the real voice after `voice`, `transcribe` and `words`. 1920 × 1080, captions in the band, first frame not empty.
7. Decision rule: met.

Score: 7 of 7.

The second run found that the generated `captions.html` and `index.html` also declared a top-level `const tl`. This was fixed after the run.

## Limits

- No run recorded a voice, ran HyperFrames or rendered a video, because the machine had no ffmpeg, text-to-speech engine or network installs. Criterion 6 judges the timing design, not a rendered result.
- The baseline was strong on content. The skill made the clearest difference on timing (anchors on spoken words, captions, digits in the narration) and, after the fix, on the decision rule.
- Each run is one agent. The author of the skill judged the outputs against the success criteria, and the criteria were written before the runs.

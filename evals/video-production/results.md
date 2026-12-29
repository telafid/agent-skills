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

## Real runs to MP4

After ffmpeg, Piper and the HyperFrames skills were installed, the same scenario ran again with network access, and each run had to deliver a rendered MP4. The baseline could use the HyperFrames skills but not this skill, so this compares video-production with the HyperFrames skills alone. Frames from both videos were checked by eye.

### Without the skill (HyperFrames skills only)

The agent rendered 88.8 s at 1920 × 1080, −13.8 LUFS. It wrote its own audio and build scripts, anchored each animation on phrase start times from the voice, checked with `lint`, `check` and snapshots, and transcribed the voice back to find misheard lines. The frames fill the wide frame well (a dot grid of 412 contracts, a stop-rule chart). It opened with the decision ("Renata, we need one decision from you today"), proposed a stop rule and said that 6 weeks can show only a gain of about 10 points.

1. Met.
2. Met. 86 of 412, "one in five".
3. Partly. The narration says that the code shows car times and that the test starts when bus times are live. But the first frame, the thumbnail, shows a banner that reads "About N min by bus from your home".
4. Met. "A pattern, not yet proof".
5. Met.
6. Partly. Timing follows the voice by phrase, but there are no captions, and the narration writes numbers as words ("four hundred and twelve").
7. Met.

Score: 6 of 7.

### With the skill

The agent rendered 90.9 s at 1920 × 1080, −16 LUFS (the meeting target from the skill). It followed the skill through `voice`, `words` and `build`, with word-index anchors and captions. The content is the most careful of all runs: the distance chart says "An association, not a proven cause", the recorded reason says that a reason exists for only 41% of no-shows, the banner reads "About 35 min by car from your home" with the example value labelled, and the decision rule is labelled "Our proposal" with a detectable effect and a note on the split by site.

1. Met.
2. Met.
3. Met.
4. Met.
5. Met.
6. Partly. `video.py words` fell back to spread times in 7 of 12 scenes, because of a bug in the script (see below). The agent fixed it with its own tool. The layouts use only part of the wide frame, and the first frame is a small card with no number.
7. Met.

Score: 6.5 of 7.

### Fixes from the real runs

- `words` looked 0.7 s back for the first word of a scene, past the end of the scene before, and did not join tokens that the transcriber splits ("62" "%", "6" "-week"). It now stops at the voice of the next and previous scenes, joins split tokens and warns by name about each scene that uses spread times. On the transcript of the run, all 12 scenes now map from the transcript.
- `voice` prints the real speaking rate (Piper spoke 2.8 words per second, not 2.5) and warns when the video is more than 10% off `length`. `--force <id>` records one scene again.
- Sound effects can anchor on a word (`"at": "w[3]"`) with a `lead` for the delay before the sound.
- The skill no longer pins HyperFrames 0.9.26, which the current CLI refuses. It asks for Node 22.19, `transcribe` with the default `small.en` model for English, `render --quality delivery`, and `init --resolution`. A troubleshooting table covers the cache permission check that stopped Chrome and Parakeet in both runs.
- The skill says how it fits the HyperFrames work loop, that a drawn screen must show only what the code does, that a horizontal scene must fill the frame, and that the thumbnail shows the subject. A horizontal scene template was added.
- A test on a 3-scene horizontal project after the fixes ran Piper, a local Whisper transcript, `words`, `build`, `lint` and `check` (0 errors, 0 warnings) and `render --quality delivery` to a 15.8 s MP4.

## Real rerun with the fixed skill

The same scenario ran once more with the skill after the fixes above, on a fresh copy of the folder, with the same tools. The agent rendered 86.7 s at 1920 × 1080, −16.3 LUFS. `video.py words` mapped all 12 scenes from the transcript, with no spread times. The final `check` gave 0 errors and one expected warning on the generated `captions.html`. Frames were checked by eye.

The first frame is a title card that reads "Approve a 6-week banner test?". The banner limit is a scene of two cards, "In the code today: By car" and "Planned: By bus", with "Most of our workers go by bus". The distance chart says "A pattern, not proof of cause". The recorded-reason scene shows that only 41% of no-shows have a reason. The decision scene shows a win rule and a stop rule under "Proposal: rule fixed before the test starts", and the next scene gives "9 pts, smallest rise that 6 weeks can detect" with "The site split raises it".

1. Met.
2. Met.
3. Met, in the narration and on the screen.
4. Met.
5. Met.
6. Met. Word anchors from the transcript in every scene, sound effects anchored on words, captions in the band, a first frame with the decision. Most layouts use the width. A few scenes (the first shift list, the site grid) still sit on the left half.
7. Met.

Score: 7 of 7.

The run reported 12 smaller gaps. These were fixed after it:

- Run each `npx hyperframes` command through the launcher of the HyperFrames skills, and list which steps of the HyperFrames work loop the skill replaces, keeps or asks about first.
- Always pass the model to `transcribe`, because `small.en` translates other languages. Parakeet comes first when it is installed.
- Write units in full ("10 kilometers"), and avoid hyphenated words in the narration, because the transcript misheard or split both.
- Give the speaking rate per voice (Piper spoke 3.1 words per second), the minimum time a label must stay before a scene ends, a small-screen test for each format, a title card when the story starts with a person, and what to do when the preview link does not answer.

## Real run with motion direction

After the motion direction step (based on OpenMotion) was added, the scenario ran again on a fresh copy, with the same tools. An 8th criterion was written before the run:

8. Key scenes show a change in their content, not only cards that enter. Scenes do not repeat one layout and entrance cycle. The handoffs between scenes are planned.

The agent wrote `MOTION.md` with a visual event and a handoff for each scene, and a per-scene motion review. It rendered 88.5 s at 1920 × 1080, −16.2 LUFS. `video.py words` mapped all 13 scenes from the transcript after one sentence was rewritten ("6 week" was transcribed as "six-week"). The final `check` gave 0 errors.

The visual events came from the content. The banner opens inside the job post and pushes Apply down. 412 dots become a grid and 86 go hollow on "86". The 62% bar stops short and the 28-point gap fills orange. The "by car" text is underlined while the "By bus: planned" chip stays grey. A dashed frame closes round the pilot charts with "no control group". Three handoffs continue the same object (the worker becomes one dot that shrinks into the grid, the banner stays in place and grows, the split tiles become two bars), and the close shows the tiles in their latest state.

1. to 7. Met, as in the rerun above.
8. Met. One small fault: some tiles pass over each other during the 0.7 s split in the test scene.

Score: 8 of 8.

The run reported these gaps, fixed after it:

- `sfx.at` could not mark the moment a movement lands. It now takes `"w[i]+seconds"`.
- The `/hyperframes` motion guide limits hard cuts to a third of the seams. The skill now says to choose each handoff by its content and record the reason.
- A launcher in a zsh variable does not split into words. The skill now shows a wrapper script.
- The skill now names `HYPERFRAMES_NO_TELEMETRY=1`, sets the hidden first state in CSS (not `tl.set` at time 0), sends the stderr of `check --json` away, and gives "6 week test" as a hyphen trap.

| Run | Rendered | Score |
| --- | --- | --- |
| Without the skill, no tools | no | 6.5 of 7 |
| With the skill, no tools, first version | no | 6.5 of 7 |
| With the skill, no tools, after the first fixes | no | 7 of 7 |
| HyperFrames skills only, real tools | yes | 6 of 7 |
| With the skill, real tools | yes | 6.5 of 7 |
| With the fixed skill, real tools | yes | 7 of 7 |
| With motion direction, real tools | yes | 8 of 8 |

## Limits

- The first three runs had no ffmpeg, text-to-speech engine or network installs, so criterion 6 judged their timing design, not a rendered result. The real runs rendered MP4 files. Nobody listened to the audio. Loudness was measured.
- The baselines were strong on content. The skill made the clearest difference on accuracy (car time on screen and in the narration, association labels, the recorded-reason caveat) and on captions and digits. With HyperFrames installed, the baseline made better use of the wide frame, which led to the layout fixes.
- Each run is one agent. The author of the skill judged the outputs against the success criteria, and the criteria were written before the runs.

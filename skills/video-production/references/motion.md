# Motion direction

Motion is designed change over time. It is not the number of moving elements, the speed of the camera or the count of effects. Use this guide after the script is written and before you build the scenes, and again when a review says that the video feels like a slide deck.

## 1. Write the change that the viewer goes through

Before you plan scenes, write one sentence: "At the start the viewer sees ..., at the end the viewer understands or feels ...". Then, for each scene, keep apart two things:

- **What the text claims.** The narration and the labels.
- **What the picture makes the viewer experience.** The visible change.

If the picture only repeats the claim in a card, the scene has no motion design yet. Find the change.

## 2. Find the visual event of each key scene

A visual event is a change in the content itself that the viewer can follow. It comes from material that belongs to this video: the real number, the real screen, the product shape, a word of the script.

| Weak: the container moves | Strong: the content changes |
| --- | --- |
| A card with "86 per month" slides in | 412 dots fill the frame, then 86 of them go empty |
| A chart image fades in | The 90% bar grows on its word, then the 62% bar stops short on its word |
| A screenshot zooms in for 7 seconds | The banner field appears in the real screen at the moment the voice says "before Apply" |
| A title "Car only" enters | The "by car" card holds while the "by bus" card stays grey with "planned" |

Check each key scene with this line: "First the viewer sees ... → then ... happens → so the viewer understands ...". If the middle part is only "a card enters", change the expression, not the easing.

Rules:

- The main movement happens on the content that carries the meaning. A frame, a card or a background can move too, but it is not the main event.
- A screenshot proves that a screen exists. To claim "the result changes", the picture must show the change. If you have only static screens, show the two states one after the other, label a drawn change as a concept, or narrow the claim.
- Use the real product behavior. A drawn change that the code does not do needs a "planned" or "concept" label.

## 3. Give the main movement a shape in time

Choose the character of each main movement, then only the phases it needs:

1. **Anticipation.** A short move against the direction, or a pause that builds attention.
2. **Travel.** The fast part.
3. **Contact or turn.** The moment the viewer must see, for example the bar that stops at 62%.
4. **Follow-through.** Secondary parts arrive a little later and move less.
5. **Settle and hold.** The state stays still long enough to read.

A precise, mechanical movement can skip anticipation and overshoot. A soft brand can use a slow travel. Do not give every element the same entrance.

Write the main movement, its secondary movements and its text as one **motion phrase**: they start, overlap and settle together, in an order that the viewer can follow. When the camera and the subject both move, make sure that the subject change stays visible. If the whole frame scales and hides the change, move the camera less or later.

## 4. Plan each handoff between scenes

At each cut, write two short lines: where the attention is at the end of the scene, and what the next scene shows first. Then choose the mechanism:

| Mechanism | Use it when | Check |
| --- | --- | --- |
| The same object continues | One thing carries the story (the 86 dots become the site grid) | Its size, position and color match on both sides of the cut |
| Action match | A movement in one scene continues in the next | The direction and the speed match |
| Shape or layout match | Two scenes share a form (a bar and a progress line) | The shared form is in the same place |
| Hard cut | The next point is a clear turn | The next frame is readable at once |
| Dissolve | Time passes, or a mood changes | No text is half visible during the overlap |
| Sound bridge | The voice or the music carries the viewer across | The new picture does not contradict the sound |

Continuity is a goal for the viewer, not a rule to morph everything. A hard cut to a clear frame is often the best handoff. When a wipe or a growing shape covers the old scene, check what shows in the uncovered part. The old scene must not end before the cover arrives.

## 5. Keep the same object in its current state

When an object comes back (the banner in the test design, the 79% baseline in the decision rule), it shows its latest state, not the first one. Build the object once, from one data source or one component, and place it in each scene. Check the frame where the change lands and the frame where the object comes back.

## 6. Unify the language, vary the energy

Keep these the same across the video: the fonts and their roles, the graphic grammar (bars, dots, cards), the colors and the character of the motion. Vary these from scene to scene, as the content asks: the density of information, the size of the subject, the depth and the strength of the movement.

A video feels like a slide deck when each scene repeats the same cycle: a full layout, the same entrance, a wait, a clear. Find that cycle in the rough cut and break it. Change the expression of the scene, its framing, or its relation to the scene before.

## 7. Make a rough cut before you polish

Build the whole video first with simple shapes and real timing, then polish. In the rough cut, look at the time after the main movement of each scene ends. If nothing new happens and the viewer has already read the text, the scene waits. Shorten it, or give the time a job (a second change, a hold for a decision). Do not speed up the whole video to fix one slow scene.

## 8. Give the sound a job

Decide what each sound does before you choose it:

- **The voice** carries the meaning and sets the clock.
- **Music** joins the scenes and carries the mood. Keep it low under the voice.
- **An effect** marks one visible event: a contact, a settle, a change of state. Not every movement gets a sound.
- **Silence** gives space to a number or a decision.

Put an effect on the perceptual moment (the bar stops, the badge lands), not on the start of the animation. Anchor it as `"w[i]+<travel time>"`, and move the file earlier by the delay before its sound begins (`lead` in `scenes.json`). Use the same word anchor for the movement and its effect, so that both move together when the voice changes.

## 9. Use a reference

When the user gives a reference video, a template or a style to follow, study it before you design:

1. Watch the actual video at normal speed. A link, a cover image or a description is not enough to claim that you saw its motion. Say so if that is all you have.
2. For each part that matters, write: the change that you see → what it gives the viewer → the mechanism that you can reuse → the condition in which it works.
3. Record what you keep and what you replace in `MOTION.md` (see section 10). Keep the structure, the rhythm and the motion mechanisms. Replace the brand, the copy, the data and the subject.
4. Do not copy another brand's logo, text or footage. Do not copy the source code of a template unless its license allows it, and keep its license and attribution.
5. Compare your render with the reference at matching moments, and write the differences down.

For a large set of described styles, see the MOTION.md files in the [OpenMotion library](https://github.com/nexu-io/openmotion). The HyperFrames `/style-sampling` and `/reverse-any-video` skills rebuild a reference video as a project, when the user asks for a close copy.

## 10. Record the motion design in MOTION.md

Write `MOTION.md` in the project, from [`templates/MOTION.md`](../templates/MOTION.md). It holds the decisions that `scenes.json` cannot: the change that the viewer goes through, the visual event and the motion phrase of each key scene, the handoffs, what to keep and what to replace, and the review evidence. Mark each line as observed (from a reference), chosen (your decision) or a deviation (a change from the reference). With `MOTION.md`, the next video in the same style starts from a record, not from memory.

## 11. Review the motion

Judge two things apart. **Visual appeal:** material, color areas, type weight and composition. **Motion organization:** whether time brings development, contrast and emphasis. A beautiful still does not prove good motion, and a moving subject does not prove a good picture.

For each finding, write: where (scene and time), what you observed, why it hurts the outcome, the likely cause, the change, and how you checked the fix. Use "holds", "needs a change" or "not checked" for each scene. Do not give a total score.

When the video feels like a slide deck, look for the cause in this order and stop at the first that fits:

1. **Expression.** The scene lists a claim but nothing changes. Find a visual event.
2. **Structure.** Scenes repeat the same layout, entrance and wait. Vary the framing or the expression.
3. **Attention.** Each cut makes the viewer search for the subject again. Plan the handoff.
4. **Time.** A movement is too long, or a reading hold is too short. Change only that scene.
5. **Detail.** Only now change the easing, the delays, the blur or the secondary motion.

| Symptom | Fix |
| --- | --- |
| Every scene looks like the same slide with new text | Choose a different visual event and framing for each scene |
| Much movement, but the viewer cannot tell what to look at | Remove competing movements, keep one stable anchor |
| "It is slow" | Time the movement, the reading and the empty wait apart. Cut the empty wait |
| A transition jumps | Align the object on both sides of the cut, or make it a clean hard cut |
| It looks like a cheap template | Remove bounces, floats and slides that have no reason in the content |
| Lively, but the product claim has no proof | Show the real behavior, or narrow the claim |

Stop when the outcome of the brief holds and the checks pass. Do not add effects to look busy.

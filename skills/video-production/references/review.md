# Review

The author of the video knows what happens in each scene. The viewer sees it once, at normal speed, often on a small screen and often without sound. The review shows you the video as that person sees it.

## 1. Measure before you look

- Run `npx hyperframes check --json`. You must fix each error. A warning is a question: fix it or justify it in the delivery note.
- These warnings occur most in a narrated video:
  - A line that stays on the screen too short a time to read.
  - Text smaller than the legible minimum.
  - An empty first frame.
  - A long stretch where nothing changes.

## 2. Look at the key moments

- Take frames at the time of the main word of each scene: `npx hyperframes snapshot --at <t1>,<t2>,...`.
- For each frame, write one sentence about what a stranger would see. If you must explain what an object is, the image does not work.
- In each frame, look for:
  - Text that touches other text or goes under another element.
  - Content that touches the captions or goes outside the safe area.
  - Two things that compete for attention in the same frame.
  - An element that appears with no movement that leads the eye to it.

## 3. Do three quick tests

1. **No captions:** cover the captions and check that the images alone tell the story.
2. **No sound:** read only the captions and check that the decision at the end is clear.
3. **Small screen:** for a vertical or square video, look at the frames at 360 px wide (a phone) and check that all text that the viewer must read stays legible. For a horizontal video, look at the frames at 640 px wide (a phone turned sideways or a small window). Footnotes can be hard to read there, but each number, label and title must stay legible.

## 4. Review the motion

Judge the visual appeal and the motion organization apart, and diagnose a slide-deck feel in the order that [Motion direction](motion.md#11-review-the-motion) gives. Record each finding with its place, observation, impact, cause, change and check.

## 5. Fix in the correct order

Fix the text first, then the timing, then the visual detail. Take again only the frames that changed and look again. If a fix does not work, compare the frames from before and after, and change only the line that causes the problem.

## 6. Write the delivery note

With the video, write a few lines that give:

- The choices of script and image that someone can question.
- What you measured and what you only looked at (you measured the sound, you did not hear it).
- The weakest scene and what you would change with more time.

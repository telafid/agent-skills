---
name: video-production
description: Produce a narrated, animated video from a script, in vertical (reel, story, short), horizontal (meeting, demo, YouTube, docs) or square format. Use it when the user asks to make a video, an explainer video, a product or feature demo video, a proposal video, a tutorial or walkthrough video, a video update, a reel or short, a narrated video with captions, or the Portuguese forms 'faz um vídeo', 'vídeo explicativo', 'vídeo da proposta', 'reels narrado'. Covers the outcome the video must cause, the story for each purpose, the script for the voice, the image for each sentence, motion direction (visual events, motion phrases, handoffs, a MOTION.md record, references to follow), animation anchored on the spoken words, sound and a review as a viewer. Renders HTML scenes with HyperFrames and narrates with the macOS voice, a local Piper voice (free, no key) or a WAV from any text-to-speech tool. Not for editing camera footage.
---

# Video production

A video works when the viewer leaves it able to do one thing: decide, try a feature, follow a procedure or remember a result. This skill is the method to get there. First the outcome, then the story, then the words, and only then the images. The voice is the clock of the video, so each element on the screen enters on the word that names it.

The output is a narrated video made of animated HTML scenes, with word-by-word captions and optional quiet music under the voice. It must make sense with and without sound, because many people watch with the sound off.

The tools work as a chain. A voice engine records the narration. A transcript gives the second at which each word is spoken. Each scene is an HTML page animated with GSAP and anchored on those seconds. HyperFrames renders everything to video frame by frame. The script [`scripts/video.py`](scripts/video.py) does the mechanical work between these steps. Read [Tools and animation](references/tools.md) before you write the first scene. It shows the chain and how the animation works inside.

## Before you start

This skill needs HyperFrames, which renders the video, and the HyperFrames skills, which hold the rules of the format. Make sure that they are installed and current:

```bash
npx hyperframes skills check
```

If a skill is missing or old, ask the user to run `npx hyperframes skills update`. The user installs and updates skills, not the agent. The command installs this set:

| Skill | What this skill uses it for |
| --- | --- |
| `/hyperframes` | Rules for the scene format, motion, captions and review. Read it before the first scene |
| `/hyperframes-cli` | The `init`, `check`, `snapshot`, `preview`, `render` and `transcribe` commands |
| `/hyperframes-registry` | Ready blocks (transitions, captions, charts). Look here before you draw something new |
| `/media-use` | Sound effects, background music and transcription |

This skill decides the content, the story, the voice and the timing. The HyperFrames skills decide the format of the files and the checks. When they disagree on a file format or a command, follow HyperFrames. When the HyperFrames skills are installed, run each `npx hyperframes <command>` in this skill through their launcher, as the `/hyperframes` skill says (`node <skills folder>/hyperframes/scripts/plugin-cli.mjs <command>`). In zsh, a command in a variable does not split into words. Write a small wrapper script `hf` that runs `exec node <path>/plugin-cli.mjs "$@"`, and call `hf <command>`.

In the HyperFrames work loop:

- **Replace** the storylines, the storyboard and `SPEC.md` with the brief, `MOTION.md` and `scenes.json`.
- **Keep** `doctor`, `memory --json`, `lint`, `check`, `snapshot --review`, `REVIEW.md` and `preview --background` before the delivery render. If the preview link does not answer, say so in the delivery note and rely on the snapshots.
- **Ask first** before the usage note, telemetry or feedback. In a run with no user to ask, skip them and set `HYPERFRAMES_NO_TELEMETRY=1`.
- **Transitions.** The `/hyperframes` motion guide limits hard cuts to a third of the seams. In this skill, choose each handoff by its content, as [Motion direction](references/motion.md#4-plan-each-handoff-between-scenes) says. A narrated argument often needs more clean hard cuts. Record the reason in `MOTION.md`.

You also need Node 22.19 or later, Python 3 and `ffmpeg`. Run `npx hyperframes doctor` to check them, and read [Troubleshooting](references/tools.md#6-troubleshooting) if Chrome or the transcriber does not start. The voice comes from one of these engines:

- **macOS:** `say` and `afconvert`, which come with the system.
- **Linux:** [Piper](https://github.com/OHF-Voice/piper1-gpl), which runs locally, with no cost and no key. The user installs it once with `uv tool install --python 3.12 piper-tts` (or `pipx install piper-tts`). Python 3.12 avoids a missing `onnxruntime` build for newer Python versions. On the first narration, the script downloads the default voice for the language (about 60 MB) to `~/.cache/video-production/piper`.
- **Any text-to-speech tool:** a tool in the session that saves a WAV file, for example a cloud voice. Use it when the user prefers it or the session has it.

If a tool is missing, do all steps that do not need it and tell the user which steps are left and which command installs the tool. Without a voice engine, use the `estimate` step in step 4 and build on that provisional timing.

## 1. Write the brief

Before any scene, write these lines and show them to the user:

1. **Viewer.** Who watches, and where (a meeting room, a phone in a feed, a docs page).
2. **Outcome.** What the viewer must do or know at the end, in one sentence. For example: "the operations director approves a 6-week test of the banner". Remove everything that does not help this outcome.
3. **Objection.** What the viewer will probably fear or doubt, and the fact that answers it. The objection gets its own scene.
4. **Format and length.** Choose them from [Formats](references/formats.md). In short: vertical 1080 × 1920 for a phone feed (60 to 90 s), horizontal 1920 × 1080 for a meeting, a demo or a docs page (1 to 3 min), square 1080 × 1080 for a feed that also shows on desktop (30 to 60 s).
5. **Reference.** A video, a template or a style that the user wants to follow, if any. Study it as [Motion direction](references/motion.md#9-use-a-reference) says before you design. Watch the real video: a link or a cover is not enough.

Then write the change that the viewer goes through in one sentence: "At the start the viewer sees ..., at the end the viewer understands ...". Put the brief and this sentence in `<project>/MOTION.md`, from [`templates/MOTION.md`](templates/MOTION.md).

If the request does not give the viewer or the outcome, ask. Do not guess them. If you cannot ask, write your choice in the brief and mark it as an assumption.

## 2. Build the story

Choose the structure for the purpose of the video in [Story](references/story.md): a proposal, a feature demo, a tutorial, an explainer or an update. Each structure starts with a person in a concrete situation, or with the task the viewer wants to do, and ends on the outcome.

Each scene causes the next one. If you can remove a scene and the next scene still makes sense, remove it.

A proposal for a test also needs a decision rule written before the test: the success criterion for the main metric, the stop rule for the guardrail and the smallest effect that the test can detect. If the user's plan does not have them, propose them in the video and mark them as a proposal. Use the `statistical-power` skill, if it is installed, to check the detectable effect.

## 3. Write for the voice

The voice speaks the script, so write as people speak. Use short, complete sentences, one idea per sentence and the word count per scene for the format in [Formats](references/formats.md). The content rules are in [Script](references/script.md). These three mistakes break most videos:

- **A weak number at the start.** A small rate makes a large problem look small. Prefer a volume or a difference between groups. Check what the number measures before you use it.
- **A promise that the product does not keep.** Each sentence about the product must be true in the code or in the approved scope. Read the code, or ask the owner, before you narrate a capability.
- **Numbers written as words.** Use digits. The voice reads them correctly and the caption shows the number.

Create the project first, because `init` expects a new folder: `npx hyperframes init <project> --resolution <landscape|portrait|square> --skip-skills --skip-transcribe --non-interactive`. Use `landscape` for `horizontal` and `portrait` for `vertical`. Do not pin an old version of HyperFrames. Then write the script in `<project>/scenes.json`, one scene per sentence. Start from [`templates/scenes.json`](templates/scenes.json). Set `format` (`vertical`, `horizontal` or `square`) and `language` (for example `"en"` or `"pt"`).

Fit the length in the brief before you record. A synthetic voice speaks about 2.5 words per second (macOS `say`) to 3 words per second (Piper `en_US-lessac-medium`). Thus 90 seconds is about 200 to 250 words for all scenes. Set `"length"` in `scenes.json` to the length in seconds. The `voice` step prints the real rate and warns if the video is more than 10% off. Cut a scene before you make the sentences faster.

## 4. Record the voice and time each word

The speech sets the length of each scene, not an estimate. That is why the voice comes before the scenes.

1. Choose the voice in `scenes.json`:
   - `"voice": "system"` is the default. On macOS it uses the system voice, which can be a Siri voice that the user selects in System Settings, Accessibility, Spoken Content. You can also give a macOS voice by name, for example `"voice": "Samantha"`. On Linux it uses the default Piper voice for `language` (`en_US-lessac-medium` for English, `pt_BR-faber-medium` for Portuguese).
   - `"voice": "piper:<voice>"` selects a Piper voice, for example `"piper:en_US-ryan-high"` or `"piper:pt_BR-cadu-medium"`. This also works on macOS.
   - `"voice": "file"` uses clips from another text-to-speech tool. See the next step.
2. Record the narration: `python3 <skill folder>/scripts/video.py voice <project>`. The script writes `assets/narration.wav` and `timeline.json`, with the start and the length of each scene. On a second run, it records again only the scenes whose text changed. To record a scene again with the same text, add `--force <id>`.
   With `"voice": "file"`, the script does not record. It lists each scene that has no clip, with the text and the path `assets/voice/<id>.input.wav`, and exits with code 2. For each scene in the list, call the text-to-speech tool with the exact scene text and copy the WAV file to that path. Then run `voice` again. Use the same voice for all scenes. If the tool fails, change to `"voice": "system"`, run `voice` again and tell the user the error that the tool gave. The script then records all scenes with the system voice, so the video does not mix two voices.
3. Transcribe, in the project folder: `npx hyperframes transcribe assets/narration.wav --model small.en --json` for English, or `--model small --language <language>` for another language. The model matters, because `small.en` translates other languages into English. The command uses Parakeet when it is installed and covers the language, and Whisper if not. The command writes `assets/transcript.json`. If it fails, see [Troubleshooting](references/tools.md#6-troubleshooting).
4. Read all of the transcript. A word that the transcript got wrong is usually a bad pronunciation, often a product name in another language. Write the sentence again and go back to step 2.
5. Get the word times: `video.py words <project>`. It prints each word with the second, inside its scene, at which the voice says it. These numbers are the anchors of the animations. If it warns that a scene uses spread times, the transcript and the script have a different word count in that scene. Read that part of the transcript, fix the cause and run `words` again. Do not build on spread times.

If there is no voice engine yet, run `video.py estimate <project>` in place of steps 2 to 5. It writes a provisional `timeline.json` and `words.json` from the word count, so that you can build and check the scenes. Never render a provisional build. Run the real voice steps first.

## 5. Choose the image for each sentence

For each sentence, first find the shape of the information. Then choose the image that shows it. The guide is [Scenes](references/scenes.md). In short:

- The image shows what the voice says, at the moment the voice says it. Put text on the screen only for what the speech does not carry alone: a number, the label of an object, a state.
- One subject per scene, large, in the center of the safe area of the format.
- Show the real thing when it exists: the product screen, the real data. Draw only what has no source. A demo or a tutorial uses real screens for most scenes.
- A drawn screen is also a claim. It must show only what the code does today. A mock-up that shows a planned capability needs a label, for example "planned".
- Fill the frame. In a horizontal video, the subject takes most of the content band, often in two columns. A small card in one corner of a wide frame looks empty.
- Similar sentences get different images. If not, the video becomes repetitive.

## 6. Direct the motion

Read [Motion direction](references/motion.md) before the first scene. It turns each key scene into a visible change in its content, not a card that slides in. For each key scene, record in `MOTION.md`:

- **The visual event.** "First the viewer sees ... → then ... happens on word `w[i]` → so the viewer understands ...". The change happens on the content that carries the meaning: the real number, the real screen, a word of the script.
- **The motion phrase.** The main movement, its secondary movements and its text, with the phases they need (anticipation, travel, contact, follow-through, hold).
- **The handoff.** The last focus of the scene, the first focus of the next one, and the mechanism: the same object, an action or shape match, a hard cut, a dissolve or a sound bridge.

Keep the fonts, colors, graphic grammar and motion character the same across the video. Vary the density, the size of the subject and the strength of the movement from scene to scene. An object that comes back shows its latest state.

## 7. Build the scenes on the speech

Read the `/hyperframes` skill before the first scene, because it has the rules of the format. Each scene is a file `compositions/<id>.html` with the same `id` as in `scenes.json`, and the same width and height as the format. Start from [`templates/scene.html`](templates/scene.html) for vertical or [`templates/scene-horizontal.html`](templates/scene-horizontal.html) for horizontal. For square, start from the vertical template and move the content into the square bands.

When you animate:

- Each element enters at the time of the word that names it. Write the anchor as a word index, `w[i]`, as in the template. `video.py build` puts the word times of each scene in `window.__words`, so the anchors follow the voice when a sentence changes. Count words as the script does: split the scene text on spaces, from 0.
- One main movement at a time. Nothing moves while the viewer reads it.
- The first frame is the thumbnail of the video. It shows the subject of the video at full size, for example the key number or the decision, not an empty card that fills in later. If the story starts with a person, open with a title card of 2 to 3 seconds that holds the decision, then the person.
- Each text must stay on the screen long enough to read: at least 0.5 s plus 0.3 s per word before the scene ends. Anchor a label early, or cut it. `check` reports a late label as `line_unread`.

Build a rough cut first: all scenes with simple shapes and the real timing. Watch the time after each main movement ends. If nothing new happens and the text is already read, shorten the scene or give the time a job. Polish only after the rough cut holds.

When the scenes are ready, build the project: `video.py build <project>`. The script writes the synchronized captions and `index.html`, with the scenes, the narration, the music and the sound effects from `scenes.json`.

## 8. Sound

The voice is the main sound. Give each other sound a job, as [Motion direction](references/motion.md#8-give-the-sound-a-job) says: music joins scenes, an effect marks one visible event, and silence gives space to a number. Put an effect on the perceptual moment (the bar stops, the badge lands), not on the start of the animation. List each effect in the `sfx` field of its scene, as `{ "name": "pop", "at": "w[3]", "lead": 0.08, "volume": 0.35 }`. `at` is a word index, like the animation anchors, a word index plus seconds (`"w[3]+0.35"`, the moment a movement that starts on word 3 lands), or a number of seconds inside the scene. `lead` starts the file earlier by the delay before its sound begins, which `npx hyperframes audio <file>` measures. The files go in `assets/sfx/<name>.mp3`, from the library of the HyperFrames `/media-use` skill, together with its `CREDITS.md`. Background music comes from the HeyGen catalog and needs a free login (`npx hyperframes auth login`). Add it to `scenes.json` as `"music": { "src": "assets/music/<file>.mp3", "volume": 0.12 }`. Without a login, deliver with voice and effects only, and tell the user.

## 9. Review as a viewer

You wrote the video, so you know what happens. The viewer sees it once, at normal speed. The review procedure is in [Review](references/review.md). In short:

1. `npx hyperframes lint` and `npx hyperframes check --json 2>/dev/null` give no errors (Chrome writes notices to stderr, before the JSON), and you fix or justify each warning. The `composition_file_too_large` warning and the `timeline_track_too_dense` note on the generated `captions.html` are expected.
2. Take frames at the key moment of each scene (`npx hyperframes snapshot --at <times>`, or `snapshot --review` for contact sheets). Look at each one for text that touches other text, overlaps, content outside the safe area and empty frames.
3. Cover the captions and check that the images alone still tell the story.
4. Review the motion apart from the look, as [Motion direction](references/motion.md#11-review-the-motion) says. For each key scene, name the visual event that the viewer sees. If the video feels like a slide deck, find the cause in this order: expression, structure, attention, time, detail. Mark each scene as holds, needs a change or not checked, with the evidence, in `MOTION.md`.
5. Fix the largest problems first, take the frames again, and only then render.

## 10. Deliver

Render with `npx hyperframes render --quality delivery -o renders/video.mp4`. Then normalize the loudness. Use −14 LUFS for social networks and the web, and −16 LUFS for a video that plays in a meeting or on a docs page:

```bash
ffmpeg -i renders/video.mp4 -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:v copy -c:a aac -b:a 192k renders/video-final.mp4
```

When you deliver, say that you measured the sound but did not hear it. Ask the user to watch the video with sound before they send it to anyone. If you could not ask a question during the work (the number of test units, a capability to confirm), put it in the delivery note.

## When a sentence changes later

1. Edit `scenes.json` and run `voice`, `transcribe` and `words` again. Update `MOTION.md` if a visual event or a handoff changes.
2. Run `build`. Anchors written as `w[i]` follow the new times. Check the anchors of the changed scene, because the word indexes can move.
3. Review and render again.

The scenes after it move by themselves, because the start of each scene comes from `timeline.json`.

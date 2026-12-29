# Tools and animation

A chain of tools makes the video, and each tool does one part. When something goes wrong, the chain tells you where to look.

## 1. The chain, from script to MP4

```
scenes.json
  │  video.py voice         → say + afconvert (macOS), Piper + ffmpeg (Linux) or WAV clips from another tool
  ▼
assets/narration.wav + timeline.json   (start and length of each scene)
  │  hyperframes transcribe → whisper
  ▼
assets/transcript.json                 (time of each word that whisper heard)
  │  video.py words
  ▼
words.json                             (time of each script word, per scene)
  │  you write compositions/<id>.html, anchored on the words
  │  video.py build
  ▼
index.html + compositions/captions.html
  │  hyperframes check / snapshot / render
  ▼
renders/video.mp4
  │  ffmpeg loudnorm
  ▼
renders/video-final.mp4                (−14 or −16 LUFS)
```

| Tool | What it does here | Why this tool |
| --- | --- | --- |
| `say` (macOS) | Records the voice of each scene, also with Siri voices | Runs locally, with no cost and no key |
| `afconvert` (macOS) | Converts the voice to mono WAV at 44.1 kHz | The script reads WAV with the Python standard library |
| Piper | Records the voice of each scene with a neural model, downloaded once to `~/.cache/video-production/piper` | Runs locally, with no cost and no key, and has voices for many languages |
| Another text-to-speech tool | Gives WAV clips that the script uses with `"voice": "file"` | A cloud voice can sound more natural |
| `video.py` | Joins the clips into one track, times the words and writes the captions and `index.html` | Removes the repetitive work |
| HyperFrames | Renders HTML to video frame by frame, and checks layout, legibility and sound | The same file is the preview and the render |
| `hyperframes transcribe` (whisper) | Gives the second at which each word is spoken | This is what anchors the animation on the speech |
| GSAP | Animation library inside each scene | HyperFrames moves the GSAP timeline frame by frame |
| `ffmpeg` | Converts voice clips to WAV at 44.1 kHz and normalizes the final loudness | Social networks expect about −14 LUFS, meetings and docs about −16 LUFS |

## 2. How HyperFrames animates

HyperFrames opens the HTML in a headless browser. For each frame of the video, it sets the animations to that exact instant and takes a picture. Thus the animation must be a function of time: the same second always gives the same frame.

The parts:

- **Main composition (`index.html`).** It sets the size of the format (for example 1920 × 1080), the total length and one host per scene, with `data-start` (when the scene starts) and `data-duration` (how long it lasts). `video.py build` writes this file from `timeline.json`.
- **Scene (`compositions/<id>.html`).** All of it is inside a `<template>`. The root has `id="root"` and a `data-composition-id` equal to the scene id. The clock of the scene starts at 0 when its host starts.
- **Timeline.** Each scene makes a paused GSAP timeline and registers it in `window.__timelines["<id>"]`. HyperFrames moves this timeline. The scene never calls `play`.
- **Captions.** One more scene that lasts the whole video. Each group of up to 4 words appears at the start of its first word, and the spoken word changes color at the second the voice says it.
- **Audio.** The narration, the music and the effects are `<audio>` elements in the main composition, each with its own `data-start`.

## 3. A scene from the inside

This example is a scene in the vertical format (1080 × 1920). For another format, change the sizes and positions to fit its safe area in [Formats](formats.md).

```html
<template>
  <style>
    #dropout-number { position: absolute; left: 0; width: 1080px; top: 320px; text-align: center; font-size: 150px; font-weight: 700; }
    #dropout-base { position: absolute; left: 0; width: 1080px; top: 520px; text-align: center; font-size: 36px; }
  </style>
  <div id="root" data-composition-id="dropout" data-width="1080" data-height="1920">
    <div id="dropout-number">28%</div>
    <div id="dropout-base">of new hires leave before day one</div>
  </div>
  <script>
    (() => {
      const w = window.__words["dropout"];
      const tl = gsap.timeline({ paused: true });
      tl.fromTo("#dropout-number", { scale: 0.8 }, { scale: 1, duration: 0.45, ease: "back.out(1.7)" }, w[1]);
      tl.fromTo("#dropout-base", { opacity: 0 }, { opacity: 1, duration: 0.3 }, w[4]);
      window.__timelines["dropout"] = tl;
    })();
  </script>
</template>
```

`w[1]` and `w[4]` are the anchors: the seconds, inside the scene, at which the voice says word 1 ("28%") and word 4 ("hires") of "Today, 28% of new hires leave before their first day of work." `video.py words` prints the same times (`Today,@0.2 28%@0.9 of@1.2 new@1.4 hires@1.6 ...`), and `video.py build` puts them in `window.__words`. When a sentence changes, the anchors follow the new voice.

## 4. Rules that prevent a wrong frame

- **Nothing random and nothing that reads the clock.** Do not use `Math.random()`, `Date.now()`, timers or infinite loops. The same instant must give the same frame.
- **Use `fromTo`, not `from`.** HyperFrames moves each scene back and forward many times, and `fromTo` always starts from the same state.
- **The first frame is the thumbnail.** The first scene shows something at time 0.
- **Prefix each id with the scene id** (`dropout-number`), because all scenes share one page. For the same reason, put the script of each scene in its own function, `(() => { ... })();`, so that two scenes never declare the same `const`.
- **Do not animate `display` or `visibility` of an element with `class="clip"`.** Animate a child of it, or its opacity.
- **Fonts.** Poppins, Inter, Montserrat and others come with HyperFrames. Any other font needs `@font-face` with the file in the project. Set the caption font with `font` in `scenes.json`.

## 5. Where to read more

- The `/hyperframes` skill: the full contract of the format, motion, captions and review.
- The `/hyperframes-cli` skill: all commands (`check`, `snapshot`, `preview`, `render`, `timeline`).
- The `/media-use` skill: sound effects, music and transcription.
- `npx hyperframes docs <topic>`: a quick reference in the terminal, with no internet.

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Chrome does not start, and the error names `~/.cache` | HyperFrames refuses a cache folder that other users can write to (for example mode 775) | Use the system Chrome: `HYPERFRAMES_BROWSER_PATH=/usr/bin/google-chrome`. Or ask the user to run `chmod 755 ~/.cache`. Do not change the permissions yourself |
| Parakeet refuses its model folder | The same cache permission check | The same fixes as for Chrome |
| Parakeet is not installed, and `transcribe` fails to build whisper.cpp | `cmake` or a compiler is missing | Install Parakeet with `npx hyperframes models install parakeet`, or ask the user to install `cmake` |
| No transcriber works | All of the above | Make a transcript with another local Whisper tool. Save it as `assets/transcript.json`, a list of `{ "text", "start", "end" }` in seconds. `npx hyperframes transcribe <file>.srt` also imports a transcript |
| `words` warns about spread times | The transcript split a word ("62" "%", "no" "shows") or misheard it | `words` joins tokens that start with a mark ("%", "-week"). For a misheard or hyphenated word, write the sentence again and run `voice` |
| The preview link answers 401 or does not load | The Studio server needs a session that the run does not have | Rely on `snapshot --review`. Give the user the command to start the preview |
| A word sounds wrong but the text did not change | Piper gives a slightly different take each run | `video.py voice <project> --force <id>` |
| The video is longer than the brief | The voice is faster or slower than the estimate | Read the rate that `voice` prints, then cut words |

Run `npx hyperframes doctor` first. It checks Node, ffmpeg, Chrome and the cache folders.

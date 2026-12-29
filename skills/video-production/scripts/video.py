#!/usr/bin/env python3
"""Narrated video helper: record the voice, time each word and build the HyperFrames project.

Steps:
  voice     <project> [--force <id>]   synthesize one clip per scene, join them into assets/narration.wav, write timeline.json
  estimate  <project>   no voice engine yet: write a provisional timeline.json and words.json from the word count
  words  <project>   map assets/transcript.json onto the script words, write words.json, print the anchors
  build  <project>   write compositions/captions.html and index.html from timeline.json and words.json
"""
import argparse
import array
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import wave
from html import escape
from pathlib import Path

SAMPLE_RATE = 44100
GAP = 0.55        # silence after each scene, in seconds
LEAD = 0.2        # silence before the voice starts in each scene
THRESHOLD = 328   # sample amplitude that counts as voice

PIPER_VOICES = {"en": "en_US-lessac-medium", "pt": "pt_BR-faber-medium", "es": "es_MX-claude-high",
                "fr": "fr_FR-siwis-medium", "de": "de_DE-thorsten-medium", "it": "it_IT-paola-medium"}
PIPER_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/main/{family}/{locale}/{speaker}/{quality}/{name}.{ext}"
PIPER_CACHE = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache")) / "video-production" / "piper"

# Size and default caption band (top, font size, side margin) of each format.
FORMATS = {"vertical": (1080, 1920, 1160, 54, 90), "horizontal": (1920, 1080, 860, 48, 240),
           "square": (1080, 1080, 830, 46, 90)}


def load(project):
    cfg = json.loads((project / "scenes.json").read_text(encoding="utf-8"))
    for i, scene in enumerate(cfg["scenes"]):
        scene.setdefault("id", f"scene{i + 1}")
    fmt = cfg.get("format", "vertical")
    if fmt not in FORMATS:
        sys.exit(f'Format "{fmt}" is not known. Use one of: {", ".join(FORMATS)}.')
    cfg["_size"] = FORMATS[fmt]
    return cfg


def read_wav(path):
    with wave.open(str(path)) as w:
        data = array.array("h", w.readframes(w.getnframes()))
        channels = w.getnchannels()
    return data[::channels] if channels > 1 else data


def to_mono_wav(src, dest):
    if sys.platform == "darwin" and shutil.which("afconvert"):
        cmd = ["afconvert", "-f", "WAVE", "-d", f"LEI16@{SAMPLE_RATE}", "-c", "1", str(src), str(dest)]
    else:
        cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ar", str(SAMPLE_RATE), "-ac", "1",
               "-c:a", "pcm_s16le", str(dest)]
    subprocess.run(cmd, check=True)


def resolve_voice(voice, language):
    """Return (engine, name). engine is "say", "piper" or "file"."""
    voice = voice or "system"
    if voice == "file":
        return "file", "file"
    if voice.startswith("piper:"):
        return "piper", voice.split(":", 1)[1] or default_piper(language)
    if sys.platform == "darwin":
        return "say", voice
    if voice != "system":
        sys.exit(f'The voice "{voice}" is a macOS voice. On this system, use "voice": "system" '
                 f'(Piper {default_piper(language)}), "voice": "piper:<voice>" or "voice": "file".')
    return "piper", default_piper(language)


def default_piper(language):
    family = language.split("-")[0].lower()
    if family not in PIPER_VOICES:
        sys.exit(f'No default Piper voice for language "{language}". Set "voice": "piper:<voice>", '
                 "with a name from https://huggingface.co/rhasspy/piper-voices")
    return PIPER_VOICES[family]


def piper_model(name):
    model = PIPER_CACHE / f"{name}.onnx"
    if model.exists() and model.with_suffix(".onnx.json").exists():
        return model
    try:
        locale, speaker, quality = name.split("-", 2)
    except ValueError:
        sys.exit(f'Piper voice name "{name}" is not valid. The format is <locale>-<speaker>-<quality>, '
                 "for example en_US-lessac-medium.")
    PIPER_CACHE.mkdir(parents=True, exist_ok=True)
    print(f"Downloading the voice {name} to {PIPER_CACHE} (first run only)...", file=sys.stderr)
    for ext in ("onnx.json", "onnx"):
        dest = PIPER_CACHE / f"{name}.{ext}"
        tmp = dest.with_name(dest.name + ".part")
        url = PIPER_URL.format(family=locale.split("_")[0], locale=locale, speaker=speaker,
                               quality=quality, name=name, ext=ext)
        try:
            urllib.request.urlretrieve(url, tmp)
        except OSError as e:
            tmp.unlink(missing_ok=True)
            sys.exit(f"Could not download the voice {name}: {e}. "
                     "Check the name at https://huggingface.co/rhasspy/piper-voices")
        tmp.rename(dest)
    return model


def synth_piper(text, name, out_wav):
    piper = shutil.which("piper")
    if not piper:
        sys.exit("Piper is not installed. Install it with `uv tool install piper-tts` "
                 "(or `pipx install piper-tts`) and run this step again.")
    raw = out_wav.with_suffix(".piper.wav")
    subprocess.run([piper, "-m", str(piper_model(name)), "-f", str(raw)], input=text.encode(), check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    to_mono_wav(raw, out_wav)
    raw.unlink()


def synth_say(text, voice, out_wav):
    aiff = out_wav.with_suffix(".aiff")
    cmd = ["say", "-o", str(aiff)] + (["-v", voice] if voice != "system" else []) + [text]
    subprocess.run(cmd, check=True)
    to_mono_wav(aiff, out_wav)
    aiff.unlink()


def synth_file(out_wav):
    """Use a clip that another tool saved as <id>.input.wav. Return False while it is missing."""
    src = out_wav.with_suffix(".input.wav")
    if not src.exists():
        return False
    to_mono_wav(src, out_wav)
    src.unlink()
    return True


def synth(text, voice, out_wav):
    engine, name = voice
    if engine == "file":
        return synth_file(out_wav)
    (synth_piper if engine == "piper" else synth_say)(text, name, out_wav)
    return True


def cmd_voice(project, force=()):
    cfg = load(project)
    unknown = set(force) - {s["id"] for s in cfg["scenes"]}
    if unknown:
        sys.exit(f"--force names scenes that are not in scenes.json: {', '.join(sorted(unknown))}")
    voice = resolve_voice(cfg.get("voice", "system"), cfg.get("language", "en"))
    vdir = project / "assets" / "voice"
    vdir.mkdir(parents=True, exist_ok=True)
    missing = []
    for scene in cfg["scenes"]:
        key = hashlib.sha1(f"{voice[0]}:{voice[1]}|{scene['text']}".encode()).hexdigest()[:12]
        wav = vdir / f"{scene['id']}.wav"
        stamp = vdir / f"{scene['id']}.key"
        if scene["id"] in force:
            stamp.unlink(missing_ok=True)
        if not wav.exists() or not stamp.exists() or stamp.read_text() != key:
            if synth(scene["text"], voice, wav):
                stamp.write_text(key)
            else:
                missing.append(scene)
    if missing:
        print(f"{len(missing)} clip(s) missing. Save each clip as a WAV file at the path shown:")
        for scene in missing:
            print(f"  {vdir / (scene['id'] + '.input.wav')}  <-  {scene['text']}")
        sys.exit(2)

    scenes, clips, t = [], [], 0.0
    for scene in cfg["scenes"]:
        x = read_wav(vdir / f"{scene['id']}.wav")
        loud = [i for i, v in enumerate(x) if abs(v) > THRESHOLD]
        on, off = (loud[0] / SAMPLE_RATE, loud[-1] / SAMPLE_RATE) if loud else (0.0, len(x) / SAMPLE_RATE)
        dur = round(len(x) / SAMPLE_RATE + GAP, 2)
        scenes.append({"id": scene["id"], "start": round(t, 2), "dur": dur, "voice_on": round(t + LEAD + on, 3),
                       "voice_off": round(t + LEAD + off, 3), "text": scene["text"]})
        clips.append((t + LEAD, x))
        t += dur
    total = round(t + 0.6, 2)
    mix = array.array("h", bytes(2 * int(total * SAMPLE_RATE)))
    for start, x in clips:
        a = int(start * SAMPLE_RATE)
        for i, v in enumerate(x[: len(mix) - a]):
            mix[a + i] = max(-32768, min(32767, mix[a + i] + v))
    with wave.open(str(project / "assets" / "narration.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes(mix.tobytes())
    (project / "timeline.json").write_text(json.dumps({"total": total, "scenes": scenes}, ensure_ascii=False, indent=1))
    n_words = sum(len(s["text"].split()) for s in scenes)
    speech = sum(s["voice_off"] - s["voice_on"] for s in scenes)
    print(f"{len(scenes)} scenes, {total} s, {n_words} words, {n_words / speech:.2f} words/s of speech")
    if cfg.get("length"):
        diff = total - cfg["length"]
        if abs(diff) > 0.1 * cfg["length"]:
            print(f"warning: the video is {total} s and the brief says {cfg['length']} s. "
                  f"Change about {abs(diff) * n_words / total:.0f} words, then run voice again.", file=sys.stderr)
    for s in scenes:
        print(f"  {s['id']}: starts at {s['start']} s, lasts {s['dur']} s")


WORDS_PER_SECOND = 2.7


def cmd_estimate(project):
    """Provisional timing from the word count, so that scenes can be built before the voice exists."""
    cfg = load(project)
    scenes, words, t = [], [], 0.0
    for k, scene in enumerate(cfg["scenes"]):
        script = scene["text"].split()
        speech = len(script) / WORDS_PER_SECOND
        on, off = t + LEAD, t + LEAD + speech
        dur = round(LEAD + speech + GAP, 2)
        scenes.append({"id": scene["id"], "start": round(t, 2), "dur": dur, "voice_on": round(on, 3),
                       "voice_off": round(off, 3), "text": scene["text"]})
        total_chars = sum(len(w) + 1 for w in script)
        acc = 0
        for w in script:
            a = on + speech * acc / total_chars
            acc += len(w) + 1
            words.append({"id": f"w{len(words)}", "scene": k, "text": w, "start": round(a, 3),
                          "end": round(on + speech * acc / total_chars, 3)})
        t += dur
    total = round(t + 0.6, 2)
    (project / "timeline.json").write_text(json.dumps({"total": total, "provisional": True, "scenes": scenes},
                                                      ensure_ascii=False, indent=1))
    (project / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=1))
    print(f"PROVISIONAL timing at {WORDS_PER_SECOND} words/s: {len(scenes)} scenes, {total} s. "
          "Run voice, transcribe and words before the render.")


def merge_tokens(heard):
    """Join tokens that a transcriber splits off a word: "62" "%", "62" "percent", "6" "-week", "work" "."."""
    out = []
    for w in heard:
        text = str(w.get("text", w.get("word", ""))).strip()
        if not text:
            continue
        after_number = out and out[-1]["text"][-1:].isdigit()
        if after_number and text.lower() in ("percent", "per cent"):
            text = "%"
        if out and text[0] in "%-.,;:!?'’":
            out[-1] = {"text": out[-1]["text"] + text, "start": out[-1]["start"], "end": w["end"]}
        else:
            out.append({"text": text, "start": w["start"], "end": w["end"]})
    return out


def cmd_words(project):
    tl = json.loads((project / "timeline.json").read_text())
    if tl.get("provisional"):
        sys.exit("timeline.json is provisional (from estimate). Run the voice step first.")
    heard_all = merge_tokens(json.loads((project / "assets" / "transcript.json").read_text()))
    words, fallback = [], []
    for k, scene in enumerate(tl["scenes"]):
        script = scene["text"].split()
        on, off = scene["voice_on"], scene["voice_off"]
        # Never look past the voice of the scene before or after this one.
        lo = tl["scenes"][k - 1]["voice_off"] + 0.05 if k > 0 else 0.0
        hi = tl["scenes"][k + 1]["voice_on"] - 0.05 if k + 1 < len(tl["scenes"]) else tl["total"]
        heard = [w for w in heard_all if max(lo, on - 0.7) <= w["start"] <= min(hi, off + 0.3)]
        if len(heard) == len(script) and heard[-1]["end"] > heard[0]["start"]:
            h0, h1 = heard[0]["start"], heard[-1]["end"]
            scale = (off - on) / (h1 - h0)
            times = [(on + (w["start"] - h0) * scale, on + (w["end"] - h0) * scale) for w in heard]
            mode = "transcript"
        else:
            # The transcript split the words differently. Spread the time by word length.
            total = sum(len(w) + 1 for w in script)
            acc, times = 0, []
            for w in script:
                a = on + (off - on) * acc / total
                acc += len(w) + 1
                times.append((a, on + (off - on) * acc / total))
            mode = f"PROPORTIONAL, heard {len(heard)} words for {len(script)}"
            fallback.append(scene["id"])
        for w, (a, b) in zip(script, times):
            words.append({"id": f"w{len(words)}", "scene": k, "text": w, "start": round(a, 3), "end": round(b, 3)})
        local = " ".join(f"{w['text']}@{w['start'] - scene['start']:.1f}" for w in words if w["scene"] == k)
        print(f"{scene['id']} ({mode}, {scene['dur']} s): {local}")
    (project / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=1))
    if fallback:
        print(f"warning: {len(fallback)} scene(s) use spread times, not the transcript: {', '.join(fallback)}. "
              "Read the transcript for these scenes. A misheard or split word is the usual cause. "
              "Fix the sentence or the transcript, then run words again.", file=sys.stderr)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout.strip()
    return round(float(out), 2)


def caption_groups(words, skip):
    """Groups of up to 4 words that never cross a scene and break after punctuation."""
    groups, cur = [], []
    for w in words:
        if cur and (cur[-1]["scene"] != w["scene"] or len(cur) >= 4):
            groups.append(cur)
            cur = []
        cur.append(w)
        if w["text"][-1] in ".,?:!":
            groups.append(cur)
            cur = []
    if cur:
        groups.append(cur)
    merged = []
    for g in groups:
        if (merged and len(g) == 1 and len(merged[-1]) < 4 and merged[-1][-1]["scene"] == g[0]["scene"]
                and merged[-1][-1]["text"][-1] not in ".?!"):
            merged[-1] = merged[-1] + g
        else:
            merged.append(g)
    return [g for g in merged if g[0]["scene"] not in skip]


def sfx_time(fx, word_times):
    """fx["at"] is seconds inside the scene, "w[i]" for the start of word i, or "w[i]+0.35" for a time after it.
    "lead" moves it earlier. A negative lead moves it later."""
    at = fx.get("at", 0)
    if isinstance(at, str):
        m = re.fullmatch(r"\s*w\[(\d+)\]\s*(?:([+-])\s*([\d.]+))?\s*", at)
        if not m:
            sys.exit(f'sfx "{fx["name"]}": "at" must be seconds, "w[i]" or "w[i]+seconds", not "{at}".')
        i = int(m.group(1))
        if i >= len(word_times):
            sys.exit(f'sfx "{fx["name"]}" is anchored on {at}, but the scene has {len(word_times)} words.')
        offset = float(m.group(3) or 0) * (-1 if m.group(2) == "-" else 1)
        at = word_times[i] + offset
    return max(0.0, float(at) - fx.get("lead", 0.0))


def cmd_build(project):
    cfg = load(project)
    tl = json.loads((project / "timeline.json").read_text())
    words = json.loads((project / "words.json").read_text())
    ids = [s["id"] for s in tl["scenes"]]
    skip = {ids.index(i) for i in cfg.get("no_captions", []) if i in ids}
    total = round(tl["total"] + cfg.get("hold_at_end", 1.0), 2)
    width, height, cap_top, cap_size, cap_margin = cfg["_size"]
    cap = cfg.get("captions", {})
    top, size = cap.get("top", cap_top), cap.get("size", cap_size)
    ink, accent = cfg.get("ink", "#1F2937"), cfg.get("accent", "#2163A5")
    font = cfg.get("font", "Poppins")

    local = {}
    for w in words:
        sc = tl["scenes"][w["scene"]]
        local.setdefault(sc["id"], []).append(round(w["start"] - sc["start"], 3))
    groups = caption_groups(words, skip)
    blocks, script = [], []
    for i, g in enumerate(groups):
        start = max(0.1, g[0]["start"] - 0.08)
        nxt = groups[i + 1][0]["start"] - 0.08 if i + 1 < len(groups) else g[-1]["end"] + 0.8
        end = min(max(g[-1]["end"] + 0.25, start + 0.6), nxt)
        spans = " ".join(f'<span id="captions-{w["id"]}">{escape(w["text"])}</span>' for w in g)
        blocks.append(f'    <div id="captions-g{i}" class="clip captions-g" data-start="{start:.2f}" '
                      f'data-duration="{end - start:.2f}"><div id="captions-in{i}" class="captions-in">{spans}</div></div>')
        script.append(f'    tl.fromTo("#captions-in{i}", {{ opacity: 0, y: 14 }}, '
                      f'{{ opacity: 1, y: 0, duration: 0.14, ease: "power2.out" }}, {start:.2f});')
        for w in g:
            script.append(f'    tl.set("#captions-{w["id"]}", {{ color: "{accent}" }}, {w["start"]:.2f});')
            script.append(f'    tl.set("#captions-{w["id"]}", {{ color: "{ink}" }}, {max(w["end"], w["start"] + 0.12):.2f});')
    (project / "compositions").mkdir(exist_ok=True)
    (project / "compositions" / "captions.html").write_text(f'''<template>
  <style>
    #root {{ position: absolute; inset: 0; font-family: "{font}", sans-serif; }}
    .captions-g {{ position: absolute; left: 0; top: {top}px; width: {width}px; height: {round(size * 3.2)}px; }}
    .captions-in {{ position: absolute; left: {cap_margin}px; right: {cap_margin}px; top: 0; text-align: center; font-size: {size}px; font-weight: 600; line-height: 1.25; color: {ink}; }}
  </style>
  <div id="root" data-composition-id="captions" data-width="{width}" data-height="{height}">
{chr(10).join(blocks)}
  </div>
  <script>
    (() => {{
    const tl = gsap.timeline({{ paused: true }});
{chr(10).join(script)}
    window.__timelines["captions"] = tl;
    }})();
  </script>
</template>
''', encoding="utf-8")

    hosts = []
    for k, scene in enumerate(tl["scenes"]):
        dur = scene["dur"] if k < len(ids) - 1 else round(total - scene["start"], 2)
        if not (project / "compositions" / f"{scene['id']}.html").exists():
            print(f"warning: compositions/{scene['id']}.html is missing", file=sys.stderr)
        hosts.append(f'      <div id="{scene["id"]}" data-composition-id="{scene["id"]}" '
                     f'data-composition-src="compositions/{scene["id"]}.html" data-start="{scene["start"]}" '
                     f'data-duration="{dur}" data-track-index="1" data-track-kind="graphics" '
                     f'data-width="{width}" data-height="{height}"></div>')
    audio = ['      <audio id="narration" src="assets/narration.wav" data-start="0" data-track-index="10" data-volume="1"></audio>']
    n = 0
    for k, scene in enumerate(cfg["scenes"]):
        for fx in scene.get("sfx", []):
            src = project / "assets" / "sfx" / f"{fx['name']}.mp3"
            if not src.exists():
                print(f"warning: assets/sfx/{fx['name']}.mp3 is missing", file=sys.stderr)
                continue
            at = tl["scenes"][k]["start"] + sfx_time(fx, local.get(scene["id"], []))
            audio.append(f'      <audio id="sfx-{n}" src="assets/sfx/{fx["name"]}.mp3" data-start="{at:.2f}" '
                         f'data-duration="{duration(src)}" data-track-index="{11 + n}" '
                         f'data-volume="{fx.get("volume", 0.35)}"></audio>')
            n += 1
    if cfg.get("music") and not (project / cfg["music"]["src"]).exists():
        print(f"warning: {cfg['music']['src']} is missing, so the video has no music", file=sys.stderr)
    elif cfg.get("music"):
        audio.append(f'      <audio id="music" src="{escape(cfg["music"]["src"])}" data-start="0" data-duration="{total}" '
                     f'data-track-index="9" data-volume="{cfg["music"].get("volume", 0.12)}"></audio>')
    word_times = json.dumps(local, ensure_ascii=False)
    bg = cfg.get("background", "#F3F7FC")
    lang = cfg.get("language", "en")
    (project / "index.html").write_text(f'''<!doctype html>
<html lang="{escape(lang)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={width}, height={height}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script>window.__words = {word_times};</script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: {width}px; height: {height}px; overflow: hidden; background: {bg}; }}
      #root {{ position: relative; width: {width}px; height: {height}px; font-family: "{font}", sans-serif; }}
      #background {{ position: absolute; inset: 0; background: {bg}; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{total}" data-width="{width}" data-height="{height}">
      <div id="background"></div>
{chr(10).join(hosts)}
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="{total}" data-track-index="5" data-track-kind="captions" data-width="{width}" data-height="{height}"></div>
{chr(10).join(audio)}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
''', encoding="utf-8")
    if tl.get("provisional"):
        print("warning: timeline.json is provisional (from estimate). Do not render this build.", file=sys.stderr)
    print(f"index.html with {len(hosts)} scenes, {len(groups)} caption groups and {n} sound effects; {total} s")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("step", choices=["voice", "estimate", "words", "build"])
    ap.add_argument("project", nargs="?", default=".")
    ap.add_argument("--force", action="append", default=[], metavar="SCENE_ID",
                    help="voice: record this scene again even if its text did not change (repeat for more)")
    args = ap.parse_args()
    project = Path(args.project).resolve()
    if args.step == "voice":
        cmd_voice(project, tuple(args.force))
    else:
        {"estimate": cmd_estimate, "words": cmd_words, "build": cmd_build}[args.step](project)


if __name__ == "__main__":
    main()

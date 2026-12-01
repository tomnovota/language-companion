"""Builds GROUP_7_MILESTONE_3_DEMO.mp4 from the clips in ../media and the narration in voice/.

Usage (from the repo root):
    set -a; . src/.env.local; set +a; python3 milestone3/video/build/voice.py   # narration, once
    python3 milestone3/video/build/build.py                                      # the video

Every shot is a stretch of real footage (or a title card). Its length follows its narration: the
footage is sped up to fit (the speed is shown in a corner whenever it is 1.4x or more), slowed
down a little, or held on a still frame. Nothing in the footage is changed.
"""
import hashlib, json, math, re, subprocess, sys, shutil
from functools import lru_cache
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
MEDIA = HERE.parent / "media"
VOICE = HERE / "voice_trim"
WORK = HERE / "work"
FONTS = HERE / "fonts"
# Pavel's builds: every run gets its own file (date + time), so versions can be compared.
OUT_DIR = HERE.parent / "videa_pavel"
STAMP = datetime.now().strftime("%m%d-%H%M")

W, H, FPS = 1080, 1920, 30
# The phone frame is as large as possible: only the section label above it, the caption band below it.
FRAME_TOP, FRAME_H = 125, 1565
CAPTION_Y = (FRAME_TOP + FRAME_H + H) // 2  # narration captions: centred in the band below the phone
STILL_W = round(FRAME_H * 864 / 1468 / 2) * 2  # images in the phone frame: as wide as the app recordings
BG_TOP, BG_BOTTOM = (240, 244, 239), (220, 232, 224)
KEEP_IN, KEEP_OUT = 0.03, 0.12          # silence kept at the start and end of each voice clip (fades, no click)
# silence before, between and after the lines of one shot; the kept silence counts towards it
LEAD, GAP, TAIL = 0.30 - KEEP_IN, 0.30 - KEEP_IN - KEEP_OUT, 0.45 - KEEP_OUT

sys.path.insert(0, str(HERE))
from narration import LINES

# ------------------------------------------------------------------------------------------ timeline
# kind "clip": footage. segs: (start, end) in the source; hold: source time of the still frame used
# when the narration is longer than the footage (default: the last frame). min_speed: how far the
# footage may be slowed down before it is held instead. dur: the shot's least length.
# ai_wait: (source start, source end, text) of a wait for the AI; only these sped-up stretches get a speed tag.
# kind "card": a title card. kind "still": an image in the phone frame. kind "photo": full screen.
SHOTS = [
    # 1. The problem
    dict(section="THE PROBLEM", kind="clip", src="intro.mp4", segs=[(0, 5.2)], lines=["intro1"], ambient=True),
    dict(kind="clip", src="intro.mp4", segs=[(5.2, 9.4)], lines=["intro2"], ambient=True),
    # 2. What people use today
    dict(section="TODAY: GEMINI", kind="clip", src="gemini.mp4", segs=[(0, 15)], lines=["gem1"]),
    dict(kind="clip", src="gemini.mp4", segs=[(15, 36)], lines=["gem2"]),
    dict(kind="clip", src="gemini.mp4", segs=[(36, 64)], lines=["gem3"]),
    dict(section="TODAY: GOOGLE TRANSLATE", kind="clip", src="google translate.mp4", segs=[(0.3, 12)], lines=["gt1"]),
    dict(kind="clip", src="google translate.mp4", segs=[(12, 19.2)], lines=["gt2"]),   # stop before the notification shade
    dict(section=" ", kind="card", lines=["gap"], title="Help here.\nLearning elsewhere.", sub="Two apps, and neither knows you."),
    # 3. The solution
    dict(section="THE SOLUTION", kind="card", lines=["sol"], title="Language Companion", sub="Help now, *ready* for next time."),
    dict(section="1 · YOUR PROFILE", kind="clip", src="settings.mp4", segs=[(0, 6)], lines=["set1"]),
    dict(kind="clip", src="settings.mp4", segs=[(6, 12)], lines=["set2"]),
    dict(kind="clip", src="settings.mp4", segs=[(27, 37)], lines=["set3"]),
    # 4. Demo: the menu
    dict(section="2 · TRANSLATE A MENU", kind="clip", src="translate.mp4", segs=[(0, 15.3)], lines=["tr1"]),
    dict(kind="clip", src="translate.mp4", segs=[(15.3, 18.4)], lines=["tr2"], hold=16.4),
    dict(kind="clip", src="translate.mp4", segs=[(18.4, 30)], lines=["tr3"], ai_wait=(18.4, 30, "AI is reading 4 photos")),
    dict(kind="clip", src="translate.mp4", segs=[(30, 37)], lines=["tr4"], min_speed=0.8),
    dict(kind="clip", src="translate.mp4", segs=[(37, 39.8), (43, 48.5)], lines=["tr5"]),
    dict(kind="clip", src="history.mp4", segs=[(6.6, 9.0)], lines=["tips"], hold=8.2),
    dict(kind="clip", src="translate.mp4", segs=[(51, 60)], lines=["fu1"]),
    dict(kind="clip", src="translate.mp4", segs=[(60, 67.5)], lines=["fu2"], ai_wait=(61, 65, "AI is thinking")),
    # 5. Conversate
    dict(section="3 · CONVERSATE", kind="clip", src="conversate.mp4", segs=[(0.5, 14)], lines=["conv1"], ai_wait=(9, 13, "AI is translating")),
    dict(kind="clip", src="conversate.mp4", segs=[(18, 29.5)], lines=["conv2"], ai_wait=(21, 25, "AI is translating")),
    # 6. Saved
    dict(section="4 · SAVED", kind="clip", src="history.mp4", segs=[(9.3, 12)], lines=["his1"], min_speed=0.8),
    dict(kind="clip", src="history.mp4", segs=[(12, 19.5)], lines=["his2"]),
    dict(kind="clip", src="history.mp4", segs=[(24, 29.5)], lines=["his3"]),
    # 7. Learning
    dict(section="5 · LEARN", kind="clip", src="lesson.mp4", segs=[(1.2, 3.4), (10.2, 13.2)], lines=["les1"], hold=2.6),
    dict(kind="clip", src="lesson.mp4", segs=[(13.2, 16.8)], lines=["les2"], hold=15.5),
    dict(kind="clip", src="lesson.mp4", segs=[(26, 56)], lines=["les3"], dur=3.8),
    dict(kind="clip", src="lesson.mp4", segs=[(58, 76)], lines=["les4"]),
    dict(kind="clip", src="lesson.mp4", segs=[(84, 91.6)], lines=["les5"]),
    dict(kind="clip", src="lesson.mp4", segs=[(118, 147)], lines=["les6"], dur=5.3),
    dict(kind="clip", src="lesson.mp4", segs=[(151, 164.5)], lines=["les7"]),
    # 8. Closing: the contributions
    dict(section="No prompt needed", big=True, kind="still", src="end_photo.jpg", lines=["end1"], dur=3.0),
    dict(section="Personalised translation", big=True, kind="still", src="end_settings.jpg", lines=["end2"], dur=3.2),
    dict(section="Clear results + follow-up", big=True, kind="clip", src="translate.mp4", segs=[(66.4, 66.5)], lines=["end3"], hold=66.4),
    dict(section="Lessons from your own day", big=True, kind="still", src="end_lesson.jpg", lines=["end4"], dur=3.0),
    dict(section="Steered, transparent AI", big=True, kind="still", src="memory_1.jpg", crop=(1220, 2082, 0, 308), lines=["end5"]),
    dict(kind="photo", src="end_food.jpg", lines=["end6"], title="Language Companion", sub="Help now, *ready* for next time.", dur=6.5, last=True),
]

# ---------------------------------------------------------------------------------------- helpers
def run(cmd):
    # stdin=DEVNULL: ffmpeg otherwise takes over the terminal (it listens for "q"), and with several
    # running in parallel the terminal is left without echo after the build.
    result = subprocess.run(cmd, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    if result.returncode != 0:
        sys.exit(f"FAILED: {' '.join(map(str, cmd))}\n{result.stderr[-3000:]}")
    return result.stdout


def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)]).strip())


def hexrgb(rgb):
    return "0x%02x%02x%02x" % rgb


# The app's screen recordings have black bands above and below the screen (found with cropdetect).
CROP = {name: (864, 1468, 0, 226) for name in ("intro.mp4", "conversate.mp4", "history.mp4", "lesson.mp4", "settings.mp4", "translate.mp4")}


def crop_filter(src):
    c = CROP.get(src)
    return f"crop={c[0]}:{c[1]}:{c[2]}:{c[3]}," if c else ""


def frame_size(src):
    """The size of a source in the phone frame: as high as the frame, its own aspect ratio."""
    if src in CROP:
        w, h = CROP[src][:2]
    else:
        probe = json.loads(run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", str(MEDIA / src)]))
        w, h = probe["streams"][0]["width"], probe["streams"][0]["height"]
    fw = round(FRAME_H * w / h / 2) * 2
    return min(fw, 960), FRAME_H


def background(size=None):
    """The backdrop (soft green gradient) with the drop shadow of a phone frame of `size`; cached as PNG."""
    # FRAME_TOP is in the name: the cached shadow must move when the phone frame moves.
    name = WORK / (f"bg_{size[0]}x{size[1]}_{FRAME_TOP}.png" if size else "bg.png")
    if name.exists():
        return name
    grad = "geq=r='{0}+({1}-{0})*Y/H':g='{2}+({3}-{2})*Y/H':b='{4}+({5}-{4})*Y/H'".format(BG_TOP[0], BG_BOTTOM[0], BG_TOP[1], BG_BOTTOM[1], BG_TOP[2], BG_BOTTOM[2])
    if not size:
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=black:s={W}x{H}", "-vf", grad + ",format=rgb24", "-frames:v", "1", str(name)])
        return name
    fw, fh = size
    x, y = (W - fw) // 2, FRAME_TOP
    pad = 80
    shadow = (f"color=black@0:s={fw + 2 * pad}x{fh + 2 * pad},format=rgba,"
              f"drawbox=x={pad}:y={pad}:w={fw}:h={fh}:color=0x25312d@0.30:t=fill,boxblur=28:2")
    run(["ffmpeg", "-v", "error", "-y", "-i", str(background()), "-f", "lavfi", "-i", shadow, "-filter_complex",
         f"[0][1]overlay={x - pad}:{y - pad + 22}:format=auto,format=rgb24", "-frames:v", "1", str(name)])
    return name


def mask(size):
    """Rounded corners for a frame of `size`, as a grey mask (white = shown)."""
    fw, fh = size
    name = WORK / f"mask_{fw}x{fh}.png"
    if not name.exists():
        r = 44
        expr = f"255*clip({r}-hypot(X-clip(X\\,{r}\\,W-1-{r})\\,Y-clip(Y\\,{r}\\,H-1-{r}))+0.5\\,0\\,1)"
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=black:s={fw}x{fh}", "-vf", f"format=gray,geq=lum='{expr}'", "-frames:v", "1", str(name)])
    return name


def shade():
    """A dark fade over the bottom third of the closing photo, so the white title reads without greying the photo."""
    name = WORK / "shade.png"
    if not name.exists():
        a = "255*0.72*pow(clip((Y-1180)/700\\,0\\,1)\\,1.4)"
        run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=black:s={W}x{H}", "-vf", f"format=rgba,geq=r=0:g=0:b=0:a='{a}'", "-frames:v", "1", str(name)])
    return name


# ------------------------------------------------------------------------------------------ timing
def plan():
    """Durations of the narration, of each shot and the speed of its footage."""
    VOICE.mkdir(exist_ok=True)
    # The TTS files start and end with silence; the pauses are set here instead (LEAD, GAP, TAIL).
    # A hard cut at -45 dB lands in the middle of the voice's decay and clicks, so a little of the
    # silence is kept (KEEP_IN / KEEP_OUT) and both ends fade to zero. Reversed: the second pass trims the end.
    head = f"silenceremove=start_periods=1:start_threshold=-45dB:start_silence={KEEP_IN},afade=t=in:d=0.01"
    tail = f"silenceremove=start_periods=1:start_threshold=-45dB:start_silence={KEEP_OUT},afade=t=in:d={KEEP_OUT}"
    chain = f"{head},areverse,{tail},areverse,aresample=48000"
    stamp = VOICE / ".filter"
    fresh = stamp.exists() and stamp.read_text() == chain
    for name in LINES:
        raw, trimmed = HERE / "voice" / f"{name}.wav", VOICE / f"{name}.wav"
        if not fresh or not trimmed.exists() or trimmed.stat().st_mtime < raw.stat().st_mtime:
            run(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", chain, "-ac", "1", str(trimmed)])
    stamp.write_text(chain)
    voice = {name: duration(VOICE / f"{name}.wav") for name in LINES}
    t = 0.0
    for shot in SHOTS:
        talk = sum(voice[n] for n in shot["lines"]) + GAP * (len(shot["lines"]) - 1)
        need = max(LEAD + talk + TAIL, shot.get("dur", 0))
        shot["voice"] = [(n, voice[n]) for n in shot["lines"]]
        if shot["kind"] == "clip":
            src_len = sum(b - a for a, b in shot["segs"])
            speed = src_len / need
            if speed < 1:
                speed = max(speed, shot.get("min_speed", 1.0))
            shot["speed"] = speed
            shot["len"] = max(need, src_len / speed)
        else:
            shot["len"] = need
        shot["start"] = t
        t += shot["len"]
    return t


# ---------------------------------------------------------------------------------------- rendering
def render(index, shot):
    out = WORK / f"shot_{index:02d}.mp4"
    total = shot["len"]
    fade = []
    if shot.get("section") or index == 0:
        fade.append(f"fade=t=in:st=0:d=0.25:color={hexrgb(BG_TOP)}")
    nxt = SHOTS[index + 1] if index + 1 < len(SHOTS) else None
    if nxt is None or nxt.get("section") or nxt["kind"] in ("card", "photo"):
        fade.append(f"fade=t=out:st={total - (0.8 if nxt is None else 0.25):.3f}:d={0.8 if nxt is None else 0.25}:color={hexrgb(BG_TOP) if nxt else '0x000000'}")
    tail = ("," + ",".join(fade)) if fade else ""
    enc = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS), "-an", "-t", f"{total:.3f}", str(out)]

    if shot["kind"] == "clip":
        size = frame_size(shot["src"])
        speed = shot["speed"]
        hold_at = shot.get("hold")
        # The extra time is held on one still frame: at `hold` (inside a segment) or at the very end.
        segs = []
        for a, b in shot["segs"]:
            if hold_at is not None and a < hold_at < b:
                segs += [(a, hold_at, True), (hold_at, b, False)]
            elif hold_at is not None and hold_at == a:
                segs.append((a, b, "start"))
            else:
                segs.append((a, b, False))
        if hold_at is None:
            segs[-1] = (segs[-1][0], segs[-1][1], True)
        moving = sum(b - a for a, b, _ in segs) / speed
        extra = max(0.0, total - moving)
        parts, chains = [], []
        for i, (a, b, hold) in enumerate(segs):
            chain = f"[1:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{speed:.5f},fps={FPS},{crop_filter(shot["src"])}scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,crop={size[0]}:{size[1]},setsar=1"
            if hold == "start":
                chain += f",tpad=start_mode=clone:start_duration={extra:.3f}"
            elif hold:
                chain += f",tpad=stop_mode=clone:stop_duration={extra:.3f}"
            chains.append(chain + f"[s{i}]")
            parts.append(f"[s{i}]")
        graph = ";".join(chains) + f";{''.join(parts)}concat=n={len(parts)}:v=1:a=0[clip];"
        graph += f"[clip][2:v]alphamerge[rounded];[0:v][rounded]overlay={(W - size[0]) // 2}:{FRAME_TOP}:shortest=0:eof_action=repeat,format=yuv420p{tail}[v]"
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background(size)), "-i", str(MEDIA / shot["src"]), "-loop", "1", "-i", str(mask(size)),
             "-filter_complex", graph, "-map", "[v]", *enc])
    elif shot["kind"] == "still":
        size = (STILL_W, FRAME_H)
        pre = "crop={0}:{1}:{2}:{3},".format(*shot["crop"]) if shot.get("crop") else ""
        graph = (f"[1:v]{pre}scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,crop={size[0]}:{size[1]},setsar=1,"
                 f"scale=iw*1.0:-1[img];[img][2:v]alphamerge[rounded];[0:v][rounded]overlay={(W - size[0]) // 2}:{FRAME_TOP},format=yuv420p{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background(size)), "-loop", "1", "-i", str(MEDIA / shot["src"]), "-loop", "1", "-i", str(mask(size)),
             "-filter_complex", graph, "-map", "[v]", *enc])
    elif shot["kind"] == "photo":
        frames = int(total * FPS) + 1
        graph = (f"[0:v]scale=-2:3840,crop=2160:3840,zoompan=z='1+0.07*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS},"
                 f"format=rgba[p];[p][1:v]overlay=0:0,format=yuv420p{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", "-i", str(MEDIA / shot["src"]), "-loop", "1", "-i", str(shade()), "-filter_complex", graph, "-map", "[v]", *enc])
    else:  # card
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background()), "-vf", f"format=yuv420p{tail}", *enc])
    return out


# ------------------------------------------------------------------------------------------ captions
def ass_time(t):
    t = max(t, 0)
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


WORDS = HERE / "words"      # word timings of the narration, made by align.py (Whisper)
UNALIGNED = set()           # lines whose captions fall back to an estimate
CAPTION_EARLY = 0.06        # captions run this much ahead of the voice: a word that lights up late feels slow
SMOOTH = 0.5                # 0 = fill exactly as spoken (jerky), 1 = steady pace through the chunk


def file_hash(path):
    return hashlib.sha1(path.read_bytes()).hexdigest()[:12]


def word_times(name, length):
    """(start, end) in seconds of every word of LINES[name] in its trimmed voice clip. Measured by
    align.py when available; otherwise estimated from the length of the words."""
    words = LINES[name].split()
    path = WORDS / f"{name}.json"
    if path.exists():
        data = json.loads(path.read_text())
        if data["text"] == LINES[name] and data["wav"] == file_hash(VOICE / f"{name}.wav"):
            return data["times"]
    UNALIGNED.add(name)
    total = sum(len(w) + 1 for w in words)
    out, t = [], 0.0
    for w in words:
        d = (len(w) + 1) / total * length
        out.append((t, t + d)); t += d
    return out


def chunks(text, limit=26):
    """Splits a line into caption chunks of about `limit` characters. A chunk never runs across the
    end of a sentence, and the pieces of one sentence are balanced in length (no one-word leftover),
    preferring a break after a comma."""
    out = []
    for sentence in re.split(r"(?<=[.?!])\s+", text.strip()):
        words = sentence.split()
        n = min(len(words), max(1, math.ceil(len(sentence) / limit)))
        out += split_even(words, n)
    return out


# Words a caption line should not end with: they belong to the next word.
GLUE = {"a", "an", "the", "to", "of", "in", "on", "at", "with", "and", "or", "your", "this", "that", "like", "any", "every", "its", "is", "are", "you", "for"}


def split_even(words, n):
    """Splits `words` into `n` pieces as even in length as possible (a comma break counts as better)."""
    target = len(" ".join(words)) / n

    @lru_cache(None)
    def best(i, k):
        """(cost, cut positions) for words[i:] in k pieces."""
        if k == 1:
            return (len(" ".join(words[i:])) - target) ** 2, ()
        options = []
        for j in range(i + 1, len(words) - k + 2):
            last = words[j - 1]
            cost = (len(" ".join(words[i:j])) - target) ** 2 - (40 if last[-1] in ",:;" else 0) + (60 if last.lower() in GLUE else 0)
            rest = best(j, k - 1)
            options.append((cost + rest[0], (j,) + rest[1]))
        return min(options)

    cuts = (0,) + best(0, n)[1] + (len(words),)
    return [words[a:b] for a, b in zip(cuts, cuts[1:])]


# Speed tag: two green fast-forward arrows pulsing in turn and the speed, right in the top right
# corner of the video. No box.
TAG_SIZE, TAG_MARGIN = 74, 22


def speed_tag(length, speed):
    """The .ass text of the speed tag shown for `length` seconds."""
    arrow = "m 0 0 l 32 23 l 0 46"

    def pulse(offset):
        """An arrow going bright and dim every 0.6 s; the second one is half a beat later."""
        ms = int(length * 1000)
        return "".join(f"\\t({c},{c + 300},\\1a&H00&)\\t({c + 300},{c + 600},\\1a&HB0&)" for c in range(offset, ms, 600))

    return (f"{{\\fad(200,200)\\an9\\pos({W - TAG_MARGIN},{TAG_MARGIN})}}"
            f"{{\\p1\\1a&HB0&{pulse(0)}}}{arrow}{{\\p0}}{{\\p1\\1a&HB0&{pulse(300)}}}{arrow}{{\\p0}}"
            f"{{\\1a&H00&}} {speed}")


def italic(text):
    """*word* → Playfair Display italic in green, like the app's headings."""
    parts = text.split("*")
    return "".join(p if i % 2 == 0 else "{\\fnPlayfair Display\\i1\\fscx118\\fscy118\\c&H5B753B&}" + p + "{\\r}" for i, p in enumerate(parts))


def captions(total):
    ink, green, faint, white = "&H002D3125", "&H005B753B", "&H00A0A8A2", "&H00FFFFFF"
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Section,DM Sans,42,{green},{green},&H00000000,&H00000000,1,0,0,0,100,100,4,0,1,0,0,8,40,40,40,1
Style: Big,DM Sans,62,{green},{green},&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,8,40,40,30,1
Style: Caption,DM Sans,70,{ink},{faint},&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,50,50,0,1
Style: Speed,DM Sans,{TAG_SIZE},{green},{green},&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,6,0,0,0,1
Style: Title,DM Sans,86,{ink},{ink},&H00000000,&H00000000,1,0,0,0,100,100,-1,0,1,0,0,5,80,80,0,1
Style: Sub,DM Sans,50,&H005F6A63,&H005F6A63,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1
Style: PhotoTitle,DM Sans,92,{white},{white},&H00000000,&H90000000,1,0,0,0,100,100,-1,0,1,0,3,5,80,80,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    events = []
    section, section_start, section_style = None, 0, "Section"
    for i, shot in enumerate(SHOTS):
        s, e = shot["start"], shot["start"] + shot["len"]
        # The section label stays until the next one.
        if shot.get("section"):
            if section:
                events.append((section_start, s, section_style, section))
            section, section_start, section_style = shot["section"], s, ("Big" if shot.get("big") else "Section")
        if shot["kind"] in ("card", "photo"):
            if section and shot["kind"] == "photo":
                events.append((section_start, s, section_style, section)); section = None
            style_t, style_s = ("PhotoTitle", "Sub") if shot["kind"] == "photo" else ("Title", "Sub")
            sub = italic(shot["sub"]).replace("{\\c&H5B753B&}", "")
            if shot["kind"] == "photo":
                white = "\\c&HFFFFFF&\\bord0\\shad2"
                sub = "{" + white + "}" + italic(shot["sub"]).replace("\\c&H5B753B&", "\\c&HC8EBD5&").replace("{\\r}", "{\\r" + white + "}")
            ty, sy = (1560, 1690) if shot["kind"] == "photo" else (880, 1060)
            events.append((s + 0.15, e, style_t, f"{{\\fad(300,0)\\pos(540,{ty})}}" + shot["title"].replace("\n", "\\N")))
            events.append((s + 0.45, e, style_s, f"{{\\fad(300,0)\\pos(540,{sy})}}" + sub))
        # Speed tag only while the AI is working (a sped-up wait would make the app look faster than it is).
        # Typing, scrolling and walking are sped up without a tag, as in any edit.
        speed = shot.get("speed", 1)
        if shot.get("ai_wait") and speed >= 1.4:
            a, b, text = shot["ai_wait"]
            seg_a = shot["segs"][0][0]
            t0, t1 = s + (a - seg_a) / speed, s + (b - seg_a) / speed
            events.append((t0, min(t1, e), "Speed", speed_tag(t1 - t0, f"{round(speed * 2) / 2:g}×")))
        # Narration captions: one chunk at a time in the band below the phone, each word turning
        # from grey to dark as it is (about) spoken.
        if shot["kind"] in ("card",) or shot.get("last"):
            t = s + LEAD
            for name, length in shot["voice"]:
                t += length + GAP
            continue
        t = s + LEAD
        for name, length in shot["voice"]:
            pieces = chunks(LINES[name])
            times = word_times(name, length)       # (start, end) of every word, from the clip start
            spans, i = [], 0
            for p in pieces:
                spans.append(times[i:i + len(p)]); i += len(p)
            for j, (p, tm) in enumerate(zip(pieces, spans)):
                # One continuous fill (\\kf) through the chunk, no stops between words. Each word's share
                # of the time is a blend of when it is really spoken (Whisper) and an even pace by letters
                # (SMOOTH): purely measured times make the fill crawl through pauses and then jump.
                span = tm[-1][1] - tm[0][0]
                letters = sum(len(w) + 1 for w in p)
                k = ""
                for n, w in enumerate(p):
                    measured = (tm[n + 1][0] if n + 1 < len(p) else tm[n][1]) - tm[n][0]
                    even = (len(w) + 1) / letters * span
                    share = SMOOTH * even + (1 - SMOOTH) * measured
                    k += "{\\kf%d}%s%s" % (max(1, round(share * 100)), w, " " if n + 1 < len(p) else "")
                # A chunk shows from its first word until the next chunk's first word (no overlap);
                # the last chunk of a line stays a moment into the pause before the next line.
                start = t + tm[0][0] - CAPTION_EARLY
                end = t + spans[j + 1][0][0] - CAPTION_EARLY if j + 1 < len(pieces) else t + length + min(0.12, GAP)
                events.append((start, end, "Caption", f"{{\\an5\\pos(540,{CAPTION_Y})}}" + k))
            t += length + GAP
    if section:
        events.append((section_start, total, section_style, section))
    lines = [f"Dialogue: 0,{ass_time(a)},{ass_time(b)},{style},,0,0,0,,{text}" for a, b, style, text in events]
    path = WORK / "captions.ass"
    path.write_text(head + "\n".join(lines) + "\n", encoding="utf-8")
    return path


# ---------------------------------------------------------------------------------------------- audio
def audio(total):
    """The narration lines at their times, plus the street sound of the intro, quietly."""
    inputs, filters, labels = [], [], []
    k = 0
    for shot in SHOTS:
        t = shot["start"] + LEAD
        for name, length in shot["voice"]:
            inputs += ["-i", str(VOICE / f"{name}.wav")]
            filters.append(f"[{k}:a]aresample=48000,adelay={int(t * 1000)}:all=1[a{k}]")
            labels.append(f"[a{k}]")
            k += 1
            t += length + GAP
    voice_mix = f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:dropout_transition=0,apad=whole_dur={total:.3f},loudnorm=I=-16:TP=-1.5:LRA=7[voice]"
    # Ambient sound of the intro clips, at the clips' own speed.
    amb = []
    for shot in SHOTS:
        if shot.get("ambient"):
            a, b = shot["segs"][0]
            inputs += ["-i", str(MEDIA / shot["src"])]
            sp = shot["speed"]
            tempo = f"atempo={sp:.4f}" if 0.5 <= sp <= 2 else (f"atempo=2,atempo={sp / 2:.4f}" if sp <= 4 else "anull")
            filters.append(f"[{k}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,{tempo},aresample=48000,volume=0.18,apad=pad_dur={max(0, shot['len'] - (b - a) / sp):.3f},atrim=0:{shot['len']:.3f},adelay={int(shot['start'] * 1000)}:all=1[m{k}]")
            amb.append(f"[m{k}]")
            k += 1
    if amb:
        filters.append(f"{''.join(amb)}amix=inputs={len(amb)}:normalize=0,afade=t=out:st={SHOTS[1]['start'] + SHOTS[1]['len'] - 1.2:.3f}:d=1.2,apad=whole_dur={total:.3f}[amb]")
        filters.append(voice_mix)
        filters.append("[voice][amb]amix=inputs=2:normalize=0:duration=first[out]")
    else:
        filters.append(voice_mix.replace("[voice]", "[out]"))
    path = WORK / "audio.wav"
    run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(filters), "-map", "[out]", "-t", f"{total:.3f}", "-ac", "2", "-ar", "48000", str(path)])
    return path


# ------------------------------------------------------------------------------------------------ main
def main(start=None, end=None):
    """start, end: render only the shots that overlap this stretch of the video, in seconds
    (quick test, see test.py). Without them: the whole video."""
    WORK.mkdir(exist_ok=True)
    OUT_DIR.mkdir(exist_ok=True)
    full = plan()
    print(f"Planned length: {full:.1f} s")
    picked = list(enumerate(SHOTS))      # (index, shot): the index decides the fades and the file name
    offset, total = 0.0, full
    test = start is not None or end is not None
    if test:
        a, b = start or 0, end or full
        picked = [(i, shot) for i, shot in picked if shot["start"] < b and shot["start"] + shot["len"] > a]
        offset = picked[0][1]["start"]
        total = picked[-1][1]["start"] + picked[-1][1]["len"] - offset
        print(f"TEST: shots {picked[0][0]:02d}-{picked[-1][0]:02d}, video {offset:.1f}-{offset + total:.1f} s ({total:.1f} s)")
    name = f"test_{STAMP}_{offset:.0f}-{offset + total:.0f}s.mp4" if test else f"GROUP_7_MILESTONE_3_DEMO_pavel_{STAMP}.mp4"
    out = OUT_DIR / name
    background()
    for _, shot in picked:
        if shot["kind"] == "clip":
            background(frame_size(shot["src"])); mask(frame_size(shot["src"]))
        if shot["kind"] == "still":
            background((STILL_W, FRAME_H)); mask((STILL_W, FRAME_H))
    with ThreadPoolExecutor(6) as pool:
        files = list(pool.map(lambda item: render(*item), picked))
    (WORK / "list.txt").write_text("".join(f"file '{f.name}'\n" for f in files))
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(WORK / "list.txt"), "-c", "copy", str(WORK / "video.mp4")])
    # Captions and sound are made for the whole video (fast) and cut to the tested stretch below.
    subs = captions(full)
    print(f"Layout: phone frame y={FRAME_TOP}..{FRAME_TOP + FRAME_H} (height {FRAME_H}), captions centred at y={CAPTION_Y}, DM Sans Bold 70, grey -> dark word by word, no overlap")
    for _, shot in picked:
        if shot.get("ai_wait"):
            a, b, text = shot["ai_wait"]
            t0 = shot["start"] + (a - shot["segs"][0][0]) / shot["speed"]
            print(f"Speed tag (top right corner, arrows + speed) at {t0:5.1f}s for {(b - a) / shot['speed']:.1f}s: {round(shot['speed'] * 2) / 2:g}× speed · {text}")
    if UNALIGNED:
        print(f"Captions: word timing ESTIMATED for {len(UNALIGNED)} lines (run align.py): {', '.join(sorted(UNALIGNED))}")
    else:
        print(f"Captions: word timing measured (Whisper) for all {len(LINES)} lines")
    sound = audio(full)
    # The subtitles filter resolves the .ass path relative to the working directory. For a test of a
    # later stretch the frames are shifted to their real time for the captions, then back to 0.
    subtitles = f"subtitles=captions.ass:fontsdir={FONTS}"
    vf = f"setpts=PTS+{offset:.3f}/TB,{subtitles},setpts=PTS-STARTPTS" if offset else subtitles
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "video.mp4", "-ss", f"{offset:.3f}", "-t", f"{total:.3f}", "-i", "audio.wav",
                    "-vf", vf, "-map", "0:v", "-map", "1:a",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", str(FPS),
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-shortest", str(out)], cwd=WORK, check=True, stdin=subprocess.DEVNULL)
    print(f"Wrote {out} ({duration(out):.1f} s)")
    for i, shot in picked:
        print(f"{i:02d} {shot['start']:6.1f}s  {shot['len']:5.1f}s  {shot['kind']:5} {shot.get('src', ''):22} speed {shot.get('speed', 1):.2f}  {','.join(shot['lines'])}")


if __name__ == "__main__":
    main()

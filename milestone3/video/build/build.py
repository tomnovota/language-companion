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
OUT_DIR = HERE.parent / "pavel_videos"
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
# kind "apps": three separate app icons (translate, chatbot, learning) that merge into the logo shot after it.
# kind "outro": the previous still's phone frame closes back into the app icon, with the name (the last shot).
# kind "logo": the app icon pops in with the name, then opens into the phone frame of the next shot.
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
    dict(section=" ", kind="apps", lines=["gap"]),   # three separate apps, merging into the logo
    # 3. The solution
    dict(section="THE SOLUTION", kind="logo", lines=["sol"], title="Language Companion", sub="Help now, *ready* for next time."),
    dict(section="1 · YOUR PROFILE", kind="clip", src="settings.mp4", segs=[(0, 6)], lines=["set1"]),
    dict(kind="clip", src="settings.mp4", segs=[(6, 12)], lines=["set2"]),
    dict(kind="clip", src="settings.mp4", segs=[(27, 37)], lines=["set3"]),
    # 4. Demo: the menu
    dict(section="2 · TRANSLATE A MENU", kind="clip", src="translate.mp4", segs=[(0, 15.3)], lines=["tr1"]),
    dict(kind="clip", src="translate.mp4", segs=[(15.3, 18.4)], lines=["tr2"], hold=16.4),
    dict(kind="clip", src="translate.mp4", segs=[(18.4, 30)], lines=["tr3"]),
    dict(kind="clip", src="translate.mp4", segs=[(30, 37)], lines=["tr4"], min_speed=0.8),
    dict(kind="clip", src="translate.mp4", segs=[(37, 39.8), (43, 48.5)], lines=["tr5"]),
    dict(kind="clip", src="history.mp4", segs=[(6.6, 9.0)], lines=["tips"], hold=8.2),
    dict(kind="clip", src="translate.mp4", segs=[(51, 60)], lines=["fu1"]),
    dict(kind="clip", src="translate.mp4", segs=[(60, 67.5)], lines=["fu2"]),
    # 5. Conversate
    dict(section="3 · CONVERSATE", kind="clip", src="conversate.mp4", segs=[(0.5, 14)], lines=["conv1"]),
    dict(kind="clip", src="conversate.mp4", segs=[(18, 29.5)], lines=["conv2"]),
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
    dict(kind="outro", lines=["end6"], title="Language Companion", sub="Help now, *ready* for next time.", dur=6.0, last=True),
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
        if shot["kind"] == "logo":
            need += LOGO_EXPAND + LOGO_REVEAL
        if shot["kind"] == "apps":
            need += APPS_MERGE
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
    prev = SHOTS[index - 1] if index > 0 else None
    nxt = SHOTS[index + 1] if index + 1 < len(SHOTS) else None
    # Apps → logo → the app opening → the next shot, and the last still → the outro, run on without fades.
    seamless_in = prev is not None and prev["kind"] in ("logo", "apps")
    seamless_out = shot["kind"] in ("logo", "apps") or (nxt is not None and nxt["kind"] == "outro")
    if (shot.get("section") or index == 0) and not seamless_in:
        fade.append(f"fade=t=in:st=0:d=0.25:color={hexrgb(BG_TOP)}")
    if not seamless_out and (nxt is None or nxt.get("section") or nxt["kind"] in ("card", "photo", "logo", "apps")):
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
    elif shot["kind"] == "logo":
        # The backdrop, and for the last LOGO_REVEAL seconds the next shot's first frame in the phone
        # frame: the icon (drawn in the captions) grows over it and then fades away to reveal it.
        nxt = SHOTS[index + 1]
        size, a = frame_size(nxt["src"]), nxt["segs"][0][0]
        reveal_at = total - LOGO_REVEAL
        graph = (f"[2:v]trim=start={a}:duration=0.2,setpts=PTS-STARTPTS,{crop_filter(nxt['src'])}scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,"
                 f"crop={size[0]}:{size[1]},setsar=1,fps={FPS},tpad=stop_mode=clone:stop_duration={LOGO_REVEAL + 1}[f];"
                 f"[f][3:v]alphamerge[r];[1:v][r]overlay={(W - size[0]) // 2}:{FRAME_TOP}:shortest=1[scr];"
                 f"[0:v]fps={FPS},trim=duration={reveal_at:.3f},format=yuv420p,setsar=1[p1];"
                 f"[scr]fps={FPS},trim=duration={LOGO_REVEAL:.3f},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[p2];"
                 f"[p1][p2]concat=n=2:v=1:a=0,format=yuv420p{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background()),
             "-loop", "1", "-t", f"{LOGO_REVEAL + 1:.3f}", "-i", str(background(size)), "-i", str(MEDIA / nxt["src"]),
             "-loop", "1", "-i", str(mask(size)), "-filter_complex", graph, "-map", "[v]", *enc])
    elif shot["kind"] == "outro" and SHOTS[index - 1]["kind"] == "still":
        # The previous still in its phone frame for OUTRO_COVER seconds (the green frame of the closing
        # app, drawn in the captions, fades in over it), then the plain backdrop.
        prev = SHOTS[index - 1]
        size = (STILL_W, FRAME_H)
        pre = "crop={0}:{1}:{2}:{3},".format(*prev["crop"]) if prev.get("crop") else ""
        graph = (f"[2:v]{pre}scale={size[0]}:{size[1]}:force_original_aspect_ratio=increase,crop={size[0]}:{size[1]},setsar=1[img];"
                 f"[img][3:v]alphamerge[r];[1:v][r]overlay={(W - size[0]) // 2}:{FRAME_TOP},fps={FPS},trim=duration={OUTRO_COVER:.3f},format=yuv420p,setsar=1[p1];"
                 f"[0:v]fps={FPS},trim=duration={total - OUTRO_COVER:.3f},format=yuv420p,setsar=1[p2];"
                 f"[p1][p2]concat=n=2:v=1:a=0,format=yuv420p{tail}[v]")
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background()),
             "-loop", "1", "-t", f"{OUTRO_COVER + 1:.3f}", "-i", str(background(size)), "-loop", "1", "-i", str(MEDIA / prev["src"]),
             "-loop", "1", "-i", str(mask(size)), "-filter_complex", graph, "-map", "[v]", *enc])
    else:  # card, apps (drawn in the captions), outro without a still before it
        run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-t", f"{total:.3f}", "-i", str(background()), "-vf", f"format=yuv420p{tail}", *enc])
    return out


# ------------------------------------------------------------------------------------------ captions
def ass_time(t):
    t = max(t, 0)
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


WORDS = HERE / "words"      # word timings of the narration, made by align.py (Whisper)
UNALIGNED = set()           # lines whose captions fall back to an estimate
CAPTION_EARLY = 0.06        # captions run this much ahead of the voice: a word that lights up late feels slow
SMOOTH = 0.65               # 0 = fill exactly as spoken (jerky), 1 = steady pace through the chunk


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


TAG_MIN = 1.4                # footage sped up this much or more gets the tag
TAG_BRIGHT, TAG_DIM = 0x00, 0xB0     # alpha of an arrow (00 = opaque)


def tagged(n):
    """Whether shot n gets the speed tag."""
    return 0 <= n < len(SHOTS) and SHOTS[n]["kind"] == "clip" and SHOTS[n].get("speed", 1) >= TAG_MIN


def speed_tag(s, e, speed, fade_in=True, fade_out=True):
    """The .ass text of the speed tag from s to e. The arrows pulse on one clock for the whole video,
    so the beat does not restart when the next sped-up shot follows straight on."""
    arrow = "m 0 0 l 32 23 l 0 46"

    def pulse(offset):
        """An arrow going bright and dim every 0.6 s; the second one is half a beat later."""
        start, length = round(s * 1000), round((e - s) * 1000)
        pos = (start - offset) % 600
        up = pos < 300                                       # in the dim → bright half of its beat
        frac = (pos % 300) / 300
        a0 = round(TAG_DIM + (TAG_BRIGHT - TAG_DIM) * frac) if up else round(TAG_BRIGHT + (TAG_DIM - TAG_BRIGHT) * frac)
        t, target = 300 - pos % 300, TAG_BRIGHT if up else TAG_DIM
        tags = f"\\1a&H{a0:02X}&\\t(0,{t},\\1a&H{target:02X}&)"
        while t < length:
            target = TAG_DIM if target == TAG_BRIGHT else TAG_BRIGHT
            tags += f"\\t({t},{t + 300},\\1a&H{target:02X}&)"
            t += 300
        return tags

    fade = f"\\fad({200 if fade_in else 0},{200 if fade_out else 0})"
    return (f"{{{fade}\\an9\\pos({W - TAG_MARGIN},{TAG_MARGIN})}}"
            f"{{\\p1{pulse(0)}}}{arrow}{{\\p0}}{{\\p1{pulse(300)}}}{arrow}{{\\p0}}"
            f"{{\\1a&H00&}} {speed}")


# ------------------------------------------------------------------------------------------ logo
# The app icon (as in src/app/appIcon.tsx): a green rounded square with a light speech bubble holding
# a green and an orange line. It pops in, holds while the name shows, then grows into the phone frame
# of the next shot (the app "opens") and fades to reveal that shot's first frame.
LOGO_S, LOGO_CY = 300, 760                  # icon size and centre height on the 1080x1920 canvas
LOGO_POP, LOGO_EXPAND, LOGO_REVEAL = 0.55, 0.6, 0.3
ICON_GREEN, ICON_PAPER, ICON_ORANGE = "&H5B753B&", "&HF3F8F8&", "&H5EB3F4&"   # #3b755b, #f8f8f3, #f4b35e (BGR)


def rrect(x, y, w, h, r):
    """A rounded rectangle as an .ass drawing path (absolute coordinates)."""
    r = min(r, w / 2, h / 2)
    k = r * 0.552
    f = lambda *v: " ".join(f"{n:.1f}" for n in v)
    return (f"m {f(x + r, y)} l {f(x + w - r, y)} b {f(x + w - r + k, y, x + w, y + r - k, x + w, y + r)} "
            f"l {f(x + w, y + h - r)} b {f(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)} "
            f"l {f(x + r, y + h)} b {f(x + r - k, y + h, x, y + h - r + k, x, y + h - r)} "
            f"l {f(x, y + r)} b {f(x, y + r - k, x + r - k, y, x + r, y)}")


def bubble(cx, cy, s):
    """The speech bubble of an icon of size s centred at cx, cy: (colour, path) pairs."""
    bx, by, bw, bh = cx - 0.28 * s, cy - 0.21 * s, 0.56 * s, 0.42 * s
    tx, ty, d = bx + 0.15 * s, by + bh - 0.005 * s, 0.0707 * s       # the tail: a square turned 45°
    tail = f"m {tx:.1f} {ty - d:.1f} l {tx + d:.1f} {ty:.1f} l {tx:.1f} {ty + d:.1f} l {tx - d:.1f} {ty:.1f}"
    lx, lw = bx + 0.08 * s, 0.40 * s
    return [(ICON_PAPER, rrect(bx, by, bw, bh, 0.1 * s) + " " + tail),
            (ICON_GREEN, rrect(lx, cy - 0.09 * s, lw, 0.06 * s, 0.03 * s)),
            (ICON_ORANGE, rrect(lx, cy + 0.03 * s, lw * 0.62, 0.06 * s, 0.03 * s))]


def ease_out_back(p):
    c = 1.70158
    return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2


def ease_in_out(p):
    return 4 * p ** 3 if p < 0.5 else 1 - (-2 * p + 2) ** 3 / 2


def frame_slots(s, e):
    """(time, slot start, slot end) of every video frame from s to e: an animation drawn frame by frame."""
    for k in range(math.ceil(s * FPS), math.floor((e - 1e-6) * FPS) + 1):
        yield k / FPS, max(s, (k - 0.5) / FPS), min(e, (k + 0.5) / FPS)


def drawing(a, b, colour, alpha, path):
    """An .ass event drawing `path` (absolute coordinates) in `colour` at opacity `alpha` (0..1)."""
    return (a, b, "Logo", f"{{\\an7\\pos(0,0)\\p1\\1c{colour}\\1a&H{round((1 - alpha) * 255):02X}&}}{path}")


def opening_parts(p, alpha, size):
    """The app opening: p = 0 is the icon at the centre, p = 1 the green phone frame of `size`.
    The bubble zooms in and fades in the first half. (colour, alpha, path) triples."""
    fx, fw, fh = (W - size[0]) / 2, size[0], FRAME_H
    mix = lambda u, v: u + (v - u) * p
    x, y = mix(540 - LOGO_S / 2, fx), mix(LOGO_CY - LOGO_S / 2, FRAME_TOP)
    w, h, r = mix(LOGO_S, fw), mix(LOGO_S, fh), mix(0.22 * LOGO_S, 44)
    parts = [(ICON_GREEN, alpha, rrect(x, y, w, h, r))]
    fade_bubble = max(0.0, 1 - p / 0.45)
    if fade_bubble > 0:
        parts += [(c, fade_bubble * alpha, path) for c, path in bubble(x + w / 2, y + h / 2, LOGO_S * (1 + 1.6 * p))]
    return parts


def logo_events(s, e, size):
    """Pop in, hold, then open into the phone frame of `size` and fade to reveal it."""
    open_at, reveal_at = e - LOGO_EXPAND - LOGO_REVEAL, e - LOGO_REVEAL
    events = []
    for t, a, b in frame_slots(s, e):
        parts = []
        if t < open_at:
            p = min(1.0, (t - s) / LOGO_POP)
            sc, alpha = max(0.0, ease_out_back(p)), min(1.0, (t - s) / 0.2)
            size_ = LOGO_S * sc
            if size_ > 1:
                parts.append((ICON_GREEN, alpha, rrect(540 - size_ / 2, LOGO_CY - size_ / 2, size_, size_, 0.22 * size_)))
                parts += [(c, alpha, path) for c, path in bubble(540, LOGO_CY, size_)]
        else:
            p = ease_in_out(min(1.0, (t - open_at) / LOGO_EXPAND))
            alpha = 1.0 if t < reveal_at else max(0.0, 1 - (t - reveal_at) / LOGO_REVEAL)
            parts = opening_parts(p, alpha, size)
        events += [drawing(a, b, *part) for part in parts]
    return events


# The end: the reverse of the opening. The green frame fades in over the last still, closes into the icon.
OUTRO_COVER = 0.3


def outro_events(s, e, size):
    events = []
    for t, a, b in frame_slots(s, e):
        r = t - s
        if r < OUTRO_COVER:
            p, alpha = 1.0, r / OUTRO_COVER
        else:
            p, alpha = 1 - ease_in_out(min(1.0, (r - OUTRO_COVER) / LOGO_EXPAND)), 1.0
        events += [drawing(a, b, *part) for part in opening_parts(p, alpha, size)]
    return events


# ------------------------------------------------------------------------------------------ apps
# "And learning the language? That happens in yet another app.": three app icons (generic, no real
# brands) pop in, Learning on the word "learning"; at the end all three slide to the centre and shrink into the logo that pops in next.
APPS = [("Translate", "&HA56F4A&", "camera"), ("Chatbot", "&H955B6B&", "chat"), ("Learning", "&H3A85C9&", "cap")]   # #4a6fa5 #6b5b95 #c9853a
APPS_T, APPS_GAP, APPS_MERGE = 210, 290, 0.5
WHITE = "&HFFFFFF&"


def circle(cx, cy, r):
    k = r * 0.552
    return (f"m {cx - r:.1f} {cy:.1f} b {cx - r:.1f} {cy - k:.1f} {cx - k:.1f} {cy - r:.1f} {cx:.1f} {cy - r:.1f} "
            f"b {cx + k:.1f} {cy - r:.1f} {cx + r:.1f} {cy - k:.1f} {cx + r:.1f} {cy:.1f} "
            f"b {cx + r:.1f} {cy + k:.1f} {cx + k:.1f} {cy + r:.1f} {cx:.1f} {cy + r:.1f} "
            f"b {cx - k:.1f} {cy + r:.1f} {cx - r:.1f} {cy + k:.1f} {cx - r:.1f} {cy:.1f}")


def glyph(kind, cx, cy, t, tile):
    """A white symbol on a tile of size t: camera, chat bubble or graduation cap. (colour, path) pairs."""
    if kind == "camera":
        return [(WHITE, rrect(cx - .3 * t, cy - .17 * t, .6 * t, .4 * t, .07 * t)),
                (WHITE, rrect(cx - .12 * t, cy - .25 * t, .24 * t, .12 * t, .03 * t)),
                (tile, circle(cx, cy + .03 * t, .12 * t)), (WHITE, circle(cx, cy + .03 * t, .06 * t))]
    if kind == "chat":
        tail = f"m {cx - .17 * t:.1f} {cy + .12 * t:.1f} l {cx - .03 * t:.1f} {cy + .12 * t:.1f} l {cx - .2 * t:.1f} {cy + .28 * t:.1f}"
        return ([(WHITE, rrect(cx - .3 * t, cy - .22 * t, .6 * t, .38 * t, .1 * t) + " " + tail)]
                + [(tile, circle(cx + dx * t, cy - .03 * t, .045 * t)) for dx in (-.14, 0, .14)])
    ccy = cy - .08 * t                                    # the cap: a rhombus on a band, with a tassel

    def rhombus(g):
        return f"m {cx:.1f} {ccy - .16 * t * g:.1f} l {cx + .34 * t * g:.1f} {ccy:.1f} l {cx:.1f} {ccy + .16 * t * g:.1f} l {cx - .34 * t * g:.1f} {ccy:.1f}"
    return [(WHITE, rrect(cx - .2 * t, cy - .04 * t, .4 * t, .2 * t, .06 * t)), (tile, rhombus(1.2)), (WHITE, rhombus(1)),
            (WHITE, rrect(cx + .25 * t, ccy, .03 * t, .22 * t, .015 * t)), (WHITE, circle(cx + .265 * t, ccy + .23 * t, .035 * t))]


def clamp(x):
    return min(1.0, max(0.0, x))


def apps_events(shot):
    s, e = shot["start"], shot["start"] + shot["len"]
    name, length = shot["voice"][0]
    words = [re.sub(r"[^a-z]", "", w.lower()) for w in LINES[name].split()]
    times = word_times(name, length)

    def at(prefix, share):
        """When the first word starting with `prefix` is spoken (or a share of the line)."""
        n = next((n for n, w in enumerate(words) if w.startswith(prefix)), None)
        return s + LEAD + (times[n][0] if n is not None else share * length)

    t_learn = max(s + 0.7, at("learning", 0.1))
    merge = e - APPS_MERGE
    pops = [s + 0.15, s + 0.4, t_learn]
    label_y = LOGO_CY + APPS_T // 2 + 34
    events = []
    for n, (label, _, _) in enumerate(APPS):
        events.append((pops[n] + 0.15, merge, "Label", f"{{\\fad(250,200)\\pos({540 + (n - 1) * APPS_GAP},{label_y})}}{label}"))
    for t, a, b in frame_slots(s, e):
        m = ease_in_out(clamp((t - merge) / APPS_MERGE))
        for n, (_, colour, kind) in enumerate(APPS):
            if t <= pops[n]:
                continue
            p = min(1.0, (t - pops[n]) / 0.45)
            sc, alpha = max(0.0, ease_out_back(p)) * (1 - 0.5 * m), clamp((t - pops[n]) / 0.15) * (1 - m)
            cx = 540 + (n - 1) * APPS_GAP
            cx += (540 - cx) * m
            size_ = APPS_T * sc
            if size_ < 1 or alpha <= 0:
                continue
            events.append(drawing(a, b, colour, alpha, rrect(cx - size_ / 2, LOGO_CY - size_ / 2, size_, size_, 0.22 * size_)))
            events += [drawing(a, b, c, alpha, path) for c, path in glyph(kind, cx, LOGO_CY, size_, colour)]
    return events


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
Style: Label,DM Sans,40,{ink},{ink},&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,8,0,0,0,1
Style: Logo,DM Sans,20,{white},{white},&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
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
        if shot["kind"] == "apps":
            events += apps_events(shot)
        if shot["kind"] == "outro":
            if section:                                # the last label leaves as the frame closes
                events.append((section_start, s + OUTRO_COVER, section_style, section)); section = None
            shown = s + OUTRO_COVER + LOGO_EXPAND - 0.1
            sub = italic(shot["sub"]).replace("{\\c&H5B753B&}", "")
            events.append((shown, e, "Title", f"{{\\fad(300,0)\\pos(540,{LOGO_CY + LOGO_S // 2 + 130})}}" + shot["title"]))
            events.append((shown + 0.3, e, "Sub", f"{{\\fad(300,0)\\pos(540,{LOGO_CY + LOGO_S // 2 + 240})}}" + sub))
            events.append((shown + 0.9, e, "Sub", f"{{\\fad(400,0)\\fs34\\pos(540,{LOGO_CY + LOGO_S // 2 + 340})}}Group 7 · HAICO 2026"))
            events += outro_events(s, e, (STILL_W, FRAME_H) if SHOTS[i - 1]["kind"] == "still" else frame_size(SHOTS[i - 1]["src"]))
        if shot["kind"] == "logo":
            gone = e - LOGO_EXPAND - LOGO_REVEAL       # name and slogan leave as the icon starts to open
            sub = italic(shot["sub"]).replace("{\\c&H5B753B&}", "")
            events.append((s + 0.45, gone, "Title", f"{{\\fad(300,250)\\pos(540,{LOGO_CY + LOGO_S // 2 + 130})}}" + shot["title"]))
            events.append((s + 0.75, gone, "Sub", f"{{\\fad(300,250)\\pos(540,{LOGO_CY + LOGO_S // 2 + 240})}}" + sub))
            events += logo_events(s, e, frame_size(SHOTS[i + 1]["src"]))
        # Speed tag on every sped-up clip. Sped-up shots that follow each other form one run: the tag
        # fades in at the start of the run and out at its end, only the number changes in between.
        if tagged(i):
            label = f"{round(shot['speed'] * 2) / 2:g}×"
            events.append((s, e, "Speed", speed_tag(s, e, label, fade_in=not tagged(i - 1), fade_out=not tagged(i + 1))))
        # Narration captions: one chunk at a time in the band below the phone, each word turning
        # from grey to dark as it is (about) spoken.
        if shot["kind"] in ("card", "logo") or shot.get("last"):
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
    # loudnorm keeps ~3 s of look-ahead and drops it at the very end: pad 4 s more than needed
    # (the file is cut to `total` below), or the last line of the video is cut off.
    voice_mix = f"{''.join(labels)}amix=inputs={len(labels)}:normalize=0:dropout_transition=0,apad=whole_dur={total + 4:.3f},loudnorm=I=-16:TP=-1.5:LRA=7[voice]"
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
    sped = [i for i, _ in picked if tagged(i)]
    print(f"Speed tags: {len(sped)} sped-up shots ({', '.join(f'{i:02d}' for i in sped)}), arrows + speed in the top right corner")
    if UNALIGNED:
        print(f"Captions: word timing ESTIMATED for {len(UNALIGNED)} lines (run align.py): {', '.join(sorted(UNALIGNED))}")
    else:
        print(f"Captions: word timing measured (Whisper) for all {len(LINES)} lines")
    sound = audio(full)
    print(f"Audio: {duration(sound):.1f} s for {full:.1f} s of video" + ("" if duration(sound) >= full - 0.1 else "  <-- TOO SHORT, the end is cut off"))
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

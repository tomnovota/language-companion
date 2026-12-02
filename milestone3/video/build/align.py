"""Measures when every word of the narration is spoken, so the captions follow the voice exactly.

Sends each trimmed voice clip (voice_trim/<id>.wav) to OpenAI Whisper (word timestamps) and saves
words/<id>.json: the start and end of every word of the line's text in narration.py.
A line is measured again only when its text or its audio changed. Costs about $0.02 for the whole video.

Usage (from the repo root):
    set -a; . src/.env.local; set +a; python3 milestone3/video/build/align.py
"""
import difflib, json, os, re, sys, uuid, urllib.request, concurrent.futures
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import build
from narration import LINES

KEY = os.environ["OPENAI_API_KEY"]
build.WORDS.mkdir(exist_ok=True)


def whisper(wav: Path, text: str):
    """Word timestamps of `wav` from whisper-1; the known text goes in as a prompt for the spelling."""
    boundary = uuid.uuid4().hex
    fields = {"model": "whisper-1", "response_format": "verbose_json", "timestamp_granularities[]": "word", "language": "en", "prompt": text}
    body = b"".join(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode() for k, v in fields.items())
    body += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{wav.name}"\r\nContent-Type: audio/wav\r\n\r\n'.encode()
    body += wav.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request("https://api.openai.com/v1/audio/transcriptions", data=body,
                                     headers={"Authorization": f"Bearer {KEY}", "Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.loads(response.read())["words"]


def norm(word):
    return re.sub(r"[^a-z0-9]", "", word.lower())


def match(words, heard, length):
    """Times for our words from Whisper's words. Matching words take Whisper's times; the rest
    (a number written differently, a merged word) are spread over the gap between their neighbours."""
    times = [None] * len(words)
    sm = difflib.SequenceMatcher(a=[norm(w) for w in words], b=[norm(h["word"]) for h in heard], autojunk=False)
    for block in sm.get_matching_blocks():
        for n in range(block.size):
            h = heard[block.b + n]
            times[block.a + n] = [h["start"], h["end"]]
    i = 0
    while i < len(words):
        if times[i] is not None:
            i += 1; continue
        j = i
        while j < len(words) and times[j] is None:
            j += 1
        lo = times[i - 1][1] if i > 0 else 0.0
        hi = times[j][0] if j < len(words) else length
        total = sum(len(w) + 1 for w in words[i:j])
        t = lo
        for n in range(i, j):
            d = (len(words[n]) + 1) / total * max(hi - lo, 0.05 * (j - i))
            times[n] = [t, t + d]; t += d
        i = j
    return times, sum(block.size for block in sm.get_matching_blocks())


def align(name):
    wav, out = build.VOICE / f"{name}.wav", build.WORDS / f"{name}.json"
    text, digest = LINES[name], build.file_hash(wav)
    if out.exists():
        data = json.loads(out.read_text())
        if data["text"] == text and data["wav"] == digest:
            return name, "cached"
    words = text.split()
    times, matched = match(words, whisper(wav, text), build.duration(wav))
    out.write_text(json.dumps({"text": text, "wav": digest, "times": times}, indent=1))
    return name, f"measured, {matched}/{len(words)} words matched"


if __name__ == "__main__":
    build.plan()   # makes sure voice_trim/ holds the current trimmed clips
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for name, state in pool.map(align, LINES):
            print(f"{name}: {state}")

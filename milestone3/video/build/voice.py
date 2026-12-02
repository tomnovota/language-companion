"""Generates the narration with OpenAI TTS (gpt-4o-mini-tts) into voice/<id>.wav.

Usage (from the repo root):  set -a; . src/.env.local; set +a; python3 milestone3/video/build/voice.py
A line is generated again only when its text, the voice or the instructions changed.

To generate some lines again although nothing changed (e.g. one sounds off: every take of the TTS
sounds a little different), name them:  python3 milestone3/video/build/voice.py les2 tips
The previous take is kept in voice/old/<id>_<date-time>.wav.
"""
import hashlib, json, os, sys, shutil, urllib.request, concurrent.futures
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from narration import LINES, VOICE, INSTRUCTIONS

OUT = Path(__file__).parent / "voice"
OUT.mkdir(exist_ok=True)
KEY = os.environ["OPENAI_API_KEY"]
AGAIN = set(sys.argv[1:])
unknown = AGAIN - set(LINES)
if unknown:
    sys.exit(f"Unknown line(s): {', '.join(sorted(unknown))}. The ids are in narration.py.")


def stamp(text: str) -> str:
    return hashlib.sha1(f"{VOICE}|{INSTRUCTIONS}|{text}".encode()).hexdigest()[:12]


def speak(item):
    name, text = item
    wav, tag = OUT / f"{name}.wav", OUT / f"{name}.stamp"
    if name not in AGAIN and wav.exists() and tag.exists() and tag.read_text() == stamp(text):
        return name, "cached"
    if wav.exists():
        (OUT / "old").mkdir(exist_ok=True)
        shutil.copy2(wav, OUT / "old" / f"{name}_{datetime.now():%m%d-%H%M%S}.wav")
    body = json.dumps({"model": "gpt-4o-mini-tts", "voice": VOICE, "input": text, "instructions": INSTRUCTIONS, "response_format": "wav"}).encode()
    request = urllib.request.Request("https://api.openai.com/v1/audio/speech", data=body, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=120) as response:
        wav.write_bytes(response.read())
    tag.write_text(stamp(text))
    return name, "generated again" if name in AGAIN else "generated"


with concurrent.futures.ThreadPoolExecutor(6) as pool:
    for name, state in pool.map(speak, LINES.items()):
        if state != "cached" or not AGAIN:
            print(f"{name}: {state}")

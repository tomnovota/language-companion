"""Quick test of the video: renders only the shots in a stretch of it, with captions and sound.

Usage (from the repo root):
    python3 milestone3/video/build/test.py            # the first 20 s
    python3 milestone3/video/build/test.py 45         # the first 45 s
    python3 milestone3/video/build/test.py 80 115     # from 80 s to 115 s

Whole shots are rendered, so the result starts at the start of the first shot that reaches into
the stretch and can be a few seconds longer. Output: milestone3/video/pavel_videos/test_<date-time>_<from>-<to>s.mp4
(the full video: build.py).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import build

args = [float(a) for a in sys.argv[1:]]
if len(args) >= 2:
    build.main(start=args[0], end=args[1])
else:
    build.main(start=0, end=args[0] if args else 20)

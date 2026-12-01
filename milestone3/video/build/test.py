"""Quick test of the video: renders only the shots in the first 20 s (or as many seconds as given).

Usage (from the repo root):
    python3 milestone3/video/build/test.py        # first 20 s
    python3 milestone3/video/build/test.py 45     # first 45 s

Output: milestone3/video/videa_pavel/test_<date-time>.mp4 (the full build: build.py).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import build

build.main(limit=float(sys.argv[1]) if len(sys.argv) > 1 else 20)

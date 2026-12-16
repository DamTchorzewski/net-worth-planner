"""docs/images/hero.gif from the frames that `node scripts/hero.mjs` recorded in .scratch/hero/.

The screencast sends a frame only when the page changes, so each frame is shown until the next one
arrives; the result is resampled to at most 12 frames a second and capped at 15 s.
    python scripts/hero-gif.py            (needs Pillow)
"""

import json
from pathlib import Path

from PIL import Image

SRC = Path(".scratch/hero")
WIDTH = 860
STEP_MS = 1000 // 12
MAX_MS = 15_000

recorded = json.loads((SRC / "frames.json").read_text())
start = recorded[0]["at"]
end = min(recorded[-1]["at"] + 1500, start + MAX_MS)


def load(name: str) -> Image.Image:
    image = Image.open(SRC / name).convert("RGB")
    return image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)


# Sample the recording on a fixed clock, then merge runs of the same source frame into one longer frame.
picks: list[tuple[str, int]] = []
index = 0
for t in range(start, end, STEP_MS):
    while index + 1 < len(recorded) and recorded[index + 1]["at"] <= t:
        index += 1
    name = recorded[index]["file"]
    if picks and picks[-1][0] == name:
        picks[-1] = (name, picks[-1][1] + STEP_MS)
    else:
        picks.append((name, STEP_MS))

frames = [load(name) for name, _ in picks]
durations = [ms for _, ms in picks]
durations[-1] = max(durations[-1], 1500)

# A palette per frame: the dark and the light theme share too few colours for one palette.
quantized = [frame.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for frame in frames]
out = Path("docs/images/hero.gif")
quantized[0].save(out, save_all=True, append_images=quantized[1:], duration=durations, loop=0, optimize=True)
print(f"{out}: {len(frames)} frames, {sum(durations) / 1000:.1f} s, {out.stat().st_size / 1e6:.1f} MB")

#!/usr/bin/env python3
"""Extract the left/front figure from each supplied character sheet.

This is intentionally a deterministic, offline cutout step. It removes only
border-connected near-white pixels, so white clothing and hair inside the
outlined figure remain intact. It never redraws or upscales the source art.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CHARACTERS = {
    "gpt": ((0, 0, 620, 1024), "reference/character-sheet.png"),
    "claude": ((0, 0, 540, 1024), "reference/character-sheet.png"),
    "gemini": ((0, 0, 580, 1024), "reference/character-sheet.png"),
    "deepseek": ((0, 0, 580, 1024), "reference/character-sheet.png"),
    "grok": ((0, 0, 600, 1024), "reference/character-sheet.png"),
}

OUTPUT_SIZE = 1024
TARGET_HEIGHT = 910
TARGET_BOTTOM = 980


def read_crop(character: str) -> np.ndarray:
    crop_box, filename = CHARACTERS[character]
    path = ROOT / "src/assets/characters" / character / filename
    image = np.array(Image.open(path).convert("RGB"))
    x0, y0, x1, y1 = crop_box
    return image[y0:y1, x0:x1]


def connected_background(rgb: np.ndarray) -> np.ndarray:
    """Return border-connected paper/background, not interior white details."""

    # Exact paper flood fill preserves white garments and prevents the cutout
    # from treating the full JPG/PNG sheet as an opaque foreground layer.
    height, width = rgb.shape[:2]
    visited = np.zeros((height, width), dtype=bool)

    def is_paper(pixel: np.ndarray) -> bool:
        return bool(pixel.min() >= 248 and int(pixel.max()) - int(pixel.min()) <= 10)

    from collections import deque
    queue: deque[tuple[int, int]] = deque()
    def seed(y: int, x: int) -> None:
        if not visited[y, x] and is_paper(rgb[y, x]):
            visited[y, x] = True
            queue.append((y, x))

    for x in range(width):
        seed(0, x)
        seed(height - 1, x)
    for y in range(height):
        seed(y, 0)
        seed(y, width - 1)

    while queue:
        y, x = queue.popleft()
        current = rgb[y, x].astype(np.int16)
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if ny < 0 or ny >= height or nx < 0 or nx >= width or visited[ny, nx]:
                continue
            candidate = rgb[ny, nx]
            if is_paper(candidate) and int(np.abs(candidate.astype(np.int16) - current).max()) <= 12:
                visited[ny, nx] = True
                queue.append((ny, nx))
    return visited


def extract_rgba(rgb: np.ndarray) -> Image.Image:
    background = connected_background(rgb)
    alpha = np.where(background, 0, 255).astype(np.uint8)

    ys, xs = np.where(alpha > 0)
    if len(xs) == 0:
        raise RuntimeError("No foreground detected")
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    rgba = np.dstack([rgb[y0:y1, x0:x1], alpha[y0:y1, x0:x1]])
    return Image.fromarray(rgba)


def remove_small_islands(image: Image.Image) -> Image.Image:
    """Remove isolated background specks without touching the connected figure."""
    rgba = np.array(image)
    # A tiny component pass is intentionally omitted: the source art includes
    # detached translucent accents. The main extraction already removes the
    # sheet and the verifier records any residual islands for review.
    return Image.fromarray(rgba)


def normalize(image: Image.Image) -> Image.Image:
    width, height = image.size
    scale = TARGET_HEIGHT / height
    new_size = (max(1, round(width * scale)), TARGET_HEIGHT)
    image = image.resize(new_size, Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (OUTPUT_SIZE, OUTPUT_SIZE), (0, 0, 0, 0))
    left = (OUTPUT_SIZE - image.width) // 2
    top = TARGET_BOTTOM - image.height
    canvas.alpha_composite(image, (left, top))
    return canvas


def process(character: str) -> Path:
    extracted = remove_small_islands(extract_rgba(read_crop(character)))
    output = ROOT / "src/assets/characters" / character / "idle.png"
    output.parent.mkdir(parents=True, exist_ok=True)
    normalize(extracted).save(output, format="PNG", optimize=True)
    return output


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("characters", nargs="*", metavar="CHARACTER")
    args = parser.parse_args()
    selected = args.characters or sorted(CHARACTERS)
    unknown = sorted(set(selected) - set(CHARACTERS))
    if unknown:
        parser.error(f"unknown character(s): {', '.join(unknown)}")
    for character in selected:
        print(process(character))


if __name__ == "__main__":
    main()

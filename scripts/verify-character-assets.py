#!/usr/bin/env python3
"""Verify the five runtime character PNGs and report geometry/alpha facts."""

from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
CHARACTERS = ("gpt", "claude", "gemini", "deepseek", "grok")


def verify(character: str) -> list[str]:
    path = ROOT / "src/assets/characters" / character / "idle.png"
    errors: list[str] = []
    if not path.exists():
        return [f"{character}: missing {path}"]
    image = Image.open(path)
    if image.size != (1024, 1024):
        errors.append(f"{character}: expected 1024x1024, got {image.size}")
    if image.mode != "RGBA":
        errors.append(f"{character}: expected RGBA, got {image.mode}")
    alpha = image.getchannel("A")
    bbox = alpha.point(lambda value: 255 if value > 8 else 0).getbbox()
    if bbox is None:
        return errors + [f"{character}: no visible pixels"]
    left, top, right, bottom = bbox
    if top < 30 or bottom > 1000:
        errors.append(f"{character}: unsafe vertical crop bbox={bbox}")
    if left < 8 or right > 1016:
        errors.append(f"{character}: unsafe horizontal crop bbox={bbox}")
    edge_pixels = [
        *alpha.crop((0, 0, image.width, 1)).getdata(),
        *alpha.crop((0, image.height - 1, image.width, image.height)).getdata(),
        *alpha.crop((0, 0, 1, image.height)).getdata(),
        *alpha.crop((image.width - 1, 0, image.width, image.height)).getdata(),
    ]
    if max(edge_pixels, default=0) > 8:
        errors.append(f"{character}: foreground touches canvas edge bbox={bbox}")
    extrema = alpha.getextrema()
    print(f"{character}: size={image.size} mode={image.mode} bbox={bbox} alpha={extrema[0]}:{extrema[1]}")
    return errors


def main() -> int:
    errors = [error for character in CHARACTERS for error in verify(character)]
    if errors:
        print("\n".join(f"ERROR: {error}" for error in errors), file=sys.stderr)
        return 1
    print("All character assets passed structural checks.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

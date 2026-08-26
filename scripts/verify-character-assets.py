#!/usr/bin/env python3
"""Verify the five runtime character PNGs and report geometry/alpha facts."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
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
    rgba = np.array(image.convert("RGBA"))
    alpha = rgba[:, :, 3]
    ys, xs = np.where(alpha > 8)
    if not len(xs):
        return errors + [f"{character}: no visible pixels"]
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    if bbox[1] < 30 or bbox[3] > 1000:
        errors.append(f"{character}: unsafe vertical crop bbox={bbox}")
    if bbox[0] < 8 or bbox[2] > 1016:
        errors.append(f"{character}: unsafe horizontal crop bbox={bbox}")
    if alpha[0].max() > 8 or alpha[-1].max() > 8 or alpha[:, 0].max() > 8 or alpha[:, -1].max() > 8:
        errors.append(f"{character}: foreground touches canvas edge bbox={bbox}")
    print(f"{character}: size={image.size} mode={image.mode} bbox={bbox} alpha={int(alpha.min())}:{int(alpha.max())}")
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

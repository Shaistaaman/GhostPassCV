#!/usr/bin/env python3
"""Generate the ghost icons (16/48/128 px) with the standard library only."""
import struct
import zlib
from pathlib import Path

BG = (26, 20, 39, 255)
BODY = (239, 233, 255, 255)
EYE = (26, 20, 39, 255)
CLEAR = (0, 0, 0, 0)


def pixel(x, y):
    """x, y in 0..1 space. Returns RGBA."""
    cx, top = 0.5, 0.12
    # rounded head + straight sides + wavy bottom
    in_head = ((x - cx) ** 2 + (y - 0.42) ** 2) <= 0.32 ** 2 and y <= 0.42
    in_body = 0.18 <= x <= 0.82 and 0.42 <= y <= 0.86 + 0.06 * (1 if int(x * 12) % 2 else -1) * 0.5
    if in_head or in_body:
        for ex in (0.38, 0.62):
            if (x - ex) ** 2 + (y - 0.42) ** 2 <= 0.05 ** 2:
                return EYE
        if (x - 0.5) ** 2 + ((y - 0.58) / 1.3) ** 2 <= 0.045 ** 2:
            return EYE
        return BODY
    return BG if 0.02 < x < 0.98 and 0.02 < y < 0.98 else CLEAR


def png(size):
    rows = []
    ss = 3  # supersample
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = pixel((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size)
                    a = c[3]
                    acc[0] += c[0] * a
                    acc[1] += c[1] * a
                    acc[2] += c[2] * a
                    acc[3] += a
            n = ss * ss
            if acc[3] == 0:
                row += bytes([0, 0, 0, 0])
            else:
                row += bytes([acc[0] // acc[3], acc[1] // acc[3], acc[2] // acc[3], acc[3] // n])
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


out = Path(__file__).resolve().parent.parent / "icons"
out.mkdir(exist_ok=True)
for s in (16, 48, 128):
    (out / f"ghost{s}.png").write_bytes(png(s))
    print("wrote", out / f"ghost{s}.png")

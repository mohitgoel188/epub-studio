#!/usr/bin/env python3
"""Write docs/demo/lighthouse-handbook.epub: the invented demo book used for screenshots and video.

Original text and generated pictures only (stdlib). Nothing here comes from a real book.
Run: python3 scripts/make_demo_epub.py [output path]
"""

from __future__ import annotations

import math
import struct
import sys
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "docs" / "demo" / "lighthouse-handbook.epub"
TITLE = "The Lighthouse Keeper's Handbook"


def png(width: int, height: int, pixel) -> bytes:
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            rows.extend(pixel(x, y))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def seascape(width=1600, height=1000) -> bytes:
    """Dusk sky, sea with waves, a headland and a lighthouse throwing a beam."""
    horizon = int(height * 0.62)
    sun = (width * 0.22, horizon - 40)
    tower_x, tower_w, tower_top = int(width * 0.72), 46, int(height * 0.30)
    lamp_y = tower_top - 18

    def pixel(x, y):
        if y < horizon:
            t = y / horizon
            c = mix((28, 32, 74), (247, 160, 114), t ** 1.6)
            d = math.hypot(x - sun[0], y - sun[1])
            if d < 46:
                return (255, 214, 140)
            c = mix(c, (255, 190, 120), max(0.0, 1 - d / 420) * 0.55)
            # beam from the lamp to the left
            dx, dy = tower_x - x, y - lamp_y
            if 0 < dx < width and abs(dy) < dx * 0.09 + 6:
                c = mix(c, (255, 244, 200), 0.45 * (1 - dx / width))
        else:
            t = (y - horizon) / (height - horizon)
            c = mix((54, 74, 112), (12, 26, 48), t)
            wave = math.sin(x / (18 + 40 * t) + y * 0.9) * math.sin(y * 0.35)
            if wave > 0.92:
                c = mix(c, (250, 200, 150), 0.5 * (1 - t))
        # headland
        ground = horizon - 70 + 50 * math.sin((x - width * 0.6) / 160) if x > width * 0.55 else height + 1
        if y > ground and y < horizon + 30:
            c = (24, 28, 30)
        # tower with stripes and lamp room
        if tower_x - tower_w // 2 < x < tower_x + tower_w // 2 and tower_top < y < ground + 5:
            band = ((y - tower_top) // 34) % 2
            c = (236, 232, 222) if band == 0 else (178, 46, 46)
        if tower_x - 30 < x < tower_x + 30 and lamp_y - 22 < y < tower_top:
            c = (255, 236, 160) if abs(x - tower_x) < 18 and y > lamp_y - 12 else (40, 40, 44)
        return c

    return png(width, height, pixel)


LENS_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 520" width="900" height="520">
  <rect width="900" height="520" fill="#fbf8f1"/>
  <g font-family="Georgia, serif" fill="#2b2925">
    <text x="450" y="44" font-size="26" text-anchor="middle">How a Fresnel lens gathers light</text>
    <circle cx="190" cy="270" r="16" fill="#f4b400" stroke="#8a6500" stroke-width="2"/>
    <text x="190" y="318" font-size="15" text-anchor="middle">Lamp</text>
    <g stroke="#f4b400" stroke-width="2" fill="none" opacity="0.9">
      <path d="M206 262 L470 150"/><path d="M206 266 L470 210"/><path d="M206 270 L470 270"/>
      <path d="M206 274 L470 330"/><path d="M206 278 L470 390"/>
      <path d="M500 150 L840 150"/><path d="M500 210 L840 210"/><path d="M500 270 L840 270"/>
      <path d="M500 330 L840 330"/><path d="M500 390 L840 390"/>
    </g>
    <g fill="#bcd7ee" stroke="#3c6e99" stroke-width="2">
      <path d="M470 120 q30 30 0 60 h30 v-60z"/><path d="M470 185 q24 25 0 50 h30 v-50z"/>
      <path d="M470 245 q16 25 0 50 h30 v-50z"/><path d="M470 305 q24 25 0 50 h30 v-50z"/>
      <path d="M470 360 q30 30 0 60 h30 v-60z"/>
    </g>
    <text x="485" y="452" font-size="15" text-anchor="middle">Rings of glass (prisms)</text>
    <text x="700" y="120" font-size="15" text-anchor="middle">Parallel beam towards the sea</text>
    <text x="450" y="500" font-size="10" text-anchor="middle" fill="#6b655b">Each ring bends the light by a slightly different angle, so a thin lens does the work of a thick one.</text>
  </g>
</svg>
"""

CHART_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 420" width="900" height="420">
  <rect width="900" height="420" fill="#fbf8f1"/>
  <g font-family="Helvetica, Arial, sans-serif" fill="#2b2925">
    <text x="450" y="40" font-size="22" text-anchor="middle">Light characteristics along an imaginary coast</text>
    <g font-size="14">
      <text x="40" y="110">North Point</text><text x="40" y="180">Gull Rock</text>
      <text x="40" y="250">Harbour Mole</text><text x="40" y="320">South Spit</text>
    </g>
    <g fill="#f4b400">
      <rect x="200" y="95" width="40" height="20" rx="3"/><rect x="420" y="95" width="40" height="20" rx="3"/><rect x="640" y="95" width="40" height="20" rx="3"/>
      <rect x="200" y="165" width="12" height="20" rx="3"/><rect x="232" y="165" width="12" height="20" rx="3"/><rect x="520" y="165" width="12" height="20" rx="3"/><rect x="552" y="165" width="12" height="20" rx="3"/>
      <rect x="200" y="235" width="560" height="20" rx="3" fill="#d84a4a"/>
      <rect x="200" y="305" width="120" height="20" rx="3"/><rect x="380" y="305" width="20" height="20" rx="3"/><rect x="460" y="305" width="120" height="20" rx="3"/>
    </g>
    <g stroke="#b9b2a5"><path d="M200 360 H800"/></g>
    <g font-size="11" fill="#6b655b"><text x="200" y="380">0 s</text><text x="490" y="380">10 s</text><text x="780" y="380">20 s</text></g>
    <text x="450" y="408" font-size="9" text-anchor="middle" fill="#6b655b">Fl = flash, Fl(2) = group of two flashes, F R = fixed red, Mo = Morse. Invented lights for illustration only.</text>
  </g>
</svg>
"""

CHAPTERS = [
    ("ch1.xhtml", "1. Why the Light Matters", [
        "Every lighthouse makes the same quiet promise: whatever the weather, the light will be there. A ship's officer who has not seen land for days does not need to know who keeps it or how; they only need it to be lit, on time, with the right character, so that one flash pattern cannot be mistaken for another.",
        "This handbook is written for the person who keeps that promise. It is not a history and it is not a manual for any one station. It collects the habits that make a good keeper: watching the weather before it changes, keeping the lens clean, writing everything down, and never assuming that a light which worked last night will work tonight.",
        "The work is mostly routine. Routine is the point. A keeper who has polished the same brass every morning for a year will notice at once when something is wrong, because the wrong thing will be the only thing that is different.",
        "Most of all, the keeper learns patience. The sea does not hurry, and neither should the person who watches it. A slow, careful round at dusk is worth more than a fast one, and the log written by lamplight is the most useful thing a station owns.",
    ]),
    ("ch2.xhtml", "2. Lenses and Lamps", [
        "The lamp is small; the lens makes it great. A bare flame scatters its light in every direction, and most of it is wasted on the sky and the rocks. The lens gathers that scattered light and bends it into a beam that reaches the horizon.",
        "Early lenses were thick and heavy, and they cracked in the heat. The answer was to cut the lens into rings, each a thin prism set at its own angle. The rings together bend light as well as a solid lens many times their weight. The figure below shows the idea.",
        "<figure><img src=\"images/lens.svg\" alt=\"Diagram of a Fresnel lens\"/><figcaption>Figure 1. Rings of glass turn a scattered glow into one parallel beam. Click the diagram to zoom in on the small print.</figcaption></figure>",
        "Clean the lens with a soft cloth and plain water, never with anything abrasive. A scratch is permanent; a smear is only a morning's work. Draw the curtains around the lens in daylight: the same glass that throws the beam to sea will focus the sun into the lamp room and scorch whatever it finds there.",
        "Keep a spare lamp ready and tested. The night the main lamp fails will be the worst night of the season, because that is when lamps fail.",
    ]),
    ("ch3.xhtml", "3. Reading the Coast", [
        "A coast is never quite the same twice. The same headland looks close and sharp before rain and far and soft in a sea mist. Learn the coast in every light, and write down what you see: the colour of the water, the height of the swell, which marks are visible and which are not.",
        "<figure><img src=\"images/seascape.png\" alt=\"A lighthouse on a headland at dusk\"/><figcaption>Figure 2. Dusk on the headland: the hour when the light is lit and the watch begins.</figcaption></figure>",
        "Dusk is the keeper's busiest hour. The light must be lit before the sun is gone, the weather noted, the log opened for the night. Ships that have been steering by the land in daylight now begin to look for the light, and a late light is a missing light.",
        "Watch the barometer as closely as the sea. A steady fall over a few hours means wind before morning; a sudden fall means it is closer than that. Neither needs alarm, but both need the spare oil carried up before the stairs are wet.",
    ]),
    ("ch4.xhtml", "4. Signals and Characters", [
        "Each light has a character: a pattern of flashes and darkness that tells a navigator which light it is. Two lights on the same stretch of coast never share a character, so a ship that counts the flashes knows where it is.",
        "<figure><img src=\"images/characters.svg\" alt=\"Chart of light characteristics\"/><figcaption>Figure 3. Four invented lights and their characters over twenty seconds.</figcaption></figure>",
        "Time the character every night with the watch, not by eye. A light that flashes every ten seconds but drifts to eleven is still a light, but it is no longer the light on the chart, and the chart is what the navigator trusts.",
        "Write the timing in the log. If it drifts, say so, and say what you did about it. The next keeper will thank you, and so will the inspector.",
    ]),
    ("ch5.xhtml", "5. The Night Watch", [
        "The night is long and mostly quiet. Use it. Walk the gallery once an hour, look at the light from outside as a ship would see it, and look at the sea for anything that should not be there.",
        "Keep the log in plain words. Time, weather, visibility, the state of the light, anything seen. A good log reads like a calm voice: it does not guess, it does not exaggerate, and it does not leave things out because they seemed small at the time.",
        "At dawn, put the light out only when the day is truly come. Clean the glass, trim the lamp, fill the oil, close the curtains. Then sleep, because tonight the promise starts again.",
    ]),
]


def chapter(title: str, paragraphs: list[str]) -> str:
    body = "".join(p if p.startswith("<figure") else f"<p>{p}</p>" for p in paragraphs)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><title>{title}</title><link rel="stylesheet" href="style.css"/></head>
<body><section epub:type="chapter"><h1>{title}</h1>{body}</section></body>
</html>
"""


CSS = """h1 { font-size: 1.6em; margin: 0.4em 0 1em; }
p { margin: 0 0 0.8em; text-indent: 1.2em; }
h1 + p { text-indent: 0; }
figure { margin: 1.2em 0; text-align: center; }
figure img { max-width: 100%; }
figcaption { font-size: 0.85em; font-style: italic; margin-top: 0.4em; }
"""

OPF = """<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:9e0c3b6a-epub-studio-demo</dc:identifier>
    <dc:title>{title}</dc:title>
    <dc:creator>EPUB Studio demo</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="style.css" media-type="text/css"/>
    {items}
    <item id="lens" href="images/lens.svg" media-type="image/svg+xml"/>
    <item id="sea" href="images/seascape.png" media-type="image/png"/>
    <item id="chars" href="images/characters.svg" media-type="image/svg+xml"/>
  </manifest>
  <spine>{itemrefs}</spine>
</package>
"""

NAV = """<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><title>Contents</title></head>
<body><nav epub:type="toc"><h1>Contents</h1><ol>{links}</ol></nav></body>
</html>
"""

CONTAINER = """<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
"""


def build(out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    items = "\n    ".join(f'<item id="c{i}" href="{n}" media-type="application/xhtml+xml"/>' for i, (n, _, _) in enumerate(CHAPTERS))
    itemrefs = "".join(f'<itemref idref="c{i}"/>' for i in range(len(CHAPTERS)))
    links = "".join(f'<li><a href="{n}">{t}</a></li>' for n, t, _ in CHAPTERS)
    deflate = zipfile.ZIP_DEFLATED
    with zipfile.ZipFile(out, "w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", CONTAINER, compress_type=deflate)
        z.writestr("OEBPS/content.opf", OPF.format(title=TITLE.replace("'", "&#8217;"), items=items, itemrefs=itemrefs), compress_type=deflate)
        z.writestr("OEBPS/nav.xhtml", NAV.format(links=links), compress_type=deflate)
        z.writestr("OEBPS/style.css", CSS, compress_type=deflate)
        for name, title, paragraphs in CHAPTERS:
            z.writestr(f"OEBPS/{name}", chapter(title, paragraphs), compress_type=deflate)
        z.writestr("OEBPS/images/lens.svg", LENS_SVG, compress_type=deflate)
        z.writestr("OEBPS/images/characters.svg", CHART_SVG, compress_type=deflate)
        z.writestr("OEBPS/images/seascape.png", seascape(), compress_type=deflate)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT)

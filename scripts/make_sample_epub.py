#!/usr/bin/env python3
"""Write src/test/testData/sample.epub: a tiny EPUB 3 book with a TOC, a PNG and an SVG.

Stdlib only. The PNG is a fine grid with labelled cells, so zooming and panning are easy to see.
Run: python3 scripts/make_sample_epub.py [output path]
"""

from __future__ import annotations

import struct
import sys
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "src" / "test" / "testData" / "sample.epub"

LOREM = (
    "Reading inside the IDE should feel like reading a book, not a log file. "
    "This paragraph exists so the chapter is long enough to need more than one page, "
    "which lets the reader's page turns, progress and chapter label be checked by eye. "
)


def png(width: int, height: int) -> bytes:
    """A gradient with a 50 px grid and a 10 px fine grid, as an RGB PNG."""
    rows = bytearray()
    for y in range(height):
        rows.append(0)  # filter: none
        for x in range(width):
            if x % 50 == 0 or y % 50 == 0:
                rgb = (30, 30, 30)
            elif x % 10 == 0 or y % 10 == 0:
                rgb = (200, 200, 200)
            else:
                rgb = (40 + 180 * x // width, 90, 40 + 180 * y // height)
            rows.extend(rgb)

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")


SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" width="600" height="300">
  <rect width="600" height="300" fill="#f4f1ea"/>
  <g font-family="sans-serif" font-size="18" text-anchor="middle">
    <rect x="30" y="110" width="140" height="80" rx="8" fill="#cfe3ff" stroke="#335"/>
    <text x="100" y="155">.epub file</text>
    <rect x="230" y="110" width="140" height="80" rx="8" fill="#d8f5d0" stroke="#353"/>
    <text x="300" y="155">foliate-js</text>
    <rect x="430" y="110" width="140" height="80" rx="8" fill="#ffe2c4" stroke="#533"/>
    <text x="500" y="155">editor tab</text>
    <path d="M170 150 H230 M370 150 H430" stroke="#333" stroke-width="3"/>
    <text x="300" y="260" font-size="11">tiny text: zoom in to read this line comfortably</text>
  </g>
</svg>
"""


def chapter(title: str, body: str) -> str:
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">
<head><title>{title}</title></head>
<body><section epub:type="chapter"><h1>{title}</h1>{body}</section></body>
</html>
"""


def paragraphs(count: int) -> str:
    return "".join(f"<p>{LOREM * 3}</p>" for _ in range(count))


CHAPTERS = [
    ("ch1.xhtml", "Chapter 1: Text", paragraphs(12)),
    ("ch2.xhtml", "Chapter 2: A photo-like image",
     paragraphs(2) + '<figure><img src="images/grid.png" alt="A gradient grid"/>'
     "<figcaption>Figure 1. A 1600×1000 grid: zoom in to see the fine lines.</figcaption></figure>" + paragraphs(4)),
    ("ch3.xhtml", "Chapter 3: A diagram",
     paragraphs(2) + '<figure><img src="images/flow.svg" alt="How a book reaches the tab"/>'
     "<figcaption>Figure 2. An SVG diagram with small text.</figcaption></figure>" + paragraphs(4)),
]

OPF = """<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:5b1d8f0e-epub-studio-sample</dc:identifier>
    <dc:title>EPUB Studio Sample</dc:title>
    <dc:creator>EPUB Studio</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    {items}
    <item id="grid" href="images/grid.png" media-type="image/png"/>
    <item id="flow" href="images/flow.svg" media-type="image/svg+xml"/>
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
    items = "\n    ".join(
        f'<item id="c{i}" href="{name}" media-type="application/xhtml+xml"/>' for i, (name, _, _) in enumerate(CHAPTERS)
    )
    itemrefs = "".join(f'<itemref idref="c{i}"/>' for i in range(len(CHAPTERS)))
    links = "".join(f'<li><a href="{name}">{title}</a></li>' for name, title, _ in CHAPTERS)
    with zipfile.ZipFile(out, "w") as z:
        # mimetype must be first and stored uncompressed (EPUB OCF).
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", CONTAINER, compress_type=zipfile.ZIP_DEFLATED)
        z.writestr("OEBPS/content.opf", OPF.format(items=items, itemrefs=itemrefs), compress_type=zipfile.ZIP_DEFLATED)
        z.writestr("OEBPS/nav.xhtml", NAV.format(links=links), compress_type=zipfile.ZIP_DEFLATED)
        for name, title, body in CHAPTERS:
            z.writestr(f"OEBPS/{name}", chapter(title, body), compress_type=zipfile.ZIP_DEFLATED)
        z.writestr("OEBPS/images/grid.png", png(1600, 1000), compress_type=zipfile.ZIP_STORED)
        z.writestr("OEBPS/images/flow.svg", SVG, compress_type=zipfile.ZIP_DEFLATED)
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_OUT)

"""Render specs/*.md into site/specs.html (one page, one section per volume).

Usage:  python3 site/tools/build_specs.py        (needs `markdown`, pinned in site/tools/requirements.txt)

Also copies specs/*.csv to site/data/ and fails if any internal link or anchor does not resolve (audit A24).
"""
import html
import pathlib
import re
import shutil
import sys

import markdown

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPECS = sorted((ROOT / "specs").glob("[0-9][0-9]_*.md"))
OUT = ROOT / "site" / "specs.html"


def fix_links(text: str) -> str:
    text = re.sub(r"\((\d\d)_[a-z_]+\.md\)", r"(#vol-\1)", text)
    text = text.replace("(document_register.csv)", "(index.html#register)")
    text = re.sub(r"\(([A-Za-z0-9_]+\.csv)\)", r"(data/\1)", text)
    text = re.sub(r"`(pinmap_atc1_revB\.csv|atb1_netlist_revB\.csv)`", r"[`\1`](data/\1)", text)
    text = text.replace("(`../ENGINEERING_AUDIT.md`)", "(`ENGINEERING_AUDIT.md`, repository root)")
    text = re.sub(r"\[`?\.\./models/([^`\]]+)`?\]\(\.\./models/[^)]+\)", r"`models/\1` (repository)", text)
    return text


sections, toc = [], []
for p in SPECS:
    num = p.name[:2]
    src = fix_links(p.read_text(encoding="utf-8"))
    title = src.splitlines()[0].lstrip("# ").strip()
    body = markdown.markdown(src, extensions=["tables", "fenced_code", "sane_lists"])
    body = body.replace("<table>", '<div class="scroll"><table class="reg">').replace("</table>", "</table></div>")
    sections.append(f'<section class="vol" id="vol-{num}">{body}<p class="top"><a href="#toc">Back to contents</a></p></section>')
    toc.append(f'<li><a href="#vol-{num}">{html.escape(title)}</a></li>')

page = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ATC-1 Specifications</title>
<meta name="claude:search" content="The full Revision A engineering specification set for the ATC-1 twin-core GPU test chip and its production reference: research audit and alternatives, requirements, architecture, ISA, RTL, arithmetic, clocks, power, physical design, timing, packaging, PCB, bill of materials, thermal, firmware, verification, test, yield, reliability and economics, set as one long technical document with a contents list.">
<link rel="stylesheet" href="vendor/fonts/archivo.css">
<link rel="stylesheet" href="css/blueprint.css">
<style>
.doc {{ max-width: 1000px; margin: 0 auto; padding: 24px var(--gutter) 64px; }}
.doc h1 {{ margin-top: 1.4em; padding-top: 0.6em; border-top: 3px solid var(--red); font-size: clamp(26px, 3.4vw, 38px); }}
.doc h2 {{ margin-top: 1.4em; font-size: clamp(20px, 2.4vw, 26px); }}
.doc h3 {{ margin-top: 1.2em; }}
.doc table.reg {{ font-size: 14px; margin: 0.6em 0 1.2em; }}
.doc table.reg td:first-child {{ white-space: normal; font-weight: 500; }}
.doc code {{ font-size: 0.92em; background: color-mix(in srgb, var(--ink) 7%, transparent); padding: 1px 4px; border-radius: 3px; overflow-wrap: anywhere; }}
.doc pre {{ background: #0e3a66; color: #eaf3ff; padding: 14px; border-radius: 6px; overflow-x: auto; font-size: 13px; line-height: 1.45; }}
.doc pre code {{ background: none; padding: 0; }}
.doc li {{ margin: 0.2em 0; }}
.toc {{ columns: 2 300px; padding-left: 1.2em; }}
.top {{ font-size: 14px; }}
</style>
</head>
<body>
<header class="site-nav">
  <a class="brand" href="index.html"><svg viewBox="0 0 26 26" aria-hidden="true"><rect x="2" y="2" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M8 8h4v4H8zM14 8h4v4h-4zM8 14h4v4H8zM14 14h4v4h-4z" fill="currentColor"/></svg>ATC-1</a>
  <nav aria-label="Site"><a href="index.html">Assembly</a><a href="index.html#configurator">Configurator</a><a href="fab.html">The fab</a><a href="game.html">Run the company</a><a href="specs.html" aria-current="page">Specifications</a><a href="index.html#register">Register</a><a href="https://mathematical-index.ample.run/" class="mi">Mathematical Index ↗</a></nav>
</header>
<main class="doc">
  <h2 id="toc" style="margin-top:0.6em">Contents</h2>
  <ol class="toc" start="0">{''.join(toc)}</ol>
  {''.join(sections)}
</main>
<footer class="site-foot"><p>Generated from <code>specs/*.md</code> by <code>site/tools/build_specs.py</code>. Revision B, 8 December 2026.</p></footer>
</body>
</html>
"""
# link check: every #anchor and relative file link must resolve
ids = set(re.findall(r'id="([^"]+)"', page))
data = ROOT / "site" / "data"
data.mkdir(exist_ok=True)
for csv in (ROOT / "specs").glob("*.csv"):
    shutil.copy(csv, data / csv.name)
bad = []
for href in re.findall(r'href="([^"]+)"', page):
    if href.startswith(("http://", "https://", "mailto:")):
        continue
    path, _, frag = href.partition("#")
    if not path and frag not in ids:
        bad.append(href)
    elif path and not (ROOT / "site" / path).exists():
        bad.append(href)
if bad:
    sys.exit(f"broken links: {sorted(set(bad))}")
OUT.write_text(page, encoding="utf-8")
print(f"wrote {OUT} ({len(page):,} bytes, {len(SPECS)} volumes)")

# Mathematical Index: Transistors and NandtoTetris topics

Copy of the topic data published at https://mathematical-index.ample.run/ (topics 17 and 18).

- `data/additions.json`: the site's added-topic file. It now includes **Transistors** (42 works, 2020 back to Shannon 1938) and **Arithmetica Universalis: from universal arithmetic to arithmetic processors** (33 works, 2026 back to Euripides' Medea, 431 BC; the deus ex machina is the source). It was first titled NandtoTetris.
- `tools/build.py`: builds both records, their plain accounts, and two figures (`switches`, and `libra`, which draws `img/justitia.svg`: a woman in chiton and himation, a laurel wreath behind her head, holding golden scales; made by `tools/justitia.py`) patched into the site's `index.js`. `tools/n2t_topic.py` holds the NandtoTetris part.
- `tools/doi.py`: checks each DOI against Crossref (`python3 doi.py <doi> ...` or `q:<search terms>`). Every DOI in both trails was resolved this way before publishing.

Trails run newest to oldest, as in every topic in the index. Each entry names what it rests on from the entries below it, so reading down reduces a device to the earlier results it needs.
The scripts read and write absolute scratch paths (`SRC`, `OUT`). Change these to rebuild elsewhere.

## The Art of Computer Programming (topic 19)

- 84 works, from Fascicle 7 (2025) back to Old Babylonian tablets: Knuth's own papers and volumes, plus all 55 works of the supplied ledger (`taocp-ledger/ledger.json`).
- Every entry is filed in one of 15 pigeonholes, mapped by subject to a volume of the series, and stated three ways: a categorical sentence, a condition (if the task is this, the method is that), and a conclusion shown as interface (∴ result, with tags). Chips above the trail filter by pigeonhole; the figure is a cabinet of the pigeonholes set in type.
- `tools/taocp_topic.py` holds the records; `tools/taocp_build.py` adds the topic and the trail renderer to `index.js`.

## Common Laws of Artificial Systems (`common-laws/`)

- Ten proposed organising principles, which are not claims of new scientific laws, and 23 subjects. Each subject has one governing principle, a problem sentence, a method condition, an application conclusion and references.
- `ledger.json` holds 38 records, each with a permanent id (CL-001…), a citation checked against Crossref or the publisher, its date, its classification, a statement and its predecessor ids. The page traverses this ancestry recursively.
- 16 interactive demonstrations are in `demos.js`.
- No books are hosted. TAOCP links go to Knuth's series page.
- `tools/common_laws.py` builds the page. Run it after `build.py`.

## Software capitalization (`nandtotetris/capitalization.html`)

A shorter rewrite of the supplied report, in the same three forms: each section gives its rule in one sentence, its conditions in a paragraph, and its conclusion in a ∴ box. The charts use plain SVG instead of d3. Figures are cited to HBS case 526-011, exhibits 4a and 4c.

## The game

Each screen of the Index Manufacturing game (`site/js/game/ui.js`) now has a "Where the data is" line, linking only to the pages that hold that screen's numbers.

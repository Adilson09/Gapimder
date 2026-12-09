# Mathematical Index: Transistors and NandtoTetris topics

Copy of the topic data published at https://mathematical-index.ample.run/ (topics 17 and 18).

- `data/additions.json`: the site's added-topic file. It now includes **Transistors** (42 works, 2020 back to Shannon 1938) and **Arithmetica Universalis: from universal arithmetic to arithmetic processors** (33 works, 2026 back to Euripides' Medea, 431 BC; the deus ex machina is the source). It was first titled NandtoTetris.
- `tools/build.py`: builds both records, their plain accounts, and two figures (`switches`, and `libra`, which draws `img/justitia.svg`: a woman in chiton and himation, a laurel wreath behind her head, holding golden scales; made by `tools/justitia.py`) patched into the site's `index.js`. `tools/n2t_topic.py` holds the NandtoTetris part.
- `tools/doi.py`: checks each DOI against Crossref (`python3 doi.py <doi> ...` or `q:<search terms>`). Every DOI in both trails was resolved this way before publishing.

Trails run newest to oldest, as in every topic in the index. Each entry names what it rests on from the entries below it, so reading down reduces a device to the earlier results it needs.
The scripts read and write absolute scratch paths (`SRC`, `OUT`). Change these to rebuild elsewhere.

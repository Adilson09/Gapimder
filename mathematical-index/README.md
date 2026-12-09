# Mathematical Index (site source)

Static site deployed on Ample as `mathematical-index` (https://mathematical-index.ample.run).
This folder is the uploaded site plus these updates:

- **Topic 17, "Value chain and the accounting cycle"**: record, plain-terms account and the `ledger` figure. These are in `data/additions.json` and `index.js`. The source is the research note in `research/value-chain-accounting-cycle.pdf`.
- **Particle Car Drive Lab** (`drivelab/`): the app from `../sim/index.html`, with cars loaded from files placed beside it. There is also a home-page section (`#drivelab`), a header link and a nav link.

The three car GLBs are not duplicated here. To deploy, copy them from `../sim/`
(`particle_car.glb`, `particle_car_detailed.glb`, `concept_car.glb`) into `drivelab/`.
A few large Aurivane assets exist only on the live deployment. Edit the live app file by file
(an Ample workspace made from the app) rather than replacing the whole source with this folder.

## Deployed 2026-12-09 (all branches combined)

The live site now carries everything from this folder plus work from two other branches:

- **From the live site (modest-gauss branch):** topic *Arithmetica Universalis* (formerly NandtoTetris) and its `libra` figure, `img/justitia.svg`.
- **From this branch:** topic 17 (value chain and accounting cycle) with the `ledger` figure, the Drive Lab and its home-page section, the Aurivane WebGL 2 ultra tier, detail layer and business module, and the cross at the top of the home page that plays DJO's *Back On You* (`audio/back-on-you.mp3`, not yet supplied).
- **From the inspiring-cori branch:** Borealis S1 (`aurivane/borealis.html`, `aurivane/js/borealis/`, `aurivane/data/borealis/`) and the Aurivane-styled Drive Lab with the Borealis chassis (`aurivane/drivelab.html`). Its redirect from `drivelab/` was left out: `drivelab/index.html` is the newer lab. On Ample, the Borealis presentation PNG is a 256-colour copy (0.8 MB) because the workspace was at its size limit.

The live copies of `aurivane/data/assets.json`, `aurivane/js/car/load.js` and `aurivane/js/recon/load-webgl.js` are kept: the large Aurivane models are served from `aurivane/assets/`, not from `/_blob/` links.

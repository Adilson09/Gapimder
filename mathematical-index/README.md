# Mathematical Index (site source)

Static site deployed on Ample as `mathematical-index` (https://mathematical-index.ample.run).
This folder is the uploaded site plus these updates:

- **Topic 17, "Value chain and the accounting cycle"**: record, plain-terms account and the `ledger` figure. These are in `data/additions.json` and `index.js`. The source is the research note in `research/value-chain-accounting-cycle.pdf`.
- **Particle Car Drive Lab** (`drivelab/`): the app from `../sim/index.html`, with cars loaded from files placed beside it. There is also a home-page section (`#drivelab`), a header link and a nav link.

The three car GLBs are not duplicated here. To deploy, copy them from `../sim/`
(`particle_car.glb`, `particle_car_detailed.glb`, `concept_car.glb`) into `drivelab/`.
A few large Aurivane assets exist only on the live deployment. Edit the live app file by file
(an Ample workspace made from the app) rather than replacing the whole source with this folder.

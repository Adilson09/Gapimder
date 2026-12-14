# Gapimder

## Blueprint graphs (`blueprint/`)

We draw Unreal Engine Blueprint graphs as web pages with HTML, CSS and D3.js. `blueprint/README.md` has the full format.

- A new graph is a new data file, `blueprint/graphs/<id>.js` (copy the template in the README), plus one `<script>` line in `blueprint/index.html`. Don't write a new page or renderer per graph.
- When working from a screenshot of the editor: one variant (`Original`, badge `bad`) for what is shown, with numbered issues. If fixes are asked for, add a variant (`Fixed`, badge `ok`) whose badge numbers match the issues they fix. Where pin types aren't visible, guess them and say so in `note`.
- Check with `cd blueprint && npm install && npm run shot`, then look at the PNGs in `blueprint/.shots/`. The script loads d3 locally, because the CDN may be blocked in the sandbox.
- Publish with `publish_files` to the existing artifact (slug `41dfc82a-437e-4796-b983-d27a6c8f67a8`). Send `index.html`, `bp.js`, `bp.css` and every `graphs/*.js` file, at the same relative paths.
- Renderer changes go in `blueprint/bp.js` and `blueprint/bp.css` and apply to every graph. Afterwards, re-run the screenshots for all graphs.

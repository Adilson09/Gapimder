// Specifications tab: the Saguenay's specification tables, a powertrain comparison with the chosen one
// marked, and the Laurentide build card with its disclaimer. DOM only.
import { SAGUENAY, ENGINES, BUILDER, fmtCAD, fmtNum } from '../data/brand.js';
import { esc } from './ui.js';
import { caSpell } from './model.js';

const plain = (s) => String(s || '').replace(/\s*\(concept\)/gi, '');

export function renderSpecs(root, cfg) {
  let h = '<div class="spec"><h2>Specifications</h2>';
  h += `<h3>Powertrains</h3><table class="stack cmp"><thead><tr><th>Powertrain</th><th class="r">Power</th><th class="r">Torque</th><th class="r">0 to 100</th><th class="r">Top speed</th></tr></thead><tbody>`;
  for (const e of ENGINES) {
    const on = e.id === cfg.engine;
    h += `<tr${on ? ' class="on" aria-current="true"' : ''}><td data-l="">${esc(e.short)}${on ? ' <span class="small">chosen</span>' : ''}</td><td class="r num" data-l="Power">${e.powerKw} kW</td><td class="r num" data-l="Torque">${fmtNum(e.torqueNm)} Nm</td><td class="r num" data-l="0 to 100 km/h">${e.zeroTo100} s</td><td class="r num" data-l="Top speed">${e.topKmh} km/h</td></tr>`;
  }
  h += '</tbody></table>';
  const e = ENGINES.find((x) => x.id === cfg.engine) || ENGINES[0];
  const gears = e.gears.length > 1 ? `${e.gears.length}-speed automatic, final drive ${e.final.toFixed(2)}:1` : `Single-speed reduction, ${e.final.toFixed(1)}:1`;
  const kv = [
    ['Layout', e.layout], ['Aspiration and drive', e.aspiration], ['Power', `${e.powerKw} kW (${e.powerHp} hp)`], ['Torque', `${fmtNum(e.torqueNm)} Nm`],
    ['Transmission', gears], ['Consumption', plain(e.fuel)], ['Battery', e.battery], ['Curb weight', `${fmtNum(e.massKg)} kg`],
    ['Option price', e.priceCAD ? '+' + fmtCAD(e.priceCAD) : 'Included'],
  ];
  h += `<h3>${esc(e.name)}</h3><table class="kv"><tbody>${kv.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
  for (const [group, list] of Object.entries(SAGUENAY.specs)) {
    h += `<h3>${esc(group)}</h3><table class="kv"><tbody>${list.map(([k, v]) => `<tr><td>${esc(caSpell(plain(k)))}</td><td>${esc(caSpell(v))}</td></tr>`).join('')}</tbody></table>`;
  }
  h += `<section class="builder-card" aria-labelledby="builderH"><h3 id="builderH">Built by Laurentide in Linz</h3><ul>${BUILDER.model.map((m) => `<li>${esc(m)}</li>`).join('')}</ul><p class="builder-note"><strong>About Laurentide.</strong> ${esc(BUILDER.disclaimer)} ${esc(BUILDER.reality)}</p></section>`;
  h += '<p class="note concept">All figures on this page are concept values for a fictional vehicle, not test or homologation results.</p></div>';
  root.innerHTML = h;
}

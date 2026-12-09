// Aurivane upper grille for the Saguenay: an original design that fills the empty upper-grille opening
// (SAGUENAY_GEOMETRY.grilleBox). A wide, low aperture of eleven fine horizontal blades whose leading edges carry
// a gentle travelling wave (like wind across the fjord), a slim satin frame with large corner radii, an
// illuminated light blade along the top edge that joins the two headlamp signatures, and the Aurivane mark
// (the A with its vane bar) small at the centre.
//
// API:
//   buildGrille({ finish = 'satin', paint } = {}) -> THREE.Group named 'Aurivane_Grille' (GLB coordinates;
//     add it to the car's Body_Assembly group or the car root). `paint` is the body paint material, used by the
//     'body' finish.
//   setGrilleFinish(group, finish)  finish: 'satin' (satin aluminium) | 'dark' (dark chrome, Ombre package) | 'body'
//   GRILLE_FINISHES: ids and names.
import { THREE } from '../core/gfx.js';
import { SAGUENAY_GEOMETRY } from '../data/brand.js';

export const GRILLE_FINISHES = [
  { id: 'satin', name: 'Satin aluminium' },
  { id: 'dark', name: 'Dark chrome' },
  { id: 'body', name: 'Body colour' },
];

let shared = null;
function materials() {
  if (shared) return shared;
  shared = {
    satin: new THREE.MeshPhysicalNodeMaterial({ name: 'grilleSatin', color: 0xc4c9ce, metalness: 1, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 }),
    dark: new THREE.MeshPhysicalNodeMaterial({ name: 'grilleDark', color: 0x2a2d31, metalness: 1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }),
    mark: new THREE.MeshStandardNodeMaterial({ name: 'grilleMark', color: 0xe6eaee, metalness: 1, roughness: 0.08 }),
    markDark: new THREE.MeshStandardNodeMaterial({ name: 'grilleMarkDark', color: 0x15171a, metalness: 1, roughness: 0.18 }),
    back: new THREE.MeshStandardNodeMaterial({ name: 'grilleBacking', color: 0x050607, metalness: 0, roughness: 0.85, side: THREE.DoubleSide }),
    light: new THREE.MeshStandardNodeMaterial({ name: 'grilleLight', color: 0xffffff, emissive: 0xe8f6ff, emissiveIntensity: 3.4, roughness: 0.25 }),
    lens: new THREE.MeshPhysicalNodeMaterial({ name: 'grilleLens', color: 0x111417, metalness: 0, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.45, depthWrite: false }),
  };
  return shared;
}

// Rounded-rectangle outline in the (z, y) plane, as a Shape.
function roundRect(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// The Aurivane mark (SPEC: path "M16 3 29 27h-6.5L16 14.5 9.5 27H3z" with a vane bar at y 20.5), extruded.
function markGeometry(height) {
  const k = height / 24; // the A spans y 3..27 in the 32-unit icon
  const P = (x, y) => new THREE.Vector2((x - 16) * k, (15 - y) * k);
  const a = new THREE.Shape([P(16, 3), P(29, 27), P(22.5, 27), P(16, 14.5), P(9.5, 27), P(3, 27)]);
  const bar = new THREE.Shape([P(3.5, 19.3), P(28.5, 19.3), P(28.5, 21.7), P(3.5, 21.7)]);
  const opts = { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 4 };
  const g1 = new THREE.ExtrudeGeometry(a, opts), g2 = new THREE.ExtrudeGeometry(bar, opts);
  return [g1, g2];
}

export function buildGrille({ finish = 'satin', paint = null } = {}) {
  const M = materials();
  const box = SAGUENAY_GEOMETRY.grilleBox;
  const group = new THREE.Group();
  group.name = 'Aurivane_Grille';
  // Aperture: between the headlamp housings (z ±0.54) and from the bumper top to the hood line.
  const W = 1.07, H = 0.288, yC = 0.937, xFace = 2.392, depth = 0.04;
  const frameW = 0.014, radius = 0.07;
  group.position.set(xFace, yC, 0);
  group.userData = { finish, paint };

  // Frame: outline ring extruded towards the car (+x is forward, so extrude along -x).
  const outer = roundRect(W, H, radius);
  const inner = roundRect(W - frameW * 2, H - frameW * 2, radius - frameW * 0.8);
  outer.holes.push(new THREE.Path(inner.getPoints(12).reverse()));
  const frameGeo = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 3, curveSegments: 12 });
  // Shape lies in XY with extrusion along +Z: map shape x -> car z, shape y -> car y, extrusion -> car -x.
  frameGeo.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  const frame = new THREE.Mesh(frameGeo, M.satin); frame.name = 'Grille_Frame';
  group.add(frame);

  // Backing: matte black, set back in the aperture.
  const backGeo = new THREE.ShapeGeometry(inner, 8);
  backGeo.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  const back = new THREE.Mesh(backGeo, M.back); back.position.x = -0.033; back.name = 'Grille_Backing';
  back.rotation.y = 0; group.add(back);

  // Blades: eleven, each a thin swept section whose leading edge follows a travelling wave.
  const blades = new THREE.Group(); blades.name = 'Grille_Blades';
  const N = 11, innerH = H - frameW * 2 - 0.018;
  const segs = 96;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const y = -innerH / 2 + t * innerH;
    // Width follows the rounded aperture so blade ends tuck into the frame radius.
    const edge = Math.abs(y) > (H / 2 - radius) ? radius - Math.sqrt(Math.max(0, radius * radius - Math.pow(Math.abs(y) - (H / 2 - radius), 2))) : 0;
    const bw = W - frameW * 2 - 0.004 - edge * 2;
    const geo = new THREE.BoxGeometry(0.026, 0.0052, bw, 1, 1, segs);
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const z = pos.getZ(v), x = pos.getX(v), yy = pos.getY(v);
      const u = z / (bw / 2);
      // Travelling wave: amplitude grows towards the centre, phase shifts row by row.
      const amp = 0.0075 * (0.35 + 0.65 * Math.cos(u * Math.PI / 2));
      const wave = amp * Math.sin(u * Math.PI * 2.2 + t * Math.PI * 1.15);
      const front = x > 0 ? 1 : 0;
      // Leading edge carries the wave, trailing edge stays straight; blades pitch down 8 degrees.
      pos.setX(v, x + wave * (0.4 + 0.6 * front));
      pos.setY(v, yy - x * 0.14);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M.satin);
    m.position.set(-0.018, y, 0); m.name = 'Grille_Blade_' + i;
    blades.add(m);
  }
  group.add(blades);

  // Illuminated light blade along the top edge, joining the headlamp DRL signatures (z ±0.577).
  const lightGeo = new THREE.BoxGeometry(0.008, 0.006, 1.17, 1, 1, 1);
  const light = new THREE.Mesh(lightGeo, M.light); light.name = 'Grille_Light_Blade';
  light.position.set(0.004, H / 2 + 0.0105, 0);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1.176), M.lens); lens.name = 'Grille_Light_Lens';
  lens.position.copy(light.position);
  group.add(light, lens);

  // The Aurivane mark, small, at the centre on a short vertical carrier.
  const mark = new THREE.Group(); mark.name = 'Grille_Aurivane_Mark';
  for (const g of markGeometry(0.068)) {
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
    const m = new THREE.Mesh(g, M.mark); m.name = 'Grille_Mark_Part'; mark.add(m);
  }
  mark.position.set(0.006, 0.004, 0);
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.094, 0.104), M.back);
  carrier.position.set(-0.012, 0.004, 0); carrier.name = 'Grille_Mark_Carrier';
  group.add(carrier, mark);

  setGrilleFinish(group, finish);
  return group;
}

export function setGrilleFinish(group, finish) {
  const M = materials();
  const paint = group.userData.paint;
  const f = finish === 'dark' || finish === 'body' ? finish : 'satin';
  group.userData.finish = f;
  const blade = f === 'dark' ? M.dark : f === 'body' && paint ? paint : M.satin;
  const frame = f === 'dark' ? M.dark : M.satin;
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name.startsWith('Grille_Blade')) o.material = blade;
    else if (o.name === 'Grille_Frame') o.material = f === 'body' ? M.dark : frame;
    else if (o.name === 'Grille_Mark_Part') o.material = f === 'dark' ? M.markDark : M.mark;
    o.userData.mat = o.material;
  });
}

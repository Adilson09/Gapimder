// Four-seat rear lounge: a procedural centre console over the middle rear seat (leather body and armrest,
// trim-veneer top with cupholders and a rear touch controller, a cooler behind a veneer door between the seat
// backs) and folding tables on the backs of the front seats. Five-seat layout shows the GLB bench as built.
import { THREE } from '../core/gfx.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const MIDDLE = /^(Rear_Headrest_1|Rear_Headrest_Post_1_|Rear_Seat_Insert_1|Rear_Cushion_Stitch_1|Rear_Buckle_Release_1|Rear_Centre_Armrest_Upright)/;

function rb(sx, sy, sz, r, x, y, z, rotZ = 0) {
  const g = new RoundedBoxGeometry(sx, sy, sz, 3, r);
  if (rotZ) g.rotateZ(rotZ);
  g.translate(x, y, z);
  return g;
}

export function buildLounge(car, mats) {
  const group = new THREE.Group(); group.name = 'Rear_Lounge_Console';
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mats[mat]); m.name = name; m.userData.slot = mat; m.userData.mat = mats[mat]; m.userData.part = 'Rear_Lounge_Console'; group.add(m); return m; };
  // Body and armrest.
  add(rb(0.5, 0.26, 0.29, 0.03, -0.97, 0.73, 0), 'leather', 'Lounge_Console_Body');
  add(rb(0.38, 0.06, 0.25, 0.025, -1.04, 0.885, 0), 'leatherAccent', 'Lounge_Armrest');
  add(rb(0.36, 0.006, 0.006, 0.002, -1.04, 0.915, 0.0), 'stitch', 'Lounge_Armrest_Stitch');
  // Front section: veneer top, cupholders, controller.
  add(rb(0.17, 0.03, 0.27, 0.01, -0.775, 0.855, 0, 0.12), 'wood', 'Lounge_Veneer_Top');
  for (const z of [-0.06, 0.06]) {
    const ring = new THREE.TorusGeometry(0.036, 0.005, 8, 28); ring.rotateX(Math.PI / 2); ring.translate(-0.745, 0.872, z);
    add(ring, 'satin', 'Lounge_Cupholder_Rim');
    const well = new THREE.CylinderGeometry(0.034, 0.03, 0.02, 24); well.translate(-0.745, 0.865, z);
    add(well, 'plastic', 'Lounge_Cupholder');
  }
  add(rb(0.11, 0.008, 0.16, 0.004, -0.835, 0.874, 0, 0.12), 'screen', 'Lounge_Rear_Controller');
  // Divider between the seat backs with the cooler door.
  add(rb(0.12, 0.42, 0.27, 0.025, -1.29, 0.99, 0), 'leather', 'Lounge_Divider');
  add(rb(0.012, 0.24, 0.2, 0.006, -1.228, 1.0, 0), 'wood', 'Lounge_Cooler_Door');
  add(rb(0.012, 0.012, 0.09, 0.004, -1.219, 1.1, 0), 'chrome', 'Lounge_Cooler_Handle');
  // Folding tables stowed on the front seat backs.
  for (const z of [-0.43, 0.43]) {
    add(rb(0.014, 0.25, 0.34, 0.01, -0.5, 1.06, z, -0.1), 'wood', 'Lounge_Folding_Table');
    add(rb(0.016, 0.012, 0.12, 0.004, -0.505, 1.19, z, -0.1), 'chrome', 'Lounge_Table_Latch');
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  car.root.add(group);
  const middle = [];
  car.root.traverse((o) => { if (o.isMesh && MIDDLE.test(o.name)) middle.push(o); });
  return {
    group,
    setSeats(n) {
      const lounge = n === 4;
      group.visible = lounge;
      for (const m of middle) m.visible = !lounge;
    },
  };
}

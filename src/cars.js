import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Model in millimetres. Each row describes z, half width, central deck and fender height.
const BODY = [
  [-443, 184, 136, 146], [-439, 200, 145, 153], [-426, 214, 149, 161],
  [-389, 223, 150, 172], [-344, 230, 150, 187], [-284, 232, 150, 197],
  [-230, 230, 150, 194], [-181, 222, 150, 178], [-124, 214, 148, 157],
  [ -36, 212, 145, 153], [ 54, 211, 142, 152], [115, 214, 139, 158],
  [ 180, 224, 134, 173], [230, 229, 124, 187], [270, 230, 116, 191],
  [ 310, 228, 108, 183], [350, 220, 100, 161], [388, 211, 92.4, 137],
  [ 422, 195,  86, 117], [448, 166,  80,  97], [460, 134,  75,  81],
  [ 467,  97,  65,  66]
];

// z, half width, canopy height
const GLASS = [
  [-243, 88, 149], [-225, 113, 169], [-169, 130, 224], [-126, 134, 252],
  [ -98, 134, 262], [ -56, 133, 268], [ -21, 132, 267], [8, 131, 259],
  [  30, 130, 249], [  80, 128, 218], [ 133, 120, 177], [166, 107, 148],
  [ 187,  80, 132]
];

function section(rows, z) {
  let i = 1;
  while (i < rows.length - 1 && z > rows[i][0]) i++;
  const a = rows[i - 1], b = rows[i];
  const t = (z - a[0]) / (b[0] - a[0]);
  return a.map((n, k) => n + (b[k] - n) * t);
}

function deck(x, z) {
  const [, w, h, shoulder] = section(BODY, z);
  const r = Math.abs(x) / w;
  return h + (shoulder - h) * THREE.MathUtils.smoothstep(r, .43, .83)
    - 11 * Math.max(0, (r - .91) / .09) ** 2;
}

function canopy(x, z) {
  const [, w, top] = section(GLASS, z);
  const sill = deck(x, z) - 1;
  return sill + (top - sill) * Math.sqrt(Math.max(0, 1 - (x / w) ** 4));
}

// Loft a grid of sections, retaining shared vertices for smooth reflections.
function surface(cols, rows, position) {
  const xyz = [], faces = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      xyz.push(...position(i / cols, j / rows));
      const a = j * (cols + 1) + i, b = a + cols + 1;
      if (i < cols && j < rows) faces.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

const DIGITS = [
  [[-31,34],[-6,54],[14,54],[14,-33],[31,-33],[31,-54],[-31,-54],[-31,-33],[-12,-33],[-12,20],[-31,9]],
  [[-37,34],[-19,54],[18,54],[36,36],[36,11],[-4,-30],[36,-30],[36,-54],[-37,-54],[-37,-32],[10,17],[10,30],[-11,30],[-11,17],[-37,17]],
  [[-35,54],[18,54],[36,37],[36,13],[25,2],[36,-9],[36,-37],[19,-54],[-36,-54],[-36,-31],[9,-31],[9,-10],[-21,-10],[-21,12],[9,12],[9,31],[-35,31]],
  [[-20,54],[5,54],[-16,-6],[8,-6],[8,23],[33,23],[33,-6],[42,-6],[42,-28],[33,-28],[33,-54],[8,-54],[8,-28],[-42,-28],[-42,-9]]
];

function contactShadow() {
  const g = surface(12, 18, (u, v) => [(u - .5) * .47, .002, (v - .5) * .94]);
  const rgba = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const r = (g.attributes.position.getX(i) / .235) ** 6 + (g.attributes.position.getZ(i) / .47) ** 6;
    rgba.push(0, 0, 0, .63 * Math.max(0, 1 - r ** .4));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false
  }));
}

/** +Z is the nose. The tyre contact patches are at y = 0. */
export const models=['GT Sprint','Rallye','Formel','Pickup']
export function createCar(color, number,model=0) {
  const car = new THREE.Group();
  car.name = `Slotcar ${number}`;
  const standard = (color, roughness, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const paint = standard(color, .23, .24);
  const glass = standard(0x0b192c, .13, .52);
  const rubber = standard(0x111217, .8);
  const trim = standard(0x10121a, .37, .22);
  const stripe = standard(0xfffcf4, .31, .06);
  const alloy = standard(0xc9d2dc, .26, .76);
  const lamp = new THREE.MeshStandardMaterial({
    color: 0xfffcf3, emissive: 0xfff1cc, emissiveIntensity: 1.4
  });
  const brake = new THREE.MeshStandardMaterial({
    color: 0x8e0007, emissive: 0xff0900, emissiveIntensity: .28
  });
  const batches = new Map();
  function add(material, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    geometry.deleteAttribute('uv');
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry.index ? geometry.toNonIndexed() : geometry);
  }
  function box(material, w, h, d, x, y, z, radius = 0, rx = 0, ry = 0, rz = 0) {
    const g = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d);
    add(material, g, x, y, z, rx, ry, rz);
  }

  if(model===0){
  // Wide wheel arches and a low, gently tapering nose.
  const hubs = [-278, 266];
  const arch = z => {
    const d = Math.min(...hubs.map(hub => Math.abs(z - hub)));
    if (d >= 94) return 37;
    return 81 + Math.sqrt(Math.max(0, 88 ** 2 - d ** 2))
      - 44 * THREE.MathUtils.smoothstep(d, 88, 94);
  };
  const stations = BODY.map(row => row[0]);
  for (const hub of hubs) {
    for (const offset of [26, 54, 72, 81, 86, 88, 91, 94]) stations.push(hub + offset, hub - offset);
  }
  stations.sort((a, b) => a - b);
  const station = v => stations[Math.round(v * (stations.length - 1))];
  add(paint, surface(24, stations.length - 1, (u, v) => {
    const z = station(v), x = (2 * u - 1) * section(BODY, z)[1];
    return [x, deck(x, z), z];
  }));
  for (const side of [-1, 1]) {
    add(paint, surface(2, stations.length - 1, (u, v) => {
      const z = station(v), [, w] = section(BODY, z);
      const k = side === 1 ? u : 1 - u;
      return [side * (w - 5 * k ** 3), THREE.MathUtils.lerp(deck(w, z), arch(z), k), z];
    }));
    const z = side === 1 ? 467 : -443;
    add(paint, surface(24, 1, (u, v) => {
      const top = side === 1 ? !v : v;
      const x = (2 * u - 1) * (section(BODY, z)[1] - (top ? 0 : 5));
      return [x, top ? deck(x, z) : 37, z];
    }));
  }
  box(trim, 371, 50, 849, 0, 57, -4, 12);
  box(trim, 382, 15, 110, 0, 35, -391, 7);
  const lip = [[368, 215], [393, 214], [427, 198], [452, 168], [464, 136], [470, 98]];
  const splitter = new THREE.Shape([
    ...lip.map(([z, x]) => new THREE.Vector2(x, -z)),
    ...lip.reverse().map(([z, x]) => new THREE.Vector2(-x, -z))
  ]);
  add(trim, new THREE.ExtrudeGeometry(splitter, {depth: 13, bevelEnabled: false}), 0, 27, 0, -Math.PI / 2);
  box(trim, 175, 23, 12, 0, 52, 463, 4);
  box(trim, 360, 43, 9, 0, 98, -441, 4);
  box(alloy, 184, 5, 6, 0, 72, -444);

  function panel(mat, z0, z1, range, height, lift, cols = 8, rows = 16) {
    add(mat, surface(cols, rows, (u, v) => {
      const z = THREE.MathUtils.lerp(z0, z1, v);
      const [left, right] = range(z), x = THREE.MathUtils.lerp(left, right, u);
      return [x, height(x, z) + lift, z];
    }));
  }
  panel(glass, -243, 187, z => {
    const w = section(GLASS, z)[1];
    return [-w, w];
  }, canopy, 0, 24, 34);
  panel(paint, -119, 18, () => [-96, 96], canopy, 2, 14, 12);
  for (const s of [-1, 1]) {
    // Narrow painted rails framing the windscreen and side windows.
    panel(paint, -240, 182, z => {
      const w = section(GLASS, z)[1];
      const x = s * w * (.70 + .22 * THREE.MathUtils.smoothstep(Math.abs(z + 48), 65, 196));
      return [x - 6, x + 6];
    }, canopy, 2.5, 3, 48);
  }
  for (const [a, b, h] of [[-440, -241, deck], [-119, 18, canopy], [186, 460, deck], [460, 466, deck]]) {
    for (const strip of [[-32, 32], [-49, -41], [41, 49]]) {
      panel(stripe, a, b, () => strip, h, h === deck ? 1.4 : 3.4, 1, b - a < 10 ? 1 : 21);
    }
  }

  // The number sits on the planar section of the hood. Vector contours keep it sharp.
  const badgePitch = Math.atan(.2) - Math.PI / 2;
  add(trim, new THREE.CircleGeometry(84, 40), 0, 115.3, 288, badgePitch);
  add(stripe, new THREE.CircleGeometry(78, 40), 0, 116.7, 288, badgePitch);
  const digit = new THREE.Shape(DIGITS[number - 1].map(([x, y]) => new THREE.Vector2(x + y * .11, y)));
  add(trim, new THREE.ShapeGeometry(digit), 0, 118, 288, badgePitch);

  for (const side of [-1, 1]) {
    box(trim, 37, 26, 355, side * 197, 42, -7, 6);
    box(stripe, 4, 10, 327, side * 216, 47, -7);
    box(trim, 9, 64, 87, side * 215, 97, -111, 4, 0, -side * .085);
    for (let i = 0; i < 3; i++) {
      box(alloy, 6, 4, 70, side * 220, 81 + i * 15, -111, 0, 0, -side * .085);
    }
    // Recessed headlight pods, paired light strips and tail lamps.
    const pod = width => z => {
      const x = side * (153 - .27 * (z - 369));
      return [x - width, x + width];
    };
    panel(trim, 344, 414, pod(34), deck, 2, 8, 10);
    panel(alloy, 349, 410, pod(29), deck, 3.5, 8, 10);
    for (const z of [356, 386]) panel(lamp, z, z + 18, pod(24), deck, 5, 7, 4);
    box(brake, 104, 24, 10, side * 124, 99, -445, 4);
    box(brake, 112, 12, 8, side * 127, 125, -442, 3);
    panel(brake, -388, -370, () => [side * 135 - 54, side * 135 + 54], deck, 2, 8, 2);
    box(trim, 23, 20, 29, side * 62, 54, -438, 5);
    // Slotted engine cover and wing supports.
    for (let i = 0; i < 4; i++) {
      const z = -363 + 27 * i;
      panel(trim, z, z + 13, () => [side * 124 - 41, side * 124 + 41], deck, 2, 8, 2);
    }
    box(trim, 10, 62, 33, side * 95, 179, -410, 2, -.24);
    box(paint, 10, 49, 80, side * 210, 218, -427, 4, .09);
    // Tyres, polished rim lips, recessed wheels and five spokes per wheel.
    for (const z of hubs) {
      const wheel = (mat, r, depth, offset) =>
        add(mat, new THREE.CylinderGeometry(r, r, depth, 28), side * offset, 81, z, 0, 0, Math.PI / 2);
      wheel(rubber, 81, 49, 209);
      wheel(alloy, 57, 6, 231);
      wheel(trim, 49, 3, 233);
      wheel(alloy, 14, 4, 233);
      for (let k = 0; k < 5; k++) {
        const t = (k / 5) * Math.PI * 2;
        box(alloy, 2, 45, 10, side * 234, 81 + 30 * Math.cos(t), z + 30 * Math.sin(t), 0, t);
      }
    }
  }
  box(paint, 420, 16, 69, 0, 215, -426, 6, .09);
  box(trim, 416, 5, 13, 0, 220, -458, 1, .09);
  box(stripe, 64, 2, 65, 0, 224, -426, 0, .09);

  }else{
    const formula=model===2,truck=model===3
    const r=truck?99:formula?87:83
    box(trim,formula?174:358,65,812,0,85,0,18)
    if(formula){
      box(paint,185,145,580,0,149,-98,48)
      box(stripe,43,9,306,0,140,261,4,.07)
      box(paint,108,74,332,0,100,266,25,.07)
      box(trim,416,21,111,0,45,392,9)
      box(paint,391,27,90,0,229,-397,8)
      box(trim,171,21,176,0,208,-181,10)
      add(glass,new THREE.SphereGeometry(73,16,12),0,219,8)
      for(const s of [-1,1]){
        box(paint,114,82,298,s*129,120,-44,27)
        box(trim,15,160,103,s*159,165,-398,6)
        box(stripe,17,68,124,s*198,66,396,4)
        for(const z of [-277,253])box(alloy,136,18,19,s*107,86,z)
      }
    }else{
      box(paint,412,147,847,0,157,0,45)
      box(trim,410,40,866,0,92,0,12)
      const z=truck?45:-66
      box(glass,354,141,truck?285:467,0,248,z,51)
      box(truck?paint:stripe,326,31,truck?225:379,0,318,z,15)
      box(trim,255,41,20,0,164,420,9)
      for(const s of [-1,1]){
        box(paint,16,114,22,s*174,254,z)
        box(stripe,34,6,181,s*53,232,296)
        for(const a of [-269,269])box(trim,41,46,216,s*199,195,a,16)
        box(paint,54,24,44,s*202,245,99,10)
      }
      if(truck){
        box(trim,342,17,261,0,232,-248,7)
        for(let i=-3;i<=3;i++)box(rubber,18,12,230,i*40,245,-247,4)
        box(alloy,314,26,25,0,347,106)
        for(const side of [-1,1])box(lamp,97,30,18,side*80,355,124,7)
      }else{
        box(trim,397,24,69,0,297,-379,6)
        for(const side of [-1,1])box(trim,12,76,45,side*135,257,-373,5)
        for(let j=0;j<4;j++)add(lamp,new THREE.CylinderGeometry(23,23,20,15),j*52-78,156,436,Math.PI/2)
      }
    }
    for(const s of [-1,1]){
      for(const z of [-269,269]){
        for(const [m,rad,width,x] of [[rubber,r,92,194],[alloy,r*.64,6,241],[trim,r*.4,8,244],[stripe,r*.13,6,248]]){
          add(m,new THREE.CylinderGeometry(rad,rad,width,24),x*s,r,z,0,0,Math.PI/2)
        }
      }
      box(lamp,55,30,14,s*145,formula?67:166,formula?450:419,6)
      box(brake,64,28,12,s*(formula?53:147),145,formula?-399:-421,4)
    }
    const badge=new THREE.Shape(DIGITS[number-1].map(([x,y])=>new THREE.Vector2(x,y)))
    const y=formula?220:336,z=formula?-169:truck?5:-64
    add(stripe,new THREE.CircleGeometry(76,32),0,y,z,-Math.PI/2)
    add(trim,new THREE.ShapeGeometry(badge),0,y+1,z,-Math.PI/2)
  }
  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts);
    geometry.scale(.001, .001, .001);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    car.add(mesh);
  }
  car.userData.contactShadow = contactShadow();
  car.add(car.userData.contactShadow);
  car.userData.setBraking = active => { brake.emissiveIntensity = active ? 5 : .28; };
  return car;
}

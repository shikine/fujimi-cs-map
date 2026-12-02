/* 3D view of a Jomon village: terrain from the 50 cm LiDAR DEM, dwellings placed and sized from the
   excavation report's plan, with a reconstructed pit dwelling (pit, posts, hearth, roof) on each.
   Data: site3d/<site>/data.js, terrain.bin and photo.webp, built by work/build_site3d.py. */
import * as THREE from './assets/three-lite.js';

const params = new URLSearchParams(location.search);
const D = (window.SITE3D || {})[params.get('site') || 'sori'] || window.SITE3D.sori;
const el = id => document.getElementById(id);
const narrow = matchMedia('(max-width:820px)');

// ---- what the report gives, and what is assumed (shown in the panel too) ----
const PHASES = {
  '初頭': {name: '中期初頭', sub: '九兵衛尾根期', colour: '#eeb1d8', posts: 7,
    text: '曽利のムラの始まり。住居は広場を囲む環状に並び、中央の広場は今の井戸尻考古館の北側の芝地とみられる。'},
  '前葉': {name: '中期前葉', sub: '狢沢・新道期', colour: '#d66fb6', posts: 7,
    text: '発掘された範囲で時期が分かる住居は3軒だけ。ムラが小さくなったか、この時期の住居が未調査の範囲にあるとみられる。'},
  '中葉': {name: '中期中葉', sub: '藤内・井戸尻期', colour: '#9c1f78', posts: 7,
    text: '井戸尻文化の最盛期。住居は再び増え、初頭と同じ範囲に重なって建てられる。'},
  '後葉': {name: '中期後葉', sub: '曽利期', colour: '#df8a1c', posts: 5,
    text: 'いちばん住居の多い時期。集落の中心は30〜40mほど南へ移り、考古館の南側にも広がる。「曽利式」土器の名の由来になった時期。'},
  '重複': {name: '時期が重なる住居', colour: '#a39a8e'},
  '不明': {name: '時期不明', colour: '#6d665e'},
};
const BUILT = ['初頭', '前葉', '中葉', '後葉'];
const PIT_DEPTH = 0.6;      // assumed: the walls left at 曽利 are only 10-20 cm, cut down by later farming
const ROOF_PITCH = 1.05;    // roof height / radius at the eaves, ~46 degrees (assumed)

// ---- scene ----
const canvas = el('view');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY = new THREE.Color('#cdd9df');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 350, 1300);
const camera = new THREE.PerspectiveCamera(50, 1, 0.2, 4000);
const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 0.05;
controls.maxDistance = 900;
controls.zoomToCursor = true;

const hemi = new THREE.HemisphereLight('#eef3f6', '#6b5a43', 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff3df', 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// ---- terrain ----
const n = D.n, half = D.size / 2, step = D.step;
const buf = await (await fetch(D.files.terrain)).arrayBuffer();
const cm = new Uint16Array(buf);
const cx = D.dwellings.reduce((s, d) => s + d.x, 0) / D.dwellings.length;
const cz = D.dwellings.reduce((s, d) => s + d.z, 0) / D.dwellings.length;
const raw = (i, j) => cm[Math.max(0, Math.min(n - 1, i)) * n + Math.max(0, Math.min(n - 1, j))] / 100;
const base = raw(Math.round((cz + half) / step), Math.round((cx + half) / step));
function height(x, z) {               // bilinear, metres relative to the village centre
  const fj = (x + half) / step, fi = (z + half) / step;
  const j = Math.floor(fj), i = Math.floor(fi), u = fj - j, v = fi - i;
  return raw(i, j) * (1 - u) * (1 - v) + raw(i, j + 1) * u * (1 - v) + raw(i + 1, j) * (1 - u) * v + raw(i + 1, j + 1) * u * v - base;
}
{
  const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = i * n + j;
    pos[k * 3] = j * step - half; pos[k * 3 + 1] = cm[k] / 100 - base; pos[k * 3 + 2] = i * step - half;
    uv[k * 2] = j / (n - 1); uv[k * 2 + 1] = 1 - i / (n - 1);
  }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let p = 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  var terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  terrainGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  terrainGeo.setIndex(new THREE.BufferAttribute(idx, 1));
  terrainGeo.computeVertexNormals();
}

// Canvas helpers
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Ground as imagined for the period: woodland, with clearings around the houses and at 井戸尻.
const TEX = 2048, sPx = TEX / D.size;
const idojiri = D.labels.find(l => l.text.startsWith('井戸尻'));
const clearings = D.dwellings.map(d => ({x: d.x, z: d.z, r: 16})).concat(idojiri ? [{x: idojiri.x, z: idojiri.z, r: 48}] : []);
const imagined = canvasTex(TEX, TEX, (g, w, h) => {
  g.fillStyle = '#4d5a33'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 60000; k++) {
    const v = rnd();
    g.fillStyle = v < .4 ? '#56613a' : v < .7 ? '#434f2c' : v < .9 ? '#5f5a3a' : '#3a4527';
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 2 + rnd() * 6, 0, 7); g.fill();
  }
  const px = (x, z) => [(x + half) * sPx, (z + half) * sPx];
  for (const c of clearings) {
    const [X, Y] = px(c.x, c.z), R = c.r * sPx;
    const gr = g.createRadialGradient(X, Y, R * .3, X, Y, R);
    gr.addColorStop(0, 'rgba(128,140,82,1)'); gr.addColorStop(1, 'rgba(128,140,82,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill();
  }
});
const photoTex = new THREE.TextureLoader().load(D.files.photo, () => requestRender());
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.anisotropy = 4;

// Pits cut through the ground: an alpha mask with the shown dwellings' circles.
const maskCanvas = document.createElement('canvas'); maskCanvas.width = maskCanvas.height = TEX;
const mask = new THREE.CanvasTexture(maskCanvas);
const groundMat = new THREE.MeshLambertMaterial({map: imagined, alphaMap: mask, alphaTest: 0.5});
const terrain = new THREE.Mesh(terrainGeo, groundMat);
terrain.receiveShadow = true;
scene.add(terrain);

// ---- materials ----
const thatch = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#9a7f4c'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 2600; k++) {
    const x = rnd() * w, y = rnd() * h, l = 10 + rnd() * 40, v = rnd();
    g.strokeStyle = v < .3 ? '#b4975e' : v < .6 ? '#84693b' : v < .85 ? '#a88d57' : '#6c5530';
    g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 3, y + l); g.stroke();
  }
  for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(60,45,20,.18)'; g.fillRect(0, y, w, 3); }
}, true);
const soil = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6f5b3f'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 3000; k++) {
    const v = rnd();
    g.fillStyle = v < .35 ? '#7c6a48' : v < .6 ? '#5f4d34' : v < .85 ? '#6b7040' : '#58663a';
    g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 7); g.fill();
  }
}, true);
const M = {
  thatch: new THREE.MeshLambertMaterial({map: thatch, side: THREE.DoubleSide}),
  earthRoof: new THREE.MeshLambertMaterial({map: soil, side: THREE.DoubleSide}),
  wall: new THREE.MeshLambertMaterial({color: '#7a6146', side: THREE.DoubleSide}),
  floor: new THREE.MeshLambertMaterial({color: '#5e4a35'}),
  wood: new THREE.MeshLambertMaterial({color: '#6b4e33'}),
  stone: new THREE.MeshLambertMaterial({color: '#8d8a82', flatShading: true}),
  fire: new THREE.MeshBasicMaterial({color: '#e8772e'}),
  door: new THREE.MeshBasicMaterial({color: '#20180f', side: THREE.DoubleSide}),
  pot: new THREE.MeshLambertMaterial({color: '#8a5a38'}),
  trunk: new THREE.MeshLambertMaterial({color: '#5a4a3a'}),
  crown: new THREE.MeshLambertMaterial({color: '#ffffff'}),
};
const G = {
  post: new THREE.CylinderGeometry(0.11, 0.13, 1, 8),
  stone: new THREE.DodecahedronGeometry(0.14),
  hood: new THREE.ConeGeometry(0.7, 0.55, 16, 1, true),
};

// ---- one reconstructed dwelling ----
function cylinderBetween(a, b, r, mat) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  m.position.copy(a).add(b).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  return m;
}
function porch(R, rim, mat) {
  // Small gabled entrance on the south side, its back end buried in the roof cone.
  const w = 1.3, hp = 1.45, front = R + 0.7, back = R - 1.7;
  const v = [[-w / 2, 0, front], [w / 2, 0, front], [0, hp, front], [-w / 2, 0, back], [w / 2, 0, back], [0, hp, back]];
  const roof = new THREE.BufferGeometry();
  const P = [0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2].flatMap(i => v[i]);
  roof.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  roof.computeVertexNormals();
  const tri = (a, b, c, z) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, 0, z, b, 0, z, 0, c, z], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2));
    g.computeVertexNormals();
    return g;
  };
  const grp = new THREE.Group();
  const r = new THREE.Mesh(roof, mat); r.castShadow = true; grp.add(r);
  grp.add(new THREE.Mesh(tri(-w / 2, w / 2, hp, front), mat));                 // thatched gable end
  grp.add(new THREE.Mesh(tri(-.36, .36, 1.05, front + .02), M.door));        // the doorway
  grp.position.y = rim - 0.05;
  return grp;
}
function dwelling(d) {
  const P = PHASES[d.phase] || {};
  const g = new THREE.Group();
  g.position.set(d.x, 0, d.z);
  // Pit: wall follows the ground at the rim, flat floor PIT_DEPTH below the mean rim height.
  const seg = 40, rims = [];
  for (let k = 0; k <= seg; k++) {
    const a = k / seg * Math.PI * 2;
    rims.push(height(d.x + Math.cos(a) * d.r, d.z + Math.sin(a) * d.r));
  }
  const rim = rims.reduce((s, v) => s + v, 0) / rims.length;
  const floor = Math.min(rim - PIT_DEPTH, Math.min(...rims) - 0.3);
  const wp = [];
  for (let k = 0; k < seg; k++) {
    const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
    const p0 = [Math.cos(a0) * d.r, Math.sin(a0) * d.r], p1 = [Math.cos(a1) * d.r, Math.sin(a1) * d.r];
    wp.push(p0[0], rims[k] + .02, p0[1], p0[0], floor, p0[1], p1[0], rims[k + 1] + .02, p1[1],
            p1[0], rims[k + 1] + .02, p1[1], p0[0], floor, p0[1], p1[0], floor, p1[1]);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  wall.computeVertexNormals();
  const pit = new THREE.Group();
  pit.add(new THREE.Mesh(wall, M.wall));
  const fl = new THREE.Mesh(new THREE.CircleGeometry(d.r, 40), M.floor);
  fl.rotation.x = -Math.PI / 2; fl.position.y = floor; fl.receiveShadow = true;
  pit.add(fl);
  // Hearth: stone-lined, a little north of the centre, open (stoke-hole) to the south.
  const hz = -0.18 * d.r;
  for (const [sx, sz] of [[-.45, -.4], [0, -.45], [.45, -.4], [-.5, 0], [.5, 0], [-.45, .4], [.45, .4]]) {
    const s = new THREE.Mesh(G.stone, M.stone);
    s.position.set(sx, floor + .07, hz + sz); s.rotation.set(rnd() * 3, rnd() * 3, 0); s.scale.set(1.3, .7, 1);
    pit.add(s);
  }
  const fire = new THREE.Mesh(new THREE.CircleGeometry(.28, 12), M.fire);
  fire.rotation.x = -Math.PI / 2; fire.position.set(0, floor + .03, hz); pit.add(fire);
  if (d.phase === '後葉') {   // buried jar at the entrance
    const jar = new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 6, 16), M.pot);
    jar.rotation.x = -Math.PI / 2; jar.position.set(0, floor + .03, d.r - .45); pit.add(jar);
  }
  // Posts: 7 in the early Middle Jomon, 5 in the 曽利 phase; two of them flank the south entrance.
  const np = d.r < 1.8 ? 4 : P.posts || 5, pr = .62 * d.r, beamY = rim + 1.5;
  const tops = [];
  const frame = new THREE.Group();
  for (let k = 0; k < np; k++) {
    const a = -Math.PI / 2 + k / np * Math.PI * 2 + (np % 2 ? 0 : Math.PI / np);
    const x = Math.cos(a) * pr, z = Math.sin(a) * pr;
    const post = new THREE.Mesh(G.post, M.wood);
    post.scale.y = beamY - floor + .1; post.position.set(x, (beamY + floor) / 2, z); post.castShadow = true;
    frame.add(post); tops.push(new THREE.Vector3(x, beamY, z));
  }
  for (let k = 0; k < np; k++) frame.add(cylinderBetween(tops[k], tops[(k + 1) % np], .09, M.wood));
  // Roof: a cone from the eaves just outside the pit, with a smoke hole and a small hood.
  const R = d.r + .6, H = R * ROOF_PITCH, apexY = rim + H;
  const rafters = new THREE.Group();
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2;
    rafters.add(cylinderBetween(new THREE.Vector3(Math.cos(a) * R, rim - .05, Math.sin(a) * R), new THREE.Vector3(0, apexY, 0), .05, M.wood));
  }
  const roofs = {};
  for (const [key, mat] of [['thatch', M.thatch], ['earth', M.earthRoof]]) {
    const r = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(.35, R, H * (1 - .35 / R), 32, 1, true), mat);
    cone.position.y = rim - .05 + H * (1 - .35 / R) / 2;
    cone.castShadow = true; cone.receiveShadow = true;
    if (mat.map) { cone.material = mat.clone(); cone.material.map = mat.map.clone(); cone.material.map.repeat.set(Math.round(R * 3), 2); cone.material.map.needsUpdate = true; }
    const hood = new THREE.Mesh(G.hood, mat); hood.position.y = apexY - .08; hood.castShadow = true;
    r.add(cone, hood, porch(R, rim, cone.material));
    roofs[key] = r;
  }
  g.add(pit, frame, rafters, roofs.thatch, roofs.earth);
  g.userData = {pit, frame, rafters, roofs, rim, d, posts: np, floor, apex: apexY, hz, R};
  g.traverse(o => { o.userData.house = g; });
  return g;
}

const houses = D.dwellings.map(d => {
  const g = BUILT.includes(d.phase) ? dwelling(d) : null;
  if (g) scene.add(g);
  return g;
});

// Outlines of every dwelling on the ground, coloured by phase (the "すべて" view and faint traces).
const rings = D.dwellings.map(d => {
  const pts = [];
  for (let k = 0; k < 48; k++) {
    const a = k / 48 * Math.PI * 2, x = d.x + Math.cos(a) * d.r, z = d.z + Math.sin(a) * d.r;
    pts.push(x, height(x, z) + .08, z);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const line = new THREE.LineLoop(geo, new THREE.LineBasicMaterial({color: (PHASES[d.phase] || {}).colour || '#666', transparent: true}));
  scene.add(line);
  return line;
});

// ---- woodland (imagined): deciduous trees outside the clearings ----
const trees = new THREE.Group();
{
  const cand = [];
  for (let k = 0; k < 14000 && cand.length < 3200; k++) {
    const x = (rnd() - .5) * D.size * .98, z = (rnd() - .5) * D.size * .98;
    if (clearings.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 3) ** 2)) continue;
    const s = Math.abs(height(x + 2, z) - height(x - 2, z)) + Math.abs(height(x, z + 2) - height(x, z - 2));
    if (s > 5) continue;
    cand.push([x, z]);
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .28, 1, 6), M.trunk, cand.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M.crown, cand.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  const greens = ['#4f6b33', '#5b7a3a', '#46602c', '#6a7f3e', '#3f5a2a'];
  cand.forEach(([x, z], k) => {
    const h = 9 + rnd() * 9, y = height(x, z);
    o.position.set(x, y + h * .3, z); o.rotation.set(0, 0, 0); o.scale.set(1, h * .6, 1); o.updateMatrix(); trunk.setMatrixAt(k, o.matrix);
    const w = 2.6 + rnd() * 2.4;
    o.position.set(x, y + h * .68, z); o.rotation.set(0, rnd() * 6, 0); o.scale.set(w, h * .38, w); o.updateMatrix(); crown.setMatrixAt(k, o.matrix);
    crown.setColorAt(k, col.set(greens[k % greens.length]));
  });
  trunk.castShadow = crown.castShadow = true;
  trees.add(trunk, crown);
  scene.add(trees);
}

// ---- labels ----
function label(text, x, z, lift) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const f = 44; g.font = `700 ${f}px "Yu Gothic UI","Hiragino Sans",sans-serif`;
  c.width = Math.ceil(g.measureText(text).width) + 36; c.height = f + 30;
  g.font = `700 ${f}px "Yu Gothic UI","Hiragino Sans",sans-serif`;
  g.fillStyle = 'rgba(255,253,248,.88)'; g.strokeStyle = 'rgba(43,36,28,.35)'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(2, 2, c.width - 4, c.height - 4, 14); g.fill(); g.stroke();
  g.fillStyle = '#2b241c'; g.textBaseline = 'middle'; g.fillText(text, 18, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, depthTest: false, sizeAttenuation: false}));
  s.scale.set(c.width / c.height * .045, .045, 1);
  s.position.set(x, height(x, z) + lift, z);
  s.renderOrder = 10;
  scene.add(s);
  return s;
}
const labels = D.labels.map(l => label(l.text, l.x, l.z, l.text === '百々川' ? 8 : 26));


// ---- daily life in and around the houses (an image; see the panel for what rests on the reports) ----
// Instanced parts are refilled on every apply() for the houses on show.
const tmpC = new THREE.Color(), O = new THREE.Object3D();
function inst(geo, mat, max, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, max);
  m.count = 0; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false;
  scene.add(m);
  return m;
}
function put(m, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, colour = null, rx = 0, rz = 0) {
  O.position.set(x, y, z); O.rotation.set(rx, ry, rz); O.scale.set(sx, sy, sz); O.updateMatrix();
  const i = m.count++;
  m.setMatrixAt(i, O.matrix);
  if (colour) m.setColorAt(i, tmpC.set(colour));
}
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Deep jar (深鉢) in the shape of the period: narrow base, swelling body, flared rim, about 60 cm tall.
const jarGeo = new THREE.LatheGeometry([[0, 0], [.1, 0], [.14, .08], [.2, .3], [.21, .42], [.18, .5], [.2, .56], [.25, .61], [.235, .62]]
  .map(([r, y]) => new THREE.Vector2(r, y)), 18);
const logGeo = new THREE.CylinderGeometry(.055, .065, 1, 6).rotateZ(Math.PI / 2);
const bodyGeo = new THREE.CylinderGeometry(.15, .27, 1, 10).translate(0, .5, 0);
const matTex = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#8c7450'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 * 4; x < w; x += 8) { g.fillStyle = '#76603f'; g.fillRect(x, y, 4, 4); }
}, true);
const L = {
  jar: inst(jarGeo, new THREE.MeshLambertMaterial({color: '#fff', side: THREE.DoubleSide}), 500),
  log: inst(logGeo, new THREE.MeshLambertMaterial({color: '#7a5a3c'}), 1500),
  stone: inst(new THREE.DodecahedronGeometry(.14), new THREE.MeshLambertMaterial({color: '#fff', flatShading: true}), 800),
  mat: inst(new THREE.BoxGeometry(1, .025, 1), new THREE.MeshLambertMaterial({map: matTex}), 200, false),
  hole: inst(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#1c140d'}), 120, false),
  body: inst(bodyGeo, new THREE.MeshLambertMaterial({color: '#fff'}), 260),
  head: inst(new THREE.SphereGeometry(.115, 12, 8), new THREE.MeshLambertMaterial({color: '#8d6449'}), 260),
  hair: inst(new THREE.SphereGeometry(.122, 12, 6, 0, Math.PI * 2, 0, Math.PI * .55), new THREE.MeshLambertMaterial({color: '#1d1712'}), 260),
};
const CLOTH = ['#7b5d3f', '#8e7553', '#6a523a', '#9a8260', '#5d4a37', '#857049'];
const POT = ['#8a5a38', '#7c5236', '#94663f', '#6f4a30'];
const STONE = ['#8d8a82', '#7f7b73', '#9a968c'];

// Flames: additive sprites that flicker. Glow: a soft light pool on the ground (dusk).
const flameTex = canvasTex(64, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h * .78, 2, w / 2, h * .7, h * .62);
  gr.addColorStop(0, 'rgba(255,246,190,1)'); gr.addColorStop(.25, 'rgba(255,184,70,.95)'); gr.addColorStop(.6, 'rgba(232,96,24,.5)'); gr.addColorStop(1, 'rgba(200,60,10,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2, 0); g.quadraticCurveTo(w * 1.02, h * .62, w / 2, h); g.quadraticCurveTo(-w * .02, h * .62, w / 2, 0); g.fill();
});
const glowTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,150,60,.9)'); gr.addColorStop(.4, 'rgba(255,120,40,.35)'); gr.addColorStop(1, 'rgba(255,100,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const flameMat = new THREE.SpriteMaterial({map: flameTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true});
const glowMat = new THREE.MeshBasicMaterial({map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true});
const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const flames = [], glows = [];
for (let k = 0; k < 64; k++) {
  const s = new THREE.Sprite(flameMat); s.visible = false; s.renderOrder = 5; scene.add(s); flames.push(s);
  const g = new THREE.Mesh(glowGeo, glowMat); g.visible = false; g.renderOrder = 4; scene.add(g); glows.push(g);
}
const fireLights = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ff9a4a', 0, 28, 2); scene.add(l); return l; });

// Smoke: one particle cloud; each particle's position is worked out in the shader from time and a seed.
const SMOKE_PER = 14, SMOKE_EMITTERS = 64, SMOKE_MAX = SMOKE_PER * SMOKE_EMITTERS;
const smokeTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const smokeGeo = new THREE.BufferGeometry();
const sOrigin = new Float32Array(SMOKE_MAX * 3), sSeed = new Float32Array(SMOKE_MAX), sPower = new Float32Array(SMOKE_MAX);
for (let i = 0; i < SMOKE_MAX; i++) sSeed[i] = (i % SMOKE_PER) / SMOKE_PER + Math.random() * .05;
smokeGeo.setAttribute('position', new THREE.BufferAttribute(sOrigin, 3));
smokeGeo.setAttribute('seed', new THREE.BufferAttribute(sSeed, 1));
smokeGeo.setAttribute('power', new THREE.BufferAttribute(sPower, 1));
const smokeMat = new THREE.ShaderMaterial({
  uniforms: {map: {value: smokeTex}, time: {value: 0}, scale: {value: 600}, tint: {value: new THREE.Color('#e4e3df')}, alpha: {value: .32}, wind: {value: new THREE.Vector2(.35, -.12)}},
  vertexShader: `uniform float time; uniform float scale; uniform vec2 wind; attribute float seed; attribute float power; varying float vAge;
    void main() {
      float life = 7.0, age = fract(time / life + seed), t = age * life;
      float s2 = fract(seed * 13.17 + 0.31), s3 = fract(seed * 7.31 + 0.77);
      vec3 p = position + vec3(wind.x * t + (s2 - .5) * 1.4 * age, (0.55 + 0.25 * power) * t, wind.y * t + (s3 - .5) * 1.4 * age);
      vAge = age;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (0.6 + age * 4.2) * (0.55 + 0.45 * power) * scale / -mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float alpha; varying float vAge;
    void main() {
      float a = texture2D(map, gl_PointCoord).a * alpha * smoothstep(0.0, 0.1, vAge) * (1.0 - vAge);
      if (a < 0.004) discard;
      gl_FragColor = vec4(tint, a);
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false,
});
const smoke = new THREE.Points(smokeGeo, smokeMat);
smoke.frustumCulled = false; smoke.renderOrder = 6;
scene.add(smoke);

let lifeFires = [];   // outdoor fires of the shown period, for the eye view
function person(x, y, z, face, seated, r) {
  const h = seated ? .58 : 1.08 + r() * .2, w = seated ? 1.3 : 1;
  put(L.body, x, y, z, face, w, h, w, CLOTH[Math.floor(r() * CLOTH.length)]);
  put(L.head, x, y + h + .09, z, face);
  put(L.hair, x, y + h + .1, z, face);
}
function fireAt(k, x, y, z, size) {
  const f = flames[k], g = glows[k];
  f.visible = g.visible = true;
  f.position.set(x, y + .32 * size, z); f.userData = {size, phase: k * 1.7};
  g.position.set(x, y + .04, z); g.scale.setScalar(5 * size);
}
// Open ground for the shared fires: far from the houses, not far from the village centre.
function openSpots(ds, n) {
  const cx = ds.reduce((s, d) => s + d.x, 0) / ds.length, cz = ds.reduce((s, d) => s + d.z, 0) / ds.length;
  const cand = [];
  for (let dx = -30; dx <= 30; dx += 1.5) for (let dz = -30; dz <= 30; dz += 1.5) {
    const x = cx + dx, z = cz + dz;
    const clear = Math.min(...ds.map(d => Math.hypot(d.x - x, d.z - z) - d.r - .6));
    if (clear < 4) continue;
    cand.push({x, z, score: Math.min(clear, 9) - .18 * Math.hypot(dx, dz)});
  }
  cand.sort((a, b) => b.score - a.score);
  const out = [];
  for (const c of cand) {
    if (out.length >= n) break;
    if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 14)) out.push(c);
  }
  return out;
}
function buildLife() {
  Object.values(L).forEach(m => { m.count = 0; });
  flames.forEach(f => { f.visible = false; }); glows.forEach(g => { g.visible = false; });
  fireLights.forEach(l => { l.visible = false; });
  let e = 0;
  const emit = (x, y, z, power) => {
    if (e >= SMOKE_EMITTERS) return;
    for (let i = e * SMOKE_PER; i < (e + 1) * SMOKE_PER; i++) { sOrigin[i * 3] = x; sOrigin[i * 3 + 1] = y; sOrigin[i * 3 + 2] = z; sPower[i] = power; }
    e++;
  };
  let nf = 0;
  lifeFires = [];
  if (life && phase !== 'all') {
    const shown = houses.filter(h => h && h.visible);
    for (const h of shown) {
      const u = h.userData, d = u.d, r = mulberry(Math.round(d.x * 100) ^ Math.round(d.z * 37));
      const at = (a, rad) => [d.x + Math.cos(a) * rad, d.z + Math.sin(a) * rad];
      const lit = r() < .8;
      // Outside: woodpile by the door, sometimes a jar and someone at the door.
      {
        const a = Math.PI / 2 + .62, [x, z] = at(a, u.R + .45), y = height(x, z);
        for (let row = 0; row < 2; row++) for (let k = 0; k < 4 - row; k++) {
          const off = (k - (3 - row) / 2) * .13;
          put(L.log, x + Math.cos(a) * off, y + .06 + row * .11, z + Math.sin(a) * off, -a + Math.PI / 2, .9 + r() * .3, 1, 1);
        }
        if (r() < .4) { const [jx, jz] = at(Math.PI / 2 - .55, u.R + .25); put(L.jar, jx, height(jx, jz), jz, r() * 6, .85, .85, .85, POT[Math.floor(r() * POT.length)]); }
        if (r() < .35) {
          const [px, pz] = at(Math.PI / 2 + (r() - .5) * .5, u.R + 1.2 + r() * 1.5);
          const seated = r() < .5;
          person(px, height(px, pz), pz, r() * 6, seated, r);
        }
      }
      if (roof === 'frame') {
        // Inside: fire and a jar on the hearth, jars along the back wall, a storage pit between the east
        // posts, a grinding slab with a pitted stone on the west, mats, and someone by the fire.
        const hx = d.x, hzz = d.z + u.hz, fy = u.floor;
        if (lit && nf < flames.length) { fireAt(nf++, hx, fy, hzz, .75); emit(hx, fy + .6, hzz, .5); }
        for (let k = 0; k < 3; k++) put(L.log, hx + (k - 1) * .12, fy + .05, hzz + .05, k * .7 - .7, .55, .8, .8);
        put(L.jar, hx, fy + .02, hzz, 0, .75, .75, .75, POT[0]);
        for (const a of [-Math.PI / 2 - .55, -Math.PI / 2 + .5]) {
          const [x, z] = at(a, d.r - .42); const s = .7 + r() * .3;
          put(L.jar, x, fy, z, r() * 6, s, s, s, POT[Math.floor(r() * POT.length)]);
        }
        { const [x, z] = at(.12, .68 * d.r); put(L.hole, x, fy + .012, z, 0, .3, 1, .3); }
        { const [x, z] = at(Math.PI, .6 * d.r);
          put(L.stone, x, fy + .05, z, r() * 3, 2.8, .55, 1.9, STONE[1]);
          put(L.stone, x + .1, fy + .14, z, r() * 3, .7, .6, .7, STONE[2]); }
        for (const a of [-Math.PI / 4, -3 * Math.PI / 4]) {
          const [x, z] = at(a, .62 * d.r); put(L.mat, x, fy + .015, z, -a + Math.PI / 2, 1.5, 1, .75);
        }
        if (r() < .6) person(hx - .95, fy, hzz + .1, Math.PI / 2, true, r);
      } else if (lit) {
        emit(d.x, u.apex + .15, d.z, 1);
      }
    }
    // Shared fires in the open ground, people sitting round them.
    const ds = D.dwellings.filter(d => d.phase === phase);
    const spots = openSpots(ds, ds.length >= 15 ? 3 : ds.length >= 6 ? 2 : 1);
    spots.forEach((s, k) => {
      const y = height(s.x, s.z), r = mulberry(k * 7919 + ds.length);
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; put(L.stone, s.x + Math.cos(a) * .55, y + .05, s.z + Math.sin(a) * .55, r() * 3, 1.2, .8, 1, STONE[i % 3]); }
      for (let i = 0; i < 4; i++) put(L.log, s.x, y + .1, s.z, i * .8, .9, 1.2, 1.2, null, 0, .25);
      if (nf < flames.length) fireAt(nf++, s.x, y, s.z, 1.25);
      emit(s.x, y + .9, s.z, 1.3);
      fireLights[k].position.set(s.x, y + 1.2, s.z); fireLights[k].visible = true;
      const n = 3 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) {
        const a = (i + r() * .4) / n * Math.PI * 2, px = s.x + Math.cos(a) * 1.7, pz = s.z + Math.sin(a) * 1.7;
        person(px, height(px, pz), pz, -a, i !== 0, r);
      }
      { const a = r() * 6, x = s.x + Math.cos(a) * 3, z = s.z + Math.sin(a) * 3;   // firewood
        for (let i = 0; i < 5; i++) put(L.log, x + (i % 3 - 1) * .14, height(x, z) + .06 + Math.floor(i / 3) * .11, z, a, 1.1, 1, 1); }
      lifeFires.push({x: s.x, y, z: s.z});
    });
  }
  Object.values(L).forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  smokeGeo.setDrawRange(0, e * SMOKE_PER);
  smokeGeo.attributes.position.needsUpdate = true; smokeGeo.attributes.power.needsUpdate = true;
  applyTime();
}

// Daylight or dusk.
function applyTime() {
  const dusk = timeOfDay === 'dusk';
  hemi.intensity = dusk ? .3 : 1.15; hemi.color.set(dusk ? '#8792ba' : '#eef3f6'); hemi.groundColor.set(dusk ? '#3a2c20' : '#6b5a43');
  sun.intensity = dusk ? .75 : 2.1; sun.color.set(dusk ? '#ff9a5c' : '#fff3df');
  SKY.set(dusk ? '#5a6382' : '#cdd9df'); scene.fog.color.copy(SKY);
  M.door.color.set(dusk ? '#b65a1c' : '#20180f');
  smokeMat.uniforms.tint.value.set(dusk ? '#9a9ca6' : '#e4e3df');
  smokeMat.uniforms.alpha.value = dusk ? .28 : .32;
  glows.forEach(g => { g.material.opacity = dusk ? 1 : .35; });
  fireLights.forEach(l => { l.intensity = dusk ? 45 : 0; });
  requestRender();
}

// ---- state ----
let phase = '初頭', roof = 'thatch', ground = 'imagined', showTrees = true, dirty = true, life = true, timeOfDay = 'day';
const requestRender = () => { dirty = true; };

function drawMask() {
  const g = maskCanvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, TEX, TEX);
  g.fillStyle = '#000';
  D.dwellings.forEach((d, k) => {
    if (!houses[k] || !houses[k].visible || roof !== 'frame') return;
    g.beginPath(); g.arc((d.x + half) * sPx, (d.z + half) * sPx, (d.r - .08) * sPx, 0, 7); g.fill();
  });
  mask.needsUpdate = true;
}

function apply() {
  const all = phase === 'all';
  houses.forEach((h, k) => {
    if (!h) return;
    h.visible = !all && D.dwellings[k].phase === phase;
    const u = h.userData;
    u.pit.visible = u.frame.visible = roof === 'frame';
    u.rafters.visible = roof === 'frame';
    u.roofs.thatch.visible = roof === 'thatch';
    u.roofs.earth.visible = roof === 'earth';
  });
  rings.forEach((r, k) => {
    const p = D.dwellings[k].phase, on = all || p === phase;
    r.visible = all || !on;          // traces of the other phases; in "all", every outline
    r.material.opacity = all ? 1 : .55;
    r.material.color.set(all ? PHASES[p].colour : '#fffdf6');
  });
  groundMat.map = ground === 'photo' ? photoTex : imagined;
  groundMat.needsUpdate = true;
  trees.visible = showTrees && ground === 'imagined';
  drawMask();
  buildLife();
  renderPanel();
  requestRender();
}

// ---- camera presets ----
function fly(pos, target) {
  camera.position.set(...pos); controls.target.set(...target);
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.update(); requestRender();
}
const village = () => {
  const ds = D.dwellings.filter(d => phase === 'all' || d.phase === phase);
  const x = ds.reduce((s, d) => s + d.x, 0) / ds.length, z = ds.reduce((s, d) => s + d.z, 0) / ds.length;
  return [x, height(x, z), z];
};
const VIEWS = {
  wide: () => { const [x, y, z] = village(); fly([x + 150, y + 120, z + 210], [x + 20, y, z - 10]); },
  above: () => { const [x, y, z] = village(); fly([x + 35, y + 55, z + 75], [x, y, z]); },
  eye: () => {
    if (lifeFires.length) {   // sit a little back from the shared fire; turning the view walks round it
      const f = lifeFires[0];
      camera.position.set(f.x + 4, f.y + 1.55, f.z + 5); controls.target.set(f.x, f.y + .9, f.z);
      controls.maxPolarAngle = Math.PI * .56;
      controls.update(); requestRender();
      return;
    }
    // Stand in the open ground of the village (the point farthest from every shown house, near its centre).
    const [x0, , z0] = village();
    const ds = D.dwellings.filter(d => phase === 'all' || d.phase === phase);
    let best = [x0, z0], bd = -1;
    for (let dx = -25; dx <= 25; dx += 1.5) for (let dz = -25; dz <= 25; dz += 1.5) {
      const x = x0 + dx, z = z0 + dz;
      const m = Math.min(...ds.map(d => Math.hypot(d.x - x, d.z - z) - d.r)) - .15 * Math.hypot(dx, dz);
      if (m > bd) { bd = m; best = [x, z]; }
    }
    const [x, z] = best, y = height(x, z) + 1.55;
    camera.position.set(x, y, z + .1); controls.target.set(x, y, z);
    controls.maxPolarAngle = Math.PI * .75;
    controls.update(); requestRender();
  },
};

// ---- panel ----
const counts = D.dwellings.reduce((o, d) => (o[d.phase] = (o[d.phase] || 0) + 1, o), {});
function renderPanel() {
  document.querySelectorAll('#phases button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === phase)));
  const P = PHASES[phase];
  el('ph-name').textContent = phase === 'all' ? '全時期の住居跡' : `${P.name}（${P.sub}）`;
  el('ph-count').textContent = phase === 'all' ? `${D.dwellings.length}軒` : `${counts[phase]}軒`;
  el('ph-text').textContent = phase === 'all'
    ? '図に描かれた住居すべての輪郭を、時期の色で地面に示しています。同じ場所に何度も建て替えられたことが分かります。'
    : P.text + ' ほかの時期の住居の位置は、地面の白い輪で示しています。';
  el('ph-legend').innerHTML = phase === 'all'
    ? Object.entries(PHASES).filter(([k]) => counts[k]).map(([k, p]) => `<span><i style="border-color:${p.colour}"></i>${p.name}${p.sub ? '（' + p.sub + '）' : ''} ${counts[k]}</span>`).join('')
    : '';
}
el('phases').innerHTML = BUILT.map(k => `<button type="button" data-id="${k}"><i style="background:${PHASES[k].colour}"></i>${PHASES[k].name}</button>`).join('') +
  '<button type="button" data-id="all"><i style="background:#2b241c"></i>すべて</button>';
el('phases').querySelectorAll('button').forEach(b => b.onclick = () => { phase = b.dataset.id; apply(); });
document.querySelectorAll('input[name=roof]').forEach(r => r.onchange = () => { roof = r.value; apply(); });
document.querySelectorAll('input[name=ground]').forEach(r => r.onchange = () => { ground = r.value; apply(); });
el('trees').onchange = e => { showTrees = e.target.checked; apply(); };
el('life').onchange = e => { life = e.target.checked; apply(); };
document.querySelectorAll('input[name=time]').forEach(r => r.onchange = () => { timeOfDay = r.value; applyTime(); });
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
  if (narrow.matches) el('panel').classList.remove('open');
  VIEWS[b.dataset.view]();
});
document.querySelector('.s3-grip').onclick = () => el('panel').classList.toggle('open');
el('site-name').textContent = D.name;

// ---- click a house: what we know about it, and go closer ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(houses.filter(h => h && h.visible), true).find(i => i.object.visible && i.object.userData.house);
  if (hit) showCard(hit.object.userData.house); else el('card').hidden = true;
});
function showCard(h) {
  const u = h.userData, d = u.d, P = PHASES[d.phase];
  el('card').innerHTML = `<button type="button" class="s3-x" aria-label="閉じる">×</button>
    <h3>${P.name}の住居<small>${P.sub}</small></h3>
    <p>直径およそ${(d.r * 2).toFixed(1)}m（報告書の図から）。床の広さ約${Math.round(Math.PI * d.r * d.r)}㎡。柱${u.posts}本・石囲炉${d.phase === '後葉' ? '・入口の埋甕' : ''}（推定）。</p>
    <button type="button" class="j-go" id="card-go">この住居に近づく</button>`;
  el('card').hidden = false;
  el('card').querySelector('.s3-x').onclick = () => { el('card').hidden = true; };
  el('card-go').onclick = () => {
    const R = d.r + .6;
    // Frame mode: look down into the pit over the doorway, so the hearth, pots and stones show.
    if (roof === 'frame') fly([d.x + R * .5, u.rim + R * 1.75, d.z + R * 1.45], [d.x, u.floor + .2, d.z - d.r * .1]);
    else fly([d.x + R * 1.6, u.rim + R * 1.5, d.z + R * 2.6], [d.x, u.rim + .4, d.z]);
  };
}

// ---- render loop ----
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // Phone: the panel sheet covers the lower part, so draw the view's centre higher up.
    if (narrow.matches) camera.setViewOffset(w, h, 0, Math.round(h * .2), w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); requestRender();
    smokeMat.uniforms.scale.value = canvas.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  }
}
// Sun from the south-west, its shadow box following the view target.
function placeSun() {
  const t = controls.target;
  if (timeOfDay === 'dusk') sun.position.set(t.x - 220, t.y + 55, t.z + 40); else sun.position.set(t.x - 90, t.y + 160, t.z + 120);
  sun.target.position.copy(t);
  const sc = sun.shadow.camera, ext = Math.min(220, Math.max(40, camera.position.distanceTo(t) * .9));
  sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 10; sc.far = 600; sc.updateProjectionMatrix();
}
controls.addEventListener('change', requestRender);
addEventListener('resize', resize);
let last = 0;
function loop(now) {
  requestAnimationFrame(loop);
  resize();
  controls.update();
  const animate = life && phase !== 'all';
  if (!dirty && !(animate && now - last > 33)) return;
  dirty = false; last = now;
  const t = now / 1000;
  smokeMat.uniforms.time.value = t;
  const dusk = timeOfDay === 'dusk';
  flames.forEach(f => {
    if (!f.visible) return;
    const {size, phase: p} = f.userData, k = 1 + .14 * Math.sin(t * 11 + p) + .08 * Math.sin(t * 17.3 + p * 2);
    f.scale.set(.55 * size * (2 - k) * (dusk ? 1.1 : 1), .85 * size * k * (dusk ? 1.15 : 1), 1);
  });
  fireLights.forEach((l, k) => { if (l.visible && dusk) l.intensity = 45 * (1 + .12 * Math.sin(t * 9 + k)); });
  placeSun();
  renderer.render(scene, camera);
}
apply();
VIEWS.wide();
requestAnimationFrame(loop);
el('loading').remove();

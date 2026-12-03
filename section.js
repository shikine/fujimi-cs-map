/* 輪切り: one straight line cut through a Jomon village, drawn as a cross-section you scroll along like a
   picture scroll. Ground: 50 cm LiDAR DEM (site3d/<site>/terrain.bin). Dwellings, their size and phase:
   the excavation report's plan (site3d/<site>/data.js), built the same way as in the 3D view.
   The houses are schematic sections through their centres and the soil thicknesses are schematic too;
   the page lists what rests on the reports and what is assumed. */
(async function () {
'use strict';
const params = new URLSearchParams(location.search);
const D = (window.SITE3D || {})[params.get('site') || 'sori'] || window.SITE3D.sori;
const el = id => document.getElementById(id);
const narrow = matchMedia('(max-width:820px)');
const FONT = '"Yu Gothic UI","Hiragino Sans","Meiryo",sans-serif';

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
const ORDER = ['初頭', '前葉', '中葉', '後葉', '重複', '不明'];
const BUILT = ORDER.slice(0, 4);
const PIT_DEPTH = .6, ROOF_PITCH = 1.05;   // assumed, as in the 3D view
const PLOUGH = .2, LOAM = .4, HARD = 1.4;   // schematic depths below today's ground (m): order from the report
const POSTHOLE = .55, STORE = .75;          // main post holes 30-58 cm below the floor (曽利 2025); storage pit assumed
const CLOTH = ['#7b5d3f', '#8e7553', '#6a523a', '#9a8260', '#5d4a37', '#857049'];
const POT = ['#8a5a38', '#7c5236', '#94663f', '#6f4a30'];
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, f) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`; };

// ---- terrain (metres, relative to the ground at the village centre) ----
const n = D.n, half = D.size / 2, step = D.step;
const cm = new Uint16Array(await (await fetch(D.files.terrain)).arrayBuffer());
const raw = (i, j) => cm[Math.max(0, Math.min(n - 1, i)) * n + Math.max(0, Math.min(n - 1, j))] / 100;
const vx = D.dwellings.reduce((s, d) => s + d.x, 0) / D.dwellings.length;
const vz = D.dwellings.reduce((s, d) => s + d.z, 0) / D.dwellings.length;
const base = raw(Math.round((vz + half) / step), Math.round((vx + half) / step));
function height(x, z) {
  const fj = (x + half) / step, fi = (z + half) / step;
  const j = Math.floor(fj), i = Math.floor(fi), u = fj - j, v = fi - i;
  return raw(i, j) * (1 - u) * (1 - v) + raw(i, j + 1) * u * (1 - v) + raw(i + 1, j) * (1 - u) * v + raw(i + 1, j + 1) * u * v - base;
}
const idojiri = D.labels.find(l => l.text.startsWith('井戸尻'));
const clearings = D.dwellings.map(d => ({x: d.x, z: d.z, r: 16})).concat(idojiri ? [{x: idojiri.x, z: idojiri.z, r: 48}] : []);
const inClearing = (x, z) => clearings.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r);

// ---- each dwelling, built as in the 3D view ----
const H = D.dwellings.map(d => {
  const rims = [];
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; rims.push(height(d.x + Math.cos(a) * d.r, d.z + Math.sin(a) * d.r)); }
  const rim = rims.reduce((s, v) => s + v, 0) / rims.length;
  const floor = Math.min(rim - PIT_DEPTH, Math.min(...rims) - .3);
  const np = d.r < 1.8 ? 4 : (PHASES[d.phase] || {}).posts || 5;
  const posts = [];
  for (let k = 0; k < np; k++) {
    const a = -Math.PI / 2 + k / np * Math.PI * 2 + (np % 2 ? 0 : Math.PI / np);
    posts.push([Math.cos(a) * .62 * d.r, Math.sin(a) * .62 * d.r]);
  }
  const R = d.r + .6, r = mulberry(Math.round(d.x * 100) ^ Math.round(d.z * 37));
  return {d, rim, floor, R, apex: rim + R * ROOF_PITCH, beam: rim + 1.5, np, posts, hz: -.18 * d.r,
    lit: r() < .8, r1: r(), r2: r(), r3: r(), r4: r()};
});
const counts = D.dwellings.reduce((o, d) => (o[d.phase] = (o[d.phase] || 0) + 1, o), {});

// ---- the cutting line: s runs along it, p is the distance behind it (we look towards +p) ----
const Ln = {x: 0, z: 0, th: 0, mode: 'auto'};
let dir = [1, 0], nrm = [0, -1], sMin = -100, sMax = 100;
const at = (s, p = 0) => [Ln.x + dir[0] * s + nrm[0] * p, Ln.z + dir[1] * s + nrm[1] * p];
const sOf = (x, z) => (x - Ln.x) * dir[0] + (z - Ln.z) * dir[1];
const pOf = (x, z) => (x - Ln.x) * nrm[0] + (z - Ln.z) * nrm[1];
const proj = ([lx, lz]) => [lx * dir[0] + lz * dir[1], lx * nrm[0] + lz * nrm[1]];
const ground = (s, p = 0) => { const [x, z] = at(s, p); return height(x, z); };
// The doorway faces south; it is in the cut only when the line runs (nearly) north-south. Returns its side.
const doorSide = () => Math.abs(dir[1]) > .85 ? Math.sign(dir[1]) : 0;
function setLine(x, z, th) {
  // th: bearing of +s in degrees from east, anticlockwise (map north up), in (-90, 90]
  Ln.x = x; Ln.z = z; Ln.th = th;
  const t = th * Math.PI / 180;
  dir = [Math.cos(t), -Math.sin(t)]; nrm = [-Math.sin(t), -Math.cos(t)];
  const lim = half - 2, ok = s => { const [px, pz] = at(s); return Math.abs(px) <= lim && Math.abs(pz) <= lim; };
  sMin = 0; while (sMin > -240 && ok(sMin - 1)) sMin--;
  sMax = 0; while (sMax < 240 && ok(sMax + 1)) sMax++;
}
// The line through one of the period's houses that cuts the most of them.
function bestLine(ph) {
  const P = H.filter(h => h.d.phase === ph);
  let best = null;
  for (let th = -87; th <= 90; th += 3) {
    const t = th * Math.PI / 180, nx = -Math.sin(t), nz = -Math.cos(t);
    for (const a of P) {
      let c = 0;
      for (const b of P) { const p = (b.d.x - a.d.x) * nx + (b.d.z - a.d.z) * nz; if (Math.abs(p) < b.d.r) c += 1 - .1 * Math.abs(p) / b.d.r; }
      if (!best || c > best.c) best = {c, x: a.d.x, z: a.d.z, th};
    }
  }
  return best;
}

// ---- state ----
let phase = '後葉', era = 'then', roof = 'thatch', life = true, time = 'day', labelsOn = true;
let cut = [], remains = [], behind = [], fires = [];
const SCALE0 = () => narrow.matches ? {then: 32, now: 70} : {then: 50, now: 110};
let scales = SCALE0();
let viewS = 0, scale = scales.then, viewY = null, targetS = null, dirty = true;

// Open ground for the shared fires, as in the 3D view.
function openSpots(ds, k) {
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
  for (const c of cand) { if (out.length >= k) break; if (out.every(o => Math.hypot(o.x - c.x, o.z - c.z) > 14)) out.push(c); }
  return out;
}
function classify() {
  const near = [], back = [];
  for (const h of H) {
    const s = sOf(h.d.x, h.d.z), p = pOf(h.d.x, h.d.z);
    if (s < sMin - h.R || s > sMax + h.R) continue;
    if (Math.abs(p) < h.d.r) near.push({h, s, p}); else if (p > 0 && p < 40) back.push({h, s, p});
  }
  // Two houses of one period side by side across the line: cut the one nearer the line.
  near.sort((a, b) => Math.abs(a.p) / a.h.d.r - Math.abs(b.p) / b.h.d.r);
  remains = [];
  for (const o of near) {
    if (remains.some(q => q.h.d.phase === o.h.d.phase && Math.abs(q.s - o.s) < q.h.R + o.h.R - .4)) { if (o.p > 0) back.push(o); continue; }
    remains.push(o);
  }
  remains.sort((a, b) => a.s - b.s);
  cut = remains.filter(o => o.h.d.phase === phase);
  behind = back.filter(o => o.h.d.phase === phase);
  const ds = D.dwellings.filter(d => d.phase === phase);
  fires = (ds.length ? openSpots(ds, ds.length >= 15 ? 3 : ds.length >= 6 ? 2 : 1) : [])
    .map(f => ({s: sOf(f.x, f.z), p: pOf(f.x, f.z)})).filter(f => Math.abs(f.p) < 10 && f.s > sMin + 4 && f.s < sMax - 4);
  if (!fires.length) {     // none near the line: light one in the widest gap between the cut houses
    let gap = null;
    for (let i = 0; i + 1 < cut.length; i++) {
      const a = cut[i].s + cut[i].h.R + 2.2, b = cut[i + 1].s - cut[i + 1].h.R - 2.2;
      if (b - a > 6 && (!gap || b - a > gap.w)) gap = {w: b - a, s: (a + b) / 2};
    }
    if (gap) fires = [{s: gap.s, p: 0}];
  }
  dirty = true;
}
function applyAuto() {
  const b = bestLine(phase);
  if (!b) return;
  setLine(b.x, b.z, b.th); classify();
  const mid = cut.length ? (cut[0].s + cut[cut.length - 1].s) / 2 : 0;
  const c = cut.reduce((m, o) => !m || Math.abs(o.s - mid) < Math.abs(m.s - mid) ? o : m, null);
  viewS = c ? c.s : 0; targetS = null;
}

// ---- drawing ----
const cv = el('view'), g = cv.getContext('2d');
const layer = document.createElement('canvas'), lg = layer.getContext('2d');
const strip = el('strip'), sg = strip.getContext('2d');
let W = 0, HH = 0, dpr = 1, visB = 0, GL = 0, FX = {fires: [], smokes: []};
const X = s => (s - viewS) * scale + W / 2;
const Y = y => GL - (y - viewY) * scale;
const sAtX = x => viewS + (x - W / 2) / scale;

function sizeUp() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (Math.round(w * dpr) !== cv.width || Math.round(h * dpr) !== cv.height) {
    cv.width = layer.width = Math.round(w * dpr); cv.height = layer.height = Math.round(h * dpr);
  }
  if (Math.round(strip.clientWidth * dpr) !== strip.width || Math.round(strip.clientHeight * dpr) !== strip.height) {
    strip.width = Math.round(strip.clientWidth * dpr); strip.height = Math.round(strip.clientHeight * dpr);
  }
  W = w; HH = h; visB = h;
  if (narrow.matches) {      // the panel sheet covers the lower part on phones
    const pr = el('panel').getBoundingClientRect(), cr = cv.getBoundingClientRect();
    visB = Math.max(150, Math.min(h, pr.top - cr.top));
  }
}

// Soil textures, anchored to the ground so they scroll with it.
const SOIL = {
  black: ['#3b3027', ['#2f261e', '#4a3d30', '#544534']],
  loam: ['#b5844b', ['#a37540', '#c39159', '#9c6f3d', '#8f6838']],
  hard: ['#a2723f', ['#8f6334', '#b07f49', '#96693a']],
  plough: ['#6e5a44', ['#5d4b38', '#806b52', '#8a7558', '#5a5040']],
  fill: ['#2d231b', ['#1d1611', '#41342a', '#8a5a38', '#5a4a3c']],      // pit fill: charcoal and pottery bits
  fillDim: ['#372b22', ['#2f261e', '#43372b']],
  wall: ['#2f261e', ['#271f18', '#3a2f25']],
  wallLoam: ['#7d5a33', ['#6e4f2c', '#8a6439']],
};
const PATS = {};
function pat(ctx, key) {
  if (!PATS[key]) {
    const [bg, dots] = SOIL[key], c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), r = mulberry(key.length * 977 + bg.charCodeAt(2));
    x.fillStyle = bg; x.fillRect(0, 0, 64, 64);
    for (let k = 0; k < 150; k++) { x.fillStyle = dots[k % dots.length]; x.beginPath(); x.arc(r() * 64, r() * 64, .5 + r() * 1.5, 0, 7); x.fill(); }
    PATS[key] = ctx.createPattern(c, 'repeat');
  }
  const p = PATS[key], ox = ((W / 2 - viewS * scale) % 64 + 64) % 64, oy = ((GL + viewY * scale) % 64 + 64) % 64;
  p.setTransform(new DOMMatrix([1, 0, 0, 1, ox, oy]));
  return p;
}
function poly(ctx, pts) {
  ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i][0]), Y(pts[i][1]));
  ctx.closePath();
}
// A band of soil between two depths below today's ground (bot = Infinity: down to the bottom).
function bandPath(ctx, a, b, top, bot) {
  const ds = 3 / scale;
  ctx.beginPath(); ctx.moveTo(X(a), Y(ground(a) - top));
  for (let s = a + ds; s < b; s += ds) ctx.lineTo(X(s), Y(ground(s) - top));
  ctx.lineTo(X(b), Y(ground(b) - top));
  if (bot === Infinity) { ctx.lineTo(X(b), HH + 4); ctx.lineTo(X(a), HH + 4); }
  else { for (let s = b; s > a; s -= ds) ctx.lineTo(X(s), Y(ground(s) - bot)); ctx.lineTo(X(a), Y(ground(a) - bot)); }
  ctx.closePath();
}

// -- behind the line: two strips of land and woods, and the period's houses within 40 m --
function treeAt(ctx, s, y, h, w, colour) {
  const x = X(s);
  ctx.fillStyle = mix(colour, '#3b3026', .45);
  ctx.fillRect(x - .15 * scale, Y(y + h * .62), .3 * scale, Y(y) - Y(y + h * .62) + 1);
  ctx.fillStyle = colour;
  const cy = y + h * .7, rx = w, ry = h * .26;
  for (const [dx, dy, f] of [[0, 0, 1], [-.5, -.18, .72], [.48, -.12, .7], [.1, .32, .68]]) {
    ctx.beginPath(); ctx.ellipse(x + dx * rx * scale, Y(cy + dy * ry), rx * f * scale, ry * f * scale, 0, 0, 7); ctx.fill();
  }
}
function backLayer(ctx, p, fill, tree, sp, li) {
  const a = Math.max(sMin, sAtX(-30)), b = Math.min(sMax, sAtX(W + 30));
  if (b <= a) return;
  if (fill) {
    ctx.beginPath(); ctx.moveTo(X(a), HH + 4);
    for (let s = a; s < b; s += 4 / scale) ctx.lineTo(X(s), Y(ground(s, p)));
    ctx.lineTo(X(b), Y(ground(b, p))); ctx.lineTo(X(b), HH + 4); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  if (!tree) return;
  for (let k = Math.floor((a - 8) / sp); k <= Math.ceil((b + 8) / sp); k++) {
    const r = mulberry(k * 7349 + li * 131 + 17);
    if (era === 'now' && r() > .3) continue;
    const s = (k + (r() - .5) * .7) * sp;
    if (s < sMin || s > sMax) continue;
    const [x, z] = at(s, p);
    if (inClearing(x, z)) continue;
    treeAt(ctx, s, ground(s, p), 9 + r() * 9, 2.4 + r() * 2.2, tree);
  }
}
const SKYH = '#dfe6e3';
function backHouse(ctx, o) {
  const {h, s} = o, f = Math.min(.7, .2 + o.p / 55), rimE = h.rim - .05;
  ctx.fillStyle = mix('#8f9f7a', SKYH, f * .6);
  ctx.fillRect(X(s - h.R - .3), Y(rimE), (2 * h.R + .6) * scale, Y(rimE - 1.5) - Y(rimE));
  ctx.fillStyle = mix(roof === 'earth' ? '#75603f' : '#a3854f', SKYH, f);
  poly(ctx, [[s - h.R, rimE], [s, h.apex], [s + h.R, rimE]]); ctx.fill();
  poly(ctx, [[s - .75, h.apex - .3], [s, h.apex + .22], [s + .75, h.apex - .3]]); ctx.fill();
  if (nrm[1] < -.6) {          // looking north: we see the south side with its doorway
    poly(ctx, [[s - .65, h.rim], [s, h.rim + 1.45], [s + .65, h.rim]]); ctx.fill();
    ctx.fillStyle = mix('#20180f', SKYH, f * .5);
    poly(ctx, [[s - .36, h.rim], [s, h.rim + 1.05], [s + .36, h.rim]]); ctx.fill();
    if (life && h.lit) FX.fires.push({s, y: h.rim + .3, size: 0, glow: 1.2, fade: f});
  }
  if (life && h.lit) FX.smokes.push({s, y: h.apex + .2, power: .8, fade: f});
}
function drawBack(ctx) {
  const items = [];
  const L = era === 'then'
    ? [[35, '#a9b39b', '#9db08a', 4.6], [14, '#93a37e', '#7f9767', 4.2], [4, null, '#62804a', 3.9]]
    : [[35, '#b8bfa6', '#a5b394', 13], [14, '#a2ae8c', '#8ea279', 11]];
  L.forEach(([p, fill, tree, sp], li) => items.push({p, f: () => backLayer(ctx, p, fill, tree, sp, li)}));
  if (era === 'then') behind.forEach(o => items.push({p: o.p, f: () => backHouse(ctx, o)}));
  items.sort((a, b) => b.p - a.p).forEach(i => i.f());
}

// -- the ground along the line --
function drawGround(ctx) {
  const a = Math.max(sMin, sAtX(-10)), b = Math.min(sMax, sAtX(W + 10));
  if (b <= a) return;
  const bands = era === 'then'
    ? [[0, LOAM, 'black'], [LOAM, HARD, 'loam'], [HARD, Infinity, 'hard']]
    : [[0, PLOUGH, 'plough'], [PLOUGH, LOAM, 'black'], [LOAM, HARD, 'loam'], [HARD, Infinity, 'hard']];
  for (const [t, bt, key] of bands) { bandPath(ctx, a, b, t, bt); ctx.fillStyle = pat(ctx, key); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(X(a), Y(ground(a)));
  for (let s = a; s < b; s += 3 / scale) ctx.lineTo(X(s), Y(ground(s)));
  ctx.lineTo(X(b), Y(ground(b)));
  ctx.strokeStyle = era === 'then' ? '#6f8a46' : '#86964f'; ctx.lineWidth = Math.max(2, .08 * scale); ctx.stroke();
  if (scale > 14) {             // grass
    ctx.strokeStyle = era === 'then' ? '#6f8a46' : '#8a9a55'; ctx.lineWidth = 1.2;
    for (let k = Math.floor(a / .45); k <= b / .45; k++) {
      const r = mulberry(k * 13 + 5); if (r() < .45) continue;
      const s = k * .45, y = Y(ground(s)), x = X(s), hgt = (.08 + r() * .12) * scale;
      ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x - 4, y - hgt); ctx.moveTo(x, y); ctx.lineTo(x + 1, y - hgt * 1.2); ctx.moveTo(x + 2, y); ctx.lineTo(x + 5, y - hgt * .9); ctx.stroke();
    }
  }
  for (const [s, side] of [[sMin, -1], [sMax, 1]]) {   // ends of the data
    const x = X(s);
    if (x < -2 || x > W + 2) continue;
    ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(60,50,40,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, HH); ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(60,50,40,.75)'; ctx.font = `12px ${FONT}`; ctx.textAlign = side < 0 ? 'right' : 'left';
    ctx.fillText('地形データの端', x - side * -6, Y(ground(s)) - 30); ctx.textAlign = 'left';
  }
}

// -- small things --
const JAR = [[0, 0], [.1, 0], [.14, .08], [.2, .3], [.21, .42], [.18, .5], [.2, .56], [.25, .61], [.235, .62]];
function jar(ctx, s, y, k, colour, buried) {
  ctx.beginPath();
  JAR.forEach(([r, h], i) => { const f = i ? 'lineTo' : 'moveTo'; ctx[f](X(s + r * k), Y(y + h * k)); });
  for (let i = JAR.length - 1; i >= 0; i--) ctx.lineTo(X(s - JAR[i][0] * k), Y(y + JAR[i][1] * k));
  ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
  ctx.strokeStyle = 'rgba(40,25,15,.55)'; ctx.lineWidth = 1; ctx.stroke();
  if (scale * k > 14) {        // a little of the period's bold decoration
    ctx.strokeStyle = 'rgba(50,30,18,.6)'; ctx.lineWidth = Math.max(1, .012 * scale);
    for (const hh of [.5, .38]) { ctx.beginPath(); ctx.moveTo(X(s - .19 * k), Y(y + hh * k)); ctx.quadraticCurveTo(X(s), Y(y + (hh - .06) * k), X(s + .19 * k), Y(y + hh * k)); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(X(s - .07 * k), Y(y + .24 * k), .04 * k * scale, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(s + .08 * k), Y(y + .24 * k), .04 * k * scale, 0, 7); ctx.stroke();
  }
  if (buried) { ctx.fillStyle = '#1f1812'; ctx.fillRect(X(s - .23 * k), Y(y + .62 * k) - 1, .46 * k * scale, 2); }
}
function stone(ctx, s, y, w, h, colour) {
  ctx.fillStyle = colour; ctx.beginPath();
  ctx.ellipse(X(s), Y(y + h / 2), w / 2 * scale, h / 2 * scale, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(40,35,30,.45)'; ctx.lineWidth = 1; ctx.stroke();
}
function person(ctx, s, y, seated, face, colour) {
  const u = scale, x = X(s);
  ctx.fillStyle = colour; ctx.beginPath();
  let top;
  if (seated) {
    top = .62;
    ctx.moveTo(x - .2 * face * u, Y(y)); ctx.lineTo(x - .16 * face * u, Y(y + top)); ctx.lineTo(x + .1 * face * u, Y(y + top));
    ctx.lineTo(x + .16 * face * u, Y(y + .3)); ctx.lineTo(x + .46 * face * u, Y(y + .24)); ctx.lineTo(x + .56 * face * u, Y(y));
  } else {
    top = 1.16;
    ctx.moveTo(x - .22 * u, Y(y)); ctx.lineTo(x - .15 * u, Y(y + top)); ctx.lineTo(x + .15 * u, Y(y + top)); ctx.lineTo(x + .22 * u, Y(y));
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8d6449'; ctx.beginPath(); ctx.arc(x + .03 * face * u, Y(y + top + .13), .12 * u, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d1712'; ctx.beginPath();
  ctx.arc(x + .03 * face * u, Y(y + top + .13), .125 * u, face > 0 ? Math.PI * .55 : -Math.PI * .45, face > 0 ? Math.PI * 1.55 : Math.PI * .55); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + (.03 - .1 * face) * u, Y(y + top + .2), .09 * u, .06 * u, 0, 0, 7); ctx.fill();   // hair tied up
}
function storePit(ctx, s, fl, fill) {
  ctx.beginPath();
  ctx.moveTo(X(s - .22), Y(fl));
  ctx.bezierCurveTo(X(s - .26), Y(fl - .2), X(s - .44), Y(fl - .35), X(s - .4), Y(fl - .55));
  ctx.quadraticCurveTo(X(s - .36), Y(fl - STORE), X(s - .2), Y(fl - STORE));
  ctx.lineTo(X(s + .2), Y(fl - STORE));
  ctx.quadraticCurveTo(X(s + .36), Y(fl - STORE), X(s + .4), Y(fl - .55));
  ctx.bezierCurveTo(X(s + .44), Y(fl - .35), X(s + .26), Y(fl - .2), X(s + .22), Y(fl));
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function logEnds(ctx, s, y) {
  [[4, 0], [3, 1], [2, 2]].forEach(([k, row]) => {
    for (let i = 0; i < k; i++) {
      const x = X(s + (i - (k - 1) / 2) * .15), yy = Y(y + .07 + row * .125);
      ctx.fillStyle = '#7a5a3c'; ctx.beginPath(); ctx.arc(x, yy, .07 * scale, 0, 7); ctx.fill();
      ctx.fillStyle = '#b08a5c'; ctx.beginPath(); ctx.arc(x, yy, .045 * scale, 0, 7); ctx.fill();
    }
  });
}

// -- a dwelling as it stood: schematic section through its centre, far half in view --
function house(ctx, o) {
  const {h, s: s0} = o, d = h.d, k = ROOF_PITCH, rimE = h.rim - .05, ap = h.apex, fl = h.floor;
  const T = roof === 'earth' ? .5 : .38, dv = T * Math.sqrt(1 + k * k);
  const sgn = doorSide();
  const dp = (ap - (h.rim + 1.45)) / k, dp2 = (ap - dv - (h.rim + 1.15)) / k;
  const uIn = (ap - dv - rimE) / k;
  // the inside of the far roof
  const under = [[s0 - uIn, rimE], [s0, ap - dv], [s0 + uIn, rimE]];
  for (let s = s0 + uIn; s > s0 - uIn; s -= .25) under.push([s, Math.min(ground(s), rimE + .3)]);
  poly(ctx, under); ctx.fillStyle = '#4b3b2d'; ctx.fill();
  if (sgn) {     // the porch: we see the underside of its far slope, rafters running down to the ground
    const pf = s0 + sgn * (h.R + .7);
    poly(ctx, [[s0 + sgn * dp2, h.rim + 1.15], [pf, h.rim + 1.15], [pf, ground(pf)], [s0 + sgn * dp2, ground(s0 + sgn * dp2)]]);
    ctx.fillStyle = '#5a4734'; ctx.fill();
    ctx.strokeStyle = '#6f5641'; ctx.lineWidth = Math.max(1, .05 * scale);
    for (let u = dp2 + .3; u < h.R + .65; u += .45) { const s = s0 + sgn * u; ctx.beginPath(); ctx.moveTo(X(s), Y(h.rim + 1.15)); ctx.lineTo(X(s), Y(ground(s))); ctx.stroke(); }
    ctx.fillStyle = '#4b3b2d';
  }
  // rafters on the far side
  ctx.strokeStyle = '#6a5240'; ctx.lineWidth = Math.max(1, .06 * scale);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, [ss, pp] = proj([Math.cos(a) * h.R, Math.sin(a) * h.R]);
    if (pp <= .05) continue;
    ctx.beginPath(); ctx.moveTo(X(s0 + ss * uIn / h.R), Y(rimE)); ctx.lineTo(X(s0), Y(ap - dv)); ctx.stroke();
  }
  // the pit: far wall (black soil over loam, in shadow) and floor
  const wallTop = [];
  for (let s = s0 - d.r; s <= s0 + d.r + 1e-6; s += .2) wallTop.push([s, ground(s)]);
  poly(ctx, wallTop.concat([[s0 + d.r, fl], [s0 - d.r, fl]])); ctx.fillStyle = pat(ctx, 'wallLoam'); ctx.fill();
  const blk = wallTop.map(([s, y]) => [s, Math.max(y - LOAM, fl)]);
  poly(ctx, wallTop.concat(blk.reverse())); ctx.fillStyle = pat(ctx, 'wall'); ctx.fill();
  // posts and the beams joining them (the near half has been cut away)
  const P = h.posts.map(q => proj(q));
  const show = P.map(([, pp]) => pp > -.15);
  ctx.fillStyle = '#6b4f36';
  P.forEach(([ss], i) => {
    if (!show[i]) return;
    const nxt = (i + 1) % P.length;
    if (show[nxt]) ctx.fillRect(Math.min(X(s0 + ss), X(s0 + P[nxt][0])), Y(h.beam + .09), Math.abs(P[nxt][0] - ss) * scale, .18 * scale);
  });
  P.forEach(([ss, pp], i) => {
    if (!show[i]) return;
    ctx.fillStyle = Math.abs(pp) < .35 ? '#5c4330' : '#765a40';
    ctx.fillRect(X(s0 + ss) - .11 * scale, Y(h.beam + .1), .22 * scale, (h.beam + .1 - fl) * scale);
  });
  const sh = s0 + h.hz * dir[1];
  if (life) {
    // mats, jars along the back wall, grinding slab and pitted stone
    for (const a of [-Math.PI / 4, -3 * Math.PI / 4]) {
      const [ss, pp] = proj([Math.cos(a) * .62 * d.r, Math.sin(a) * .62 * d.r]);
      if (pp < 0) continue;
      ctx.fillStyle = '#8c7450'; ctx.fillRect(X(s0 + ss - .55), Y(fl + .04), 1.1 * scale, .04 * scale + 1);
      ctx.fillStyle = '#6f5a3c'; for (let x = 0; x < 1.1; x += .12) ctx.fillRect(X(s0 + ss - .55 + x), Y(fl + .04), .06 * scale, .04 * scale + 1);
    }
    [[-Math.PI / 2 - .55, h.r2], [-Math.PI / 2 + .5, h.r3]].forEach(([a, r], i) => {
      const [ss, pp] = proj([Math.cos(a) * (d.r - .42), Math.sin(a) * (d.r - .42)]);
      if (pp > -.1) jar(ctx, s0 + ss, fl, .7 + r * .3, POT[(i + Math.floor(r * 4)) % 4]);
    });
    { const [ss, pp] = proj([-.6 * d.r, 0]);
      if (pp > -.4) { stone(ctx, s0 + ss, fl, .64, .12, '#8a867e'); stone(ctx, s0 + ss + .05, fl + .1, .22, .13, '#9a968c'); } }
  }
  { const [ss, pp] = proj([Math.cos(.12) * .68 * d.r, Math.sin(.12) * .68 * d.r]);   // storage pit, if the cut passes it
    if (Math.abs(pp) < .7) storePit(ctx, s0 + ss, fl, '#1e1712'); }
  if (d.phase === '後葉' && sgn) jar(ctx, s0 + sgn * (d.r - .45), fl - .5, .8, POT[1], true);   // buried jar by the doorway
  // hearth: stones behind, (fire and pot), stones in the cut
  stone(ctx, sh - .22, fl - .02, .24, .17, '#7d7a72'); stone(ctx, sh + .26, fl - .02, .24, .17, '#7d7a72');
  if (life) {
    jar(ctx, sh + .04, fl + .03, .72, POT[0]);
    if (h.lit) { FX.fires.push({s: sh - .2, y: fl + .02, size: .45, glow: 2.6}); FX.fires.push({s: sh + .28, y: fl + .02, size: .4}); }
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#5a4030'; ctx.fillRect(X(sh - .3 + i * .22), Y(fl + .06), .2 * scale, .05 * scale); }
    if (h.r4 < .6) { const [ss] = proj([-.95, h.hz + .1]); person(ctx, s0 + ss, fl, true, Math.sign(sh - (s0 + ss)) || 1, CLOTH[Math.floor(h.r1 * 6)]); }
  }
  stone(ctx, sh - .52, fl - .03, .28, .22, '#8f8b83'); stone(ctx, sh + .52, fl - .03, .28, .22, '#8f8b83');
  // roof in section
  const band = (side, u0, u1) => {
    const inner = u => Math.max(rimE, ap - dv - u * k);
    const pts = [[s0 + side * u0, ap - u0 * k], [s0 + side * u1, Math.max(rimE, ap - u1 * k)], [s0 + side * u1, inner(u1)]];
    if (u0 < uIn && u1 > uIn) pts.push([s0 + side * uIn, rimE]);
    pts.push([s0 + side * u0, inner(u0)]);
    poly(ctx, pts);
    ctx.fillStyle = roof === 'earth' ? '#8a7044' : '#a3854f'; ctx.fill();
    if (roof === 'earth') {      // soil over a thin thatch, grass on top
      const soilT = dv * .62;
      poly(ctx, [[s0 + side * u0, ap - u0 * k], [s0 + side * u1, Math.max(rimE, ap - u1 * k)], [s0 + side * u1, Math.max(rimE, ap - u1 * k - soilT)], [s0 + side * u0, ap - u0 * k - soilT]]);
      ctx.fillStyle = '#75603f'; ctx.fill();
      ctx.strokeStyle = '#6f8a46'; ctx.lineWidth = Math.max(1.5, .05 * scale);
      ctx.beginPath(); ctx.moveTo(X(s0 + side * u0), Y(ap - u0 * k)); ctx.lineTo(X(s0 + side * u1), Y(Math.max(rimE, ap - u1 * k))); ctx.stroke();
    } else {                     // thatch: courses and straw ends
      ctx.strokeStyle = 'rgba(110,85,45,.75)'; ctx.lineWidth = 1;
      for (const f of [.35, .68]) {
        ctx.beginPath(); ctx.moveTo(X(s0 + side * u0), Y(ap - u0 * k - f * dv));
        ctx.lineTo(X(s0 + side * u1), Y(Math.max(rimE, ap - u1 * k - f * dv))); ctx.stroke();
      }
      ctx.strokeStyle = '#c2a468';
      for (let u = u0 + .2; u < u1; u += .28) {
        const y = ap - u * k;
        ctx.beginPath(); ctx.moveTo(X(s0 + side * u), Y(y)); ctx.lineTo(X(s0 + side * (u + .12)), Y(y - .18)); ctx.stroke();
      }
    }
  };
  for (const side of [-1, 1]) band(side, 0, sgn === side ? dp : h.R);
  if (sgn) {                     // the porch, cut along its ridge, open doorway under it
    poly(ctx, [[s0 + sgn * dp, h.rim + 1.45], [s0 + sgn * (h.R + .7), h.rim + 1.45], [s0 + sgn * (h.R + .7), h.rim + 1.05], [s0 + sgn * (h.R + .6), h.rim + 1.05], [s0 + sgn * (h.R + .6), h.rim + 1.15], [s0 + sgn * dp2, h.rim + 1.15]]);
    ctx.fillStyle = roof === 'earth' ? '#75603f' : '#a3854f'; ctx.fill();
    ctx.strokeStyle = '#c2a468'; ctx.lineWidth = 1;     // straw ends over the doorway
    for (let k2 = 0; k2 < 5; k2++) { const x = X(s0 + sgn * (h.R + .7)) - sgn * k2 * 2; ctx.beginPath(); ctx.moveTo(x, Y(h.rim + 1.1)); ctx.lineTo(x + sgn * 2, Y(h.rim + .96)); ctx.stroke(); }
  }
  poly(ctx, [[s0 - .78, ap - .32], [s0, ap + .24], [s0 + .78, ap - .32], [s0 + .6, ap - .32], [s0, ap + .04], [s0 - .6, ap - .32]]);   // smoke hood
  ctx.fillStyle = roof === 'earth' ? '#75603f' : '#a3854f'; ctx.fill();
  // pit edges and floor
  ctx.strokeStyle = '#211912'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(X(s0 - d.r), Y(ground(s0 - d.r))); ctx.lineTo(X(s0 - d.r), Y(fl)); ctx.lineTo(X(s0 + d.r), Y(fl)); ctx.lineTo(X(s0 + d.r), Y(ground(s0 + d.r))); ctx.stroke();
  if (life && h.lit) FX.smokes.push({s: s0, y: ap + .3, power: 1});
  o.marks = {sh, fl, s0, ap, dv, roofAt: s0 - h.R * .55, posts: P.filter((q, i) => show[i]).map(([ss]) => s0 + ss)};
}
function outdoor(ctx, o) {
  const {h, s: s0} = o, sgn = doorSide();
  const side = sgn ? -sgn : (h.r1 < .5 ? -1 : 1);
  const sw = s0 + side * (h.R + .55);
  logEnds(ctx, sw, ground(sw));
  if (h.r2 < .4) { const sj = s0 + side * (h.R + 1.15); jar(ctx, sj, ground(sj), .85, POT[Math.floor(h.r3 * 4)]); }
  if (h.r3 < .35) { const sp = s0 + side * (h.R + 2); person(ctx, sp, ground(sp), h.r4 < .5, -side, CLOTH[Math.floor(h.r2 * 6)]); }
}
function sharedFire(ctx, f) {
  const y = ground(f.s);
  person(ctx, f.s + .55, ground(f.s + .55), false, -1, CLOTH[2]);
  logEnds(ctx, f.s - 3.3, ground(f.s - 3.3));
  stone(ctx, f.s - .25, y - .02, .24, .16, '#7d7a72'); stone(ctx, f.s + .3, y - .02, .24, .16, '#7d7a72');
  ctx.strokeStyle = '#5a4030'; ctx.lineWidth = Math.max(1.5, .07 * scale);
  ctx.beginPath(); ctx.moveTo(X(f.s - .4), Y(y + .04)); ctx.lineTo(X(f.s + .35), Y(y + .22)); ctx.moveTo(X(f.s + .4), Y(y + .04)); ctx.lineTo(X(f.s - .3), Y(y + .24)); ctx.stroke();
  stone(ctx, f.s - .58, y - .03, .3, .22, '#8f8b83'); stone(ctx, f.s + .58, y - .03, .3, .22, '#8f8b83');
  FX.fires.push({s: f.s, y: y + .03, size: 1.15, glow: 5});
  FX.smokes.push({s: f.s, y: y + 1, power: 1.3});
  person(ctx, f.s - 1.7, ground(f.s - 1.7), true, 1, CLOTH[0]);
  person(ctx, f.s + 1.75, ground(f.s + 1.75), true, -1, CLOTH[3]);
  f.marks = {y};
}

// -- what is left today, as the excavation finds it --
function remainsOf(ctx, o) {
  const {h, s: s0} = o, d = h.d, fl = h.floor, sel = d.phase === phase, col = (PHASES[d.phase] || {}).colour || '#888';
  const sgn = doorSide();
  ctx.globalAlpha = sel ? 1 : .55;
  const top = [];
  for (let s = s0 - d.r; s <= s0 + d.r + 1e-6; s += .2) top.push([s, ground(s)]);
  // in the black soil the fill hardly shows; in the loam it stands out
  poly(ctx, top.map(([s, y]) => [s, y - PLOUGH]).concat(top.map(([s, y]) => [s, Math.max(fl, y - LOAM)]).reverse()));
  ctx.fillStyle = pat(ctx, 'fillDim'); ctx.fill();
  const loamTop = top.map(([s, y]) => [s, y - LOAM]);
  poly(ctx, loamTop.concat([[s0 + d.r, fl], [s0 - d.r, fl]])); ctx.fillStyle = pat(ctx, 'fill'); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(X(s0 - d.r), Y(ground(s0 - d.r) - LOAM)); ctx.lineTo(X(s0 - d.r), Y(fl)); ctx.lineTo(X(s0 + d.r), Y(fl)); ctx.lineTo(X(s0 + d.r), Y(ground(s0 + d.r) - LOAM)); ctx.stroke();
  // post holes and the storage pit, where the cut passes them
  const holes = [];
  h.posts.forEach(q => {
    const [ss, pp] = proj(q);
    if (Math.abs(pp) > .6) return;
    const x = s0 + ss;
    ctx.fillStyle = pat(ctx, 'fill');
    ctx.beginPath(); ctx.moveTo(X(x - .15), Y(fl)); ctx.lineTo(X(x - .13), Y(fl - POSTHOLE + .1)); ctx.quadraticCurveTo(X(x), Y(fl - POSTHOLE - .04), X(x + .13), Y(fl - POSTHOLE + .1)); ctx.lineTo(X(x + .15), Y(fl)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
    holes.push(x);
  });
  const [ss, pp] = proj([Math.cos(.12) * .68 * d.r, Math.sin(.12) * .68 * d.r]);
  const store = Math.abs(pp) < .7 ? s0 + ss : null;
  if (store != null) { storePit(ctx, store, fl, pat(ctx, 'fill')); ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); }
  // hearth: burnt floor and its stones
  const sh = s0 + h.hz * dir[1];
  ctx.fillStyle = '#a4532d'; ctx.beginPath(); ctx.ellipse(X(sh), Y(fl), .45 * scale, .08 * scale, 0, 0, Math.PI); ctx.fill();
  stone(ctx, sh - .52, fl - .03, .28, .22, '#8f8b83'); stone(ctx, sh + .52, fl - .03, .28, .22, '#8f8b83');
  const buried = d.phase === '後葉' && sgn ? s0 + sgn * (d.r - .45) : null;
  if (buried != null) jar(ctx, buried, fl - .5, .8, POT[1], true);
  ctx.globalAlpha = 1;
  if (sel) {                     // what has gone: the pit's upper part and the house
    ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(255,253,246,.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(X(s0 - d.r), Y(ground(s0 - d.r) - LOAM)); ctx.lineTo(X(s0 - d.r), Y(ground(s0 - d.r))); ctx.moveTo(X(s0 + d.r), Y(ground(s0 + d.r) - LOAM)); ctx.lineTo(X(s0 + d.r), Y(ground(s0 + d.r))); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,60,50,.5)';
    poly(ctx, [[s0 - h.R, h.rim - .05], [s0, h.apex], [s0 + h.R, h.rim - .05]]); ctx.stroke();
    ctx.restore();
  }
  o.marks = {sh, fl, s0, holes, store, buried};
}

// -- fire, glow and smoke go on top, after the dusk tint --
function drawFX(g2, t, dusk) {
  g2.save(); g2.globalCompositeOperation = 'lighter';
  for (const f of FX.fires) {
    if (!f.glow) continue;
    const R = f.glow * scale * (dusk ? 1 : .55), x = X(f.s), y = Y(f.y + .35), a = (dusk ? .5 : .1) * (1 - (f.fade || 0));
    const gr = g2.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, `rgba(255,150,60,${a})`); gr.addColorStop(.45, `rgba(255,110,40,${a * .4})`); gr.addColorStop(1, 'rgba(255,90,30,0)');
    g2.fillStyle = gr; g2.fillRect(x - R, y - R, 2 * R, 2 * R);
  }
  g2.restore();
  for (const f of FX.fires) {
    if (!f.size) continue;
    const k = 1 + .14 * Math.sin(t * 11 + f.s * 3) + .08 * Math.sin(t * 17.3 + f.s * 5);
    const w = .5 * f.size * (2 - k) * scale, hh = .85 * f.size * k * scale, x = X(f.s), yb = Y(f.y), sway = Math.sin(t * 7 + f.s) * w * .18;
    const gr = g2.createRadialGradient(x, yb - hh * .25, 1, x, yb - hh * .3, hh * .8);
    gr.addColorStop(0, 'rgba(255,246,190,1)'); gr.addColorStop(.3, 'rgba(255,184,70,.95)'); gr.addColorStop(.7, 'rgba(232,96,24,.65)'); gr.addColorStop(1, 'rgba(200,60,10,0)');
    g2.fillStyle = gr; g2.beginPath();
    g2.moveTo(x + sway, yb - hh);
    g2.bezierCurveTo(x + w * .2, yb - hh * .6, x + w * .62, yb - hh * .35, x + w * .42, yb - hh * .04);
    g2.quadraticCurveTo(x, yb + hh * .06, x - w * .42, yb - hh * .04);
    g2.bezierCurveTo(x - w * .62, yb - hh * .35, x - w * .2, yb - hh * .6, x + sway, yb - hh);
    g2.fill();
  }
  const col = dusk ? '150,152,165' : '196,196,192';
  for (const sm of FX.smokes) {
    const N = 9, pw = sm.power || 1;
    for (let i = 0; i < N; i++) {
      const age = ((t / 6.5 + i / N + sm.s * .013) % 1 + 1) % 1;
      const x = X(sm.s + age * age * 2.4 + Math.sin(t * .8 + i * 2.1) * .25 * age), y = Y(sm.y + age * 4.6 * (.7 + .3 * pw));
      const rad = (.16 + age * 1.1) * scale * (.6 + .4 * pw), a = (dusk ? .2 : .34) * Math.min(1, age * 8) * (1 - age) * (1 - (sm.fade || 0));
      const gr = g2.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
      g2.fillStyle = gr; g2.beginPath(); g2.arc(x, y, rad, 0, 7); g2.fill();
    }
  }
}
function drawSky(g2, dusk) {
  const gr = g2.createLinearGradient(0, 0, 0, GL);
  if (dusk) { gr.addColorStop(0, '#2f365a'); gr.addColorStop(.6, '#6d5f7e'); gr.addColorStop(1, '#d99067'); }
  else { gr.addColorStop(0, '#bfd2dc'); gr.addColorStop(1, SKYH); }
  g2.fillStyle = gr; g2.fillRect(0, 0, W, HH);
}

// -- labels: solid = in the reports, dashed = assumed / imagined --
function focusOf(list) {
  let best = null;
  for (const o of list) if (Math.abs(X(o.s) - W / 2) < W / 2 && (!best || Math.abs(o.s - viewS) < Math.abs(best.s - viewS))) best = o;
  return best;
}
function drawLabels(g2) {
  const items = [];   // {t, s, y, fact, up}
  const add = (t, s, y, fact, up) => items.push({t, s, y, fact, up});
  let focus;
  if (era === 'then') {
    focus = focusOf(cut);
    if (focus && focus.marks) {
      const {h} = focus, m = focus.marks, d = h.d;
      add(roof === 'earth' ? '土屋根' : '茅葺きの屋根', m.roofAt, m.ap - h.R * .55 * ROOF_PITCH, false, true);
      if (m.posts.length) add(`柱 ${h.np}本`, m.posts[0], h.beam - .5, h.np > 4, true);
      add('石囲炉', m.sh + .52, m.fl + .1, true, false);
      add('竪穴 深さ60cm', m.s0 + d.r, (ground(m.s0 + d.r) + m.fl) / 2, false, false);
      const [ss, pp] = proj([Math.cos(.12) * .68 * d.r, Math.sin(.12) * .68 * d.r]);
      if (Math.abs(pp) < .7) add('貯蔵穴（巾着形）', m.s0 + ss, m.fl - .45, true, false);
      if (d.phase === '後葉' && doorSide()) add('埋甕', m.s0 + doorSide() * (d.r - .45), m.fl - .25, true, false);
      if (life) {
        add('深鉢で煮炊き', m.sh + .04, m.fl + .45, true, true);
        const [gs, gp] = proj([-.6 * d.r, 0]);
        if (gp > -.4) add('石皿と凹石', m.s0 + gs, m.fl + .12, true, false);
      }
    }
    if (life) for (const f of fires) if (f.marks && Math.abs(X(f.s) - W / 2) < W / 2 - 20) add('広場の焚火', f.s, f.marks.y + 1.3, false, true);
  } else {
    focus = focusOf(cut) || focusOf(remains);
    const s = sAtX(12), y0 = ground(s);
    if (s > sMin && s < sMax) {
      items.push({t: '表土（耕作土）', s, y: y0 - PLOUGH / 2, fact: true, inline: true});
      items.push({t: '黒色土・黒褐色土', s: s + 26 / scale, y: y0 - (PLOUGH + LOAM) / 2, fact: true, inline: true});
      items.push({t: 'ソフトローム：ここまで掘って跡を探す', s, y: y0 - LOAM - .35, fact: true, inline: true});
    }
    if (focus && focus.marks) {
      const m = focus.marks, d = focus.h.d;
      add('残った竪穴の底（約20cm）', m.s0 - d.r * .55, m.fl + .05, true, false);
      if (m.holes.length) add('柱穴（床から30〜60cm）', m.holes[0], m.fl - .35, true, false);
      add('焼けた炉床と炉石', m.sh, m.fl, true, false);
      if (m.store != null) add('貯蔵穴（巾着形）', m.store, m.fl - .5, true, false);
      if (m.buried != null) add('埋甕', m.buried, m.fl - .3, true, false);
      add('畑の造成などで削られた（点線は当時の形）', m.s0 + d.r * .4, ground(m.s0) + 1.4, false, true);
    }
  }
  if (!items.length) return;
  g2.font = `600 12px ${FONT}`;
  const inl = items.filter(it => it.inline);
  const vis = items.filter(it => { const x = X(it.s), y = Y(it.y); return !it.inline && x > 4 && x < W - 4 && y > 0 && y < visB; });
  vis.forEach(it => { it.ax = X(it.s); it.ay = Y(it.y); it.w = g2.measureText(it.t).width + 16; });
  const up = vis.filter(i => i.up), down = vis.filter(i => !i.up);
  const topLimit = 56, upBase = Math.max(topLimit, Math.min(...up.map(i => i.ay), GL) - 34);
  const downBase = Math.min(visB - 16, Math.max(...down.map(i => i.ay), GL) + 30);
  const place = (list, y0, dy) => {
    const rows = [];
    list.sort((a, b) => a.ax - b.ax).forEach(it => {
      let row = 0, x;
      for (; row < 5; row++) {
        const last = rows[row] ?? -Infinity;
        x = Math.min(Math.max(it.ax - it.w / 2, last + 6, 4), W - 4 - it.w);
        if (x >= last + 6) break;
      }
      rows[row] = x + it.w; it.x = x; it.y2 = y0 + dy * row;
    });
  };
  place(up, upBase, -26); place(down, downBase, 26);
  for (const it of vis) {
    it.y2 = Math.max(topLimit - 10, Math.min(visB - 12, it.y2));
    const cx = it.x + it.w / 2, cy = it.y2 + (it.up ? 11 : -11);
    for (const [c, w] of [['rgba(255,253,246,.9)', 3], ['#2b241c', 1.2]]) {
      g2.strokeStyle = c; g2.lineWidth = w; g2.beginPath(); g2.moveTo(it.ax, it.ay); g2.lineTo(cx, cy); g2.stroke();
    }
    g2.fillStyle = '#2b241c'; g2.beginPath(); g2.arc(it.ax, it.ay, 2.6, 0, 7); g2.fill();
  }
  for (const it of vis) {
    g2.fillStyle = it.fact ? '#fffdf8' : 'rgba(255,253,248,.9)';
    g2.beginPath(); g2.roundRect(it.x, it.y2 - 11, it.w, 22, 11); g2.fill();
    g2.save(); if (!it.fact) g2.setLineDash([3, 3]);
    g2.strokeStyle = it.fact ? '#2b241c' : '#7a6e5f'; g2.lineWidth = it.fact ? 1.4 : 1.2; g2.stroke(); g2.restore();
    g2.fillStyle = it.fact ? '#2b241c' : '#5d5346'; g2.textBaseline = 'middle'; g2.fillText(it.t, it.x + 8, it.y2 + 1);
  }
  g2.font = `600 11px ${FONT}`;
  for (const it of inl) {          // soil layers: a small tag right on the layer
    const x = X(it.s), y = Y(it.y), w = g2.measureText(it.t).width + 12;
    if (y < 0 || y > visB) continue;
    g2.fillStyle = 'rgba(255,253,248,.92)'; g2.beginPath(); g2.roundRect(x, y - 9, w, 18, 9); g2.fill();
    g2.strokeStyle = '#2b241c'; g2.lineWidth = 1.2; g2.stroke();
    g2.fillStyle = '#2b241c'; g2.textBaseline = 'middle'; g2.fillText(it.t, x + 6, y + 1);
  }
  g2.textBaseline = 'alphabetic';
}

function scaleBar(g2) {
  const m = [1, 2, 5, 10, 20].find(v => v * scale >= 60) || 20, x = 14, y = visB - 14, w = m * scale;
  g2.fillStyle = 'rgba(255,253,248,.85)'; g2.fillRect(x - 6, y - 18, w + 46, 26);
  g2.fillStyle = '#2b241c'; g2.fillRect(x, y - 3, w, 3); g2.fillRect(x, y - 8, 1.5, 8); g2.fillRect(x + w - 1.5, y - 8, 1.5, 8);
  g2.font = `11.5px ${FONT}`; g2.fillText(`${m}m`, x + w + 6, y);
}

// -- overview strip: the whole line, heights exaggerated --
const NAMES = ['東', '北東', '北', '北西', '西', '南西', '南', '南東'];
const nameOf = deg => NAMES[((Math.round(deg / 45) % 8) + 8) % 8];
let stripMap = null;
function drawStrip() {
  const w = strip.clientWidth, h = strip.clientHeight;
  if (!w) return;
  sg.setTransform(dpr, 0, 0, dpr, 0, 0);
  sg.fillStyle = '#f3efe6'; sg.fillRect(0, 0, w, h);
  const pad = 10, N = Math.max(2, Math.round(w / 2)), ys = [];
  for (let i = 0; i < N; i++) ys.push(ground(sMin + (sMax - sMin) * i / (N - 1)));
  const lo = Math.min(...ys), hi = Math.max(...ys), mx = (w - 2 * pad) / (sMax - sMin);
  const my = Math.min(mx * 8, (h - 26) / Math.max(1, hi - lo));
  const sx = s => pad + (s - sMin) * mx, sy = y => h - 16 - (y - lo) * my;
  stripMap = {sx, inv: x => sMin + (x - pad) / mx};
  sg.beginPath(); sg.moveTo(sx(sMin), h);
  ys.forEach((y, i) => sg.lineTo(sx(sMin + (sMax - sMin) * i / (N - 1)), sy(y)));
  sg.lineTo(sx(sMax), h); sg.closePath(); sg.fillStyle = '#d9c9a6'; sg.fill();
  sg.strokeStyle = '#8a7350'; sg.lineWidth = 1.2; sg.stroke();
  const list = era === 'then' ? cut : remains;
  for (const o of list) {
    const x = sx(o.s), y = sy(ground(o.s)), c = (PHASES[o.h.d.phase] || {}).colour || '#888', on = o.h.d.phase === phase;
    sg.fillStyle = on ? c : '#b3a891';
    sg.beginPath(); sg.moveTo(x - 4, y); sg.lineTo(x, y - (on ? 8 : 5)); sg.lineTo(x + 4, y); sg.closePath(); sg.fill();
  }
  if (era === 'then' && life) for (const f of fires) { sg.fillStyle = '#e06a1c'; sg.beginPath(); sg.arc(sx(f.s), sy(ground(f.s)) - 3, 2.5, 0, 7); sg.fill(); }
  const a = sx(Math.max(sMin, sAtX(0))), b = sx(Math.min(sMax, sAtX(W)));
  sg.fillStyle = 'rgba(255,255,255,.45)'; sg.fillRect(a, 2, Math.max(3, b - a), h - 4);
  sg.strokeStyle = '#2b241c'; sg.lineWidth = 1.5; sg.strokeRect(a, 2, Math.max(3, b - a), h - 4);
  sg.font = `11.5px ${FONT}`; sg.fillStyle = '#4d4438';
  sg.textAlign = 'left'; sg.fillText(`← ${nameOf(Ln.th + 180)}`, 6, h - 4);
  sg.textAlign = 'right'; sg.fillText(`${nameOf(Ln.th)} →`, w - 6, h - 4);
  sg.textAlign = 'center'; sg.fillText(`${nameOf(Ln.th + 90)}を向いて見た断面（全長${Math.round(sMax - sMin)}m・高さ×${Math.round(my / mx)}）`, w / 2, 12);
  sg.textAlign = 'left';
}

// -- small map with the line --
const mapC = el('linemap'), mg = mapC.getContext('2d');
const SN = 240, shadeC = document.createElement('canvas'); shadeC.width = shadeC.height = SN;
{
  const c2 = shadeC.getContext('2d'), img = c2.createImageData(SN, SN), f = (n - 1) / (SN - 1);
  for (let i = 0; i < SN; i++) for (let j = 0; j < SN; j++) {
    const I = Math.round(i * f), J = Math.round(j * f);
    const gx = (raw(I, J + 2) - raw(I, J - 2)) / (4 * step), gz = (raw(I + 2, J) - raw(I - 2, J)) / (4 * step);
    const l = (.5 * gx + .5 * gz + .7) / Math.hypot(gx, gz, 1) / Math.hypot(.5, .5, .7);
    const v = Math.max(0, Math.min(1, .2 + .85 * l)), k = (i * SN + j) * 4;
    img.data[k] = 112 + 120 * v; img.data[k + 1] = 120 + 110 * v; img.data[k + 2] = 92 + 92 * v; img.data[k + 3] = 255;
  }
  c2.putImageData(img, 0, 0);
}
function drawMap() {
  const w = mapC.clientWidth;
  if (!w) return;
  if (mapC.width !== Math.round(w * dpr)) { mapC.width = mapC.height = Math.round(w * dpr); }
  mg.setTransform(dpr, 0, 0, dpr, 0, 0);
  mg.drawImage(shadeC, 0, 0, w, w);
  const m = w / D.size, px = (x, z) => [(x + half) * m, (z + half) * m];
  D.dwellings.forEach(d => {
    const [x, y] = px(d.x, d.z), on = d.phase === phase;
    mg.beginPath(); mg.arc(x, y, Math.max(1.6, d.r * m), 0, 7);
    if (on) { mg.fillStyle = PHASES[d.phase].colour; mg.fill(); mg.strokeStyle = '#2b241c'; mg.lineWidth = .8; mg.stroke(); }
    else { mg.strokeStyle = 'rgba(255,253,246,.85)'; mg.lineWidth = .8; mg.stroke(); }
  });
  mg.font = `11px ${FONT}`; mg.fillStyle = '#2b241c'; mg.textAlign = 'center';
  D.labels.filter(l => l.text !== '曽利遺跡').forEach(l => { const [x, y] = px(l.x, l.z); mg.fillText(l.text, x, y); });
  const [a1, a2] = [px(...at(sMin)), px(...at(sMax))];
  for (const [c, lw] of [['rgba(255,253,246,.9)', 4], ['#2b241c', 1.6]]) { mg.strokeStyle = c; mg.lineWidth = lw; mg.beginPath(); mg.moveTo(...a1); mg.lineTo(...a2); mg.stroke(); }
  const b1 = px(...at(Math.max(sMin, sAtX(0)))), b2 = px(...at(Math.min(sMax, sAtX(W))));
  mg.strokeStyle = '#d0661c'; mg.lineWidth = 5; mg.lineCap = 'round'; mg.beginPath(); mg.moveTo(...b1); mg.lineTo(...b2); mg.stroke(); mg.lineCap = 'butt';
  const [cx, cy] = px(...at(viewS)), ax = nrm[0], ay = nrm[1];   // which way we look
  mg.fillStyle = '#d0661c'; mg.beginPath();
  mg.moveTo(cx + ax * 16, cy + ay * 16); mg.lineTo(cx + ax * 6 - ay * 6, cy + ay * 6 + ax * 6); mg.lineTo(cx + ax * 6 + ay * 6, cy + ay * 6 - ax * 6); mg.closePath(); mg.fill();
  mg.fillStyle = '#2b241c'; mg.textAlign = 'left'; mg.fillText('↑北', 6, 14);
}

// ---- frame ----
let last = 0, ready = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) return;
  const animate = era === 'then' && life;
  if (!dirty && targetS == null && !(animate && now - last > 40)) return;
  last = now; dirty = false;
  sizeUp();
  if (!W || !HH) return;
  if (targetS != null) { viewS += (targetS - viewS) * .2; if (Math.abs(targetS - viewS) < .02) { viewS = targetS; targetS = null; } }
  viewS = Math.max(sMin, Math.min(sMax, viewS));
  GL = visB * (era === 'now' ? .42 : .66);
  let ty = 0, c = 0;
  for (let k = -6; k <= 6; k += 2) { ty += ground(Math.max(sMin, Math.min(sMax, viewS + k))); c++; }
  ty /= c;
  if (viewY == null || Math.abs(ty - viewY) > 30) viewY = ty; else { viewY += (ty - viewY) * .25; if (Math.abs(ty - viewY) > .01) dirty = true; }
  const t = now / 1000, dusk = era === 'then' && time === 'dusk';
  FX = {fires: [], smokes: []};
  lg.setTransform(dpr, 0, 0, dpr, 0, 0); lg.clearRect(0, 0, W, HH);
  drawBack(lg);
  drawGround(lg);
  if (era === 'then') {
    cut.forEach(o => house(lg, o));
    if (life) { cut.forEach(o => outdoor(lg, o)); fires.forEach(f => sharedFire(lg, f)); }
  } else {
    remains.slice().sort((a, b) => (a.h.d.phase === phase) - (b.h.d.phase === phase) || ORDER.indexOf(a.h.d.phase) - ORDER.indexOf(b.h.d.phase)).forEach(o => remainsOf(lg, o));
  }
  if (dusk) { lg.save(); lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-atop'; lg.fillStyle = 'rgba(36,38,82,.55)'; lg.fillRect(0, 0, layer.width, layer.height); lg.restore(); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSky(g, dusk);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(layer, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (era === 'then' && life) drawFX(g, t, dusk);
  if (labelsOn) drawLabels(g);
  scaleBar(g);
  drawStrip();
  drawMap();
}

// ---- panel ----
function renderPanel() {
  document.querySelectorAll('#phases button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === phase)));
  document.querySelectorAll('#dirs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === String(Ln.mode))));
  const P = PHASES[phase];
  el('ph-name').textContent = `${P.name}（${P.sub}）`;
  el('ph-count').textContent = era === 'then' ? `${counts[phase]}軒のうち、線にかかる住居 ${cut.length}軒` : `線にかかる住居跡 ${remains.length}軒（この時期 ${cut.length}軒）`;
  el('ph-text').textContent = P.text + (era === 'now' ? ' 今の姿では、ほかの時期の住居跡も薄い色で重ねています。' : '');
  el('opt-then').disabled = era !== 'then';
}
el('phases').innerHTML = BUILT.map(k => `<button type="button" data-id="${k}"><i style="background:${PHASES[k].colour}"></i>${PHASES[k].name}</button>`).join('');
el('phases').querySelectorAll('button').forEach(b => b.onclick = () => {
  phase = b.dataset.id;
  if (Ln.mode === 'auto') applyAuto(); else classify();
  renderPanel();
});
const DIRS = [['auto', '住居が多い線'], ['0', '東西'], ['90', '南北'], ['45', '北東–南西'], ['-45', '北西–南東']];
el('dirs').innerHTML = DIRS.map(([id, t]) => `<button type="button" data-id="${id}">${t}</button>`).join('');
el('dirs').querySelectorAll('button').forEach(b => b.onclick = () => {
  if (b.dataset.id === 'auto') { Ln.mode = 'auto'; applyAuto(); }
  else { const [x, z] = at(viewS); setLine(x, z, +b.dataset.id); Ln.mode = b.dataset.id; viewS = 0; targetS = null; classify(); }
  renderPanel();
});
document.querySelectorAll('input[name=era]').forEach(r => r.onchange = () => { scales[era] = scale; era = r.value; scale = scales[era]; viewY = null; dirty = true; renderPanel(); });
document.querySelectorAll('input[name=roof]').forEach(r => r.onchange = () => { roof = r.value; dirty = true; });
document.querySelectorAll('input[name=time]').forEach(r => r.onchange = () => { time = r.value; dirty = true; });
el('life').onchange = e => { life = e.target.checked; dirty = true; };
el('labels').onchange = e => { labelsOn = e.target.checked; dirty = true; };
el('site-name').textContent = D.name;
document.querySelector('.s3-grip').onclick = () => el('panel').classList.toggle('open');
el('panel').addEventListener('transitionend', () => { dirty = true; });

// ---- moving along the line ----
const houseList = () => era === 'then' ? cut : remains;
el('next').onclick = () => { const o = houseList().find(o => o.s > (targetS ?? viewS) + .5); if (o) targetS = o.s; };
el('prev').onclick = () => { const o = houseList().slice().reverse().find(o => o.s < (targetS ?? viewS) - .5); if (o) targetS = o.s; };
const zoom = (f, x = W / 2) => { const s = sAtX(x); scale = Math.max(5, Math.min(160, scale * f)); viewS = s - (x - W / 2) / scale; dirty = true; };
el('zin').onclick = () => zoom(1.4);
el('zout').onclick = () => zoom(1 / 1.4);
const ptrs = new Map();
let downAt = null, moved = false, pinch = null;
const localX = e => e.clientX - cv.getBoundingClientRect().left;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY});
  targetS = null;
  if (ptrs.size === 1) { downAt = {x: e.clientX, y: e.clientY}; moved = false; }
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = {d: Math.hypot(a.x - b.x, a.y - b.y), scale, s: sAtX((a.x + b.x) / 2 - cv.getBoundingClientRect().left)};
  }
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x;
  p.x = e.clientX; p.y = e.clientY;
  if (ptrs.size === 1) {
    viewS -= dx / scale;
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) moved = true;
  } else if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], mid = (a.x + b.x) / 2 - cv.getBoundingClientRect().left;
    scale = Math.max(5, Math.min(160, pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
    viewS = pinch.s - (mid - W / 2) / scale; moved = true;
  }
  dirty = true;
});
const up = e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (!ptrs.size && !moved && e.type === 'pointerup') {      // tap on a house: bring it to the middle
    const s = sAtX(localX(e)), o = houseList().find(o => Math.abs(o.s - s) < o.h.R);
    if (o) targetS = o.s;
  }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => {
  e.preventDefault(); targetS = null;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { viewS += e.deltaX / scale; dirty = true; }
  else zoom(Math.exp(-e.deltaY * .0015), localX(e));
}, {passive: false});
const stripTo = e => { if (!stripMap) return; targetS = null; viewS = stripMap.inv(e.clientX - strip.getBoundingClientRect().left); dirty = true; };
strip.addEventListener('pointerdown', e => { strip.setPointerCapture(e.pointerId); stripTo(e); });
strip.addEventListener('pointermove', e => { if (e.buttons) stripTo(e); });
mapC.addEventListener('pointerdown', e => {
  const r = mapC.getBoundingClientRect(), m = r.width / D.size;
  const x = (e.clientX - r.left) / m - half, z = (e.clientY - r.top) / m - half;
  setLine(x, z, Ln.th); if (Ln.mode === 'auto') Ln.mode = String(Ln.th);
  viewS = 0; targetS = null; classify(); renderPanel();
});
addEventListener('resize', () => { dirty = true; });
narrow.addEventListener('change', () => { scales = SCALE0(); scale = scales[era]; dirty = true; });

applyAuto();
renderPanel();
el('loading').remove();
ready = true;
requestAnimationFrame(frame);
})();

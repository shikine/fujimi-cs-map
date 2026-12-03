/* 縄文人なら、どこに住む？ A small game on the terrain around a Jomon village: the player builds five
   houses, then the excavated houses are revealed and the choices are compared.
   Ground: 50 cm LiDAR DEM at 1 m (site3d/<site>/terrain.bin). Real houses: the excavation report's plan
   (site3d/<site>/data.js). Predicted stream lines and the town map's sites: site3d/<site>/sumika-data.js
   (work/build_sumika.py). Slope, height above the nearest stream line and winter sun are computed here
   from the terrain; the scoring ranges are the ones most of the real houses fall in. */
(async function () {
'use strict';
const params = new URLSearchParams(location.search);
const D = (window.SITE3D || {})[params.get('site') || 'sori'] || window.SITE3D.sori;
const G = (window.SUMIKA || {})[D.key] || {channels: [], sites: []};
const el = id => document.getElementById(id);
const narrow = matchMedia('(max-width:820px)');
const FONT = '"Yu Gothic UI","Hiragino Sans","Meiryo",sans-serif';

const PHASES = {
  '初頭': {name: '中期初頭', sub: '九兵衛尾根期', colour: '#eeb1d8'},
  '前葉': {name: '中期前葉', sub: '狢沢・新道期', colour: '#d66fb6'},
  '中葉': {name: '中期中葉', sub: '藤内・井戸尻期', colour: '#9c1f78'},
  '後葉': {name: '中期後葉', sub: '曽利期', colour: '#df8a1c'},
  '重複': {name: '時期が重なる住居', colour: '#a39a8e'},
  '不明': {name: '時期不明', colour: '#6d665e'},
};
const ORDER = ['初頭', '前葉', '中葉', '後葉', '重複', '不明'];
const MAX = 5, MIN_GAP = 8;          // houses to build; closest two may stand (m, centre to centre)
const NUM = ['①', '②', '③', '④', '⑤'];
el('site-name').textContent = D.name;

// ---- terrain and what it says about each place ----
const n = D.n, half = D.size / 2, step = D.step, N2 = n * n;
const cm = new Uint16Array(await (await fetch(D.files.terrain)).arrayBuffer());
const E = new Float32Array(N2);
for (let k = 0; k < N2; k++) E[k] = cm[k] / 100 + D.hmin;
const cl = v => v < 0 ? 0 : v >= n ? n - 1 : v;
const cell = (x, z) => cl(Math.round((z + half) / step)) * n + cl(Math.round((x + half) / step));

function box(src, r) {      // mean filter, edges repeated
  const w = 2 * r + 1, tmp = new Float32Array(N2), out = new Float32Array(N2);
  for (let i = 0; i < n; i++) {
    const o = i * n; let s = 0;
    for (let k = -r; k <= r; k++) s += src[o + cl(k)];
    for (let j = 0; j < n; j++) { tmp[o + j] = s / w; s += src[o + cl(j + r + 1)] - src[o + cl(j - r)]; }
  }
  for (let j = 0; j < n; j++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += tmp[cl(k) * n + j];
    for (let i = 0; i < n; i++) { out[i * n + j] = s / w; s += tmp[cl(i + r + 1) * n + j] - tmp[cl(i - r) * n + j]; }
  }
  return out;
}
function minFilter(src, r) {
  const tmp = new Float32Array(N2), out = new Float32Array(N2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    let m = Infinity; for (let k = -r; k <= r; k++) { const v = src[i * n + cl(j + k)]; if (v < m) m = v; } tmp[i * n + j] = m;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let m = Infinity; for (let k = -r; k <= r; k++) { const v = tmp[cl(i + k) * n + j]; if (v < m) m = v; } out[i * n + j] = m;
  }
  return out;
}
function gradient(F) {
  const gx = new Float32Array(N2), gz = new Float32Array(N2);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = i * n + j;
    gx[k] = (j === 0 ? F[k + 1] - F[k] : j === n - 1 ? F[k] - F[k - 1] : (F[k + 1] - F[k - 1]) / 2) / step;
    gz[k] = (i === 0 ? F[k + n] - F[k] : i === n - 1 ? F[k] - F[k - n] : (F[k + n] - F[k - n]) / 2) / step;
  }
  return [gx, gz];
}
const Es = box(box(box(E, 3), 3), 3);       // about a 3 m Gaussian: the slope of the ground a house stands on
const [GX, GZ] = gradient(Es);
const SLOPE = new Float32Array(N2);
for (let k = 0; k < N2; k++) SLOPE[k] = Math.atan(Math.hypot(GX[k], GZ[k])) * 180 / Math.PI;

// Winter sun: the winter-solstice sun from 9 to 15 h on the local slope, flat ground = 100. No shadows.
const LAT = D.origin.lat * Math.PI / 180, DEC = -23.44 * Math.PI / 180, SUNS = [];
for (let hh = 9; hh <= 15.001; hh += .5) {
  const ha = (hh - 12) * 15 * Math.PI / 180;
  const alt = Math.asin(Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(ha));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(LAT) - Math.tan(DEC) * Math.cos(LAT));   // from south, + west
  SUNS.push([-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)]);            // x east, y up, z south
}
const FLAT = SUNS.reduce((s, v) => s + v[1], 0);
const SUN = new Float32Array(N2);
for (let k = 0; k < N2; k++) {
  const gx = GX[k], gz = GZ[k], norm = Math.sqrt(gx * gx + gz * gz + 1);
  let s = 0;
  for (const [sx, sy, sz] of SUNS) { const c = (-gx * sx + sy - gz * sz) / norm; if (c > 0) s += c; }
  SUN[k] = 100 * s / FLAT;
}

// Distance to the nearest predicted stream line, and height above that line's bottom
// (the lowest ground within 6 m of the nearest point on it).
const DIST = new Float32Array(N2).fill(1e12), NEAR = new Int32Array(N2);
for (const c of G.channels) {
  const p = c.pts;
  for (let q = 0; q + 3 < p.length; q += 2) {
    const x1 = p[q], z1 = p[q + 1], vx = p[q + 2] - x1, vz = p[q + 3] - z1, L2 = vx * vx + vz * vz || 1;
    for (let i = 0; i < n; i++) {
      const z = i * step - half, o = i * n;
      for (let j = 0; j < n; j++) {
        const x = j * step - half;
        let t = ((x - x1) * vx + (z - z1) * vz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = x1 + t * vx, pz = z1 + t * vz, d = (x - px) * (x - px) + (z - pz) * (z - pz);
        if (d < DIST[o + j]) { DIST[o + j] = d; NEAR[o + j] = cell(px, pz); }
      }
    }
  }
}
const EMIN = minFilter(E, Math.round(6 / step));
const RISE = new Float32Array(N2);
for (let k = 0; k < N2; k++) { DIST[k] = Math.sqrt(DIST[k]); RISE[k] = E[k] - EMIN[NEAR[k]]; }
const FIELD = {slope: SLOPE, dist: DIST, rise: RISE, sun: SUN};
const feat = (x, z) => { const k = cell(x, z); return {h: E[k], slope: SLOPE[k], dist: DIST[k], rise: RISE[k], sun: SUN[k]}; };

// The four conditions. Ranges: round numbers that hold most of the excavated houses (shown on the page).
const RULES = [
  {key: 'slope', name: '平らさ', what: '傾き', lo: -Infinity, hi: 10, axis: [0, 30], band: '10°まで',
    fmt: v => v.toFixed(1) + '°', word: v => v < 3 ? '平ら' : v < 10 ? 'ゆるい' : v < 20 ? 'やや急' : '急'},
  {key: 'dist', name: '水場との距離', what: '予想川筋まで', lo: 30, hi: 80, axis: [0, 200], band: '30〜80m',
    fmt: v => Math.round(v) + 'm', word: () => ''},
  {key: 'rise', name: '沢からの高さ', what: '沢より', lo: 5, hi: 13, axis: [-5, 35], band: '5〜13m高い',
    fmt: v => Math.abs(v).toFixed(1) + 'm' + (v >= 0 ? '高い' : '低い'), word: () => ''},
  {key: 'sun', name: '冬の日なた', what: '冬の日差し', lo: 100, hi: Infinity, axis: [40, 160], band: '100以上（平地=100）',
    fmt: v => String(Math.round(v)), word: v => v < 100 ? '平地より弱い' : v < 110 ? '平地なみ' : 'よく当たる'},
];
const pass = (r, v) => v >= r.lo && v <= r.hi;
const FIT = new Uint8Array(N2);
for (let k = 0; k < N2; k++) FIT[k] = RULES.reduce((s, r) => s + pass(r, FIELD[r.key][k]), 0);

const REAL = D.dwellings.map(d => ({...d, f: feat(d.x, d.z)}));
const SITES = (G.sites || []).map(s => ({...s, label: s.name + '遺跡'}));
const RIVER = (D.labels || []).filter(l => !/遺跡$/.test(l.text));

// ---- base map: hillshade on an elevation tint, contour lines, stream lines ----
let lo = Infinity, hi = -Infinity;
for (let k = 0; k < N2; k++) { if (Es[k] < lo) lo = Es[k]; if (Es[k] > hi) hi = Es[k]; }
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const ramp = stops => v => {      // stops: [[value, '#rrggbb'], ...]
  if (v <= stops[0][0]) return hex(stops[0][1]);
  for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i], f = (v - a) / (b - a), A = hex(ca), B = hex(cb);
    return A.map((x, m) => x + (B[m] - x) * f);
  }
  return hex(stops[stops.length - 1][1]);
};
function image(fn) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let k = 0; k < N2; k++) { const [r, gg, b, a] = fn(k); im.data[k * 4] = r; im.data[k * 4 + 1] = gg; im.data[k * 4 + 2] = b; im.data[k * 4 + 3] = a; }
  g.putImageData(im, 0, 0); return c;
}
const base = (() => {
  const [hx, hz] = gradient(box(E, 1)), tint = ramp([[0, '#bfd3a6'], [.5, '#dfe2bd'], [1, '#f1e4c6']]);
  const L = [-Math.SQRT1_2 * Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), -Math.SQRT1_2 * Math.cos(Math.PI / 4)];   // from the north-west
  return image(k => {
    const nx = -hx[k], nz = -hz[k], nn = Math.sqrt(nx * nx + nz * nz + 1);
    const sh = Math.max(0, (nx * L[0] + L[1] + nz * L[2]) / nn), f = .5 + .62 * sh;
    const c = tint((Es[k] - lo) / (hi - lo));
    return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f), 255];
  });
})();
const HINTS = {
  slope: {stops: [[0, '#fbf7ec'], [5, '#f3d27a'], [10, '#e8913a'], [20, '#c4452c'], [30, '#7d1f1f']], a: 170,
    ends: ['平ら', '急（30°）']},
  rise: {stops: [[-5, '#2c6fb5'], [0, '#8fc0e6'], [10, '#f6f2e6'], [20, '#c9a36a'], [35, '#7a5028']], a: 165,
    ends: ['沢より低い', '35m高い']},
  sun: {stops: [[50, '#3f5fa8'], [90, '#a9bfe0'], [100, '#f6f2e6'], [115, '#f2c35a'], [140, '#e07a1f']], a: 165,
    ends: ['日かげ（北向き）', 'よく当たる（南向き）']},
};
const hintImg = {};
const getHint = key => hintImg[key] || (hintImg[key] = (() => {
  const f = ramp(HINTS[key].stops), F = FIELD[key];
  return image(k => [...f(F[k]), HINTS[key].a]);
})());
let fitImg = null;
const getFit = () => fitImg || (fitImg = image(k => FIT[k] === 4 ? [236, 128, 24, 120] : FIT[k] === 3 ? [236, 150, 40, 40] : [0, 0, 0, 0]));

// Contours every 2 m (thick every 10 m), by marching squares on the smoothed ground.
const CONT = {minor: [], major: []};
(() => {
  const P = (i, j) => [j * step - half, i * step - half];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) {
    const a = Es[i * n + j], b = Es[i * n + j + 1], c = Es[(i + 1) * n + j + 1], d = Es[(i + 1) * n + j];
    const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d);
    for (let L = Math.ceil(mn / 2) * 2; L < mx; L += 2) {
      const pts = [], edge = (v1, v2, p1, p2) => {
        if ((v1 - L) * (v2 - L) < 0) { const t = (L - v1) / (v2 - v1); pts.push(p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t); }
      };
      const A = P(i, j), B = P(i, j + 1), C = P(i + 1, j + 1), Dd = P(i + 1, j);
      edge(a, b, A, B); edge(b, c, B, C); edge(c, d, C, Dd); edge(d, a, Dd, A);
      const out = L % 10 === 0 ? CONT.major : CONT.minor;
      if (pts.length >= 4) out.push(pts[0], pts[1], pts[2], pts[3]);
      if (pts.length === 8) out.push(pts[4], pts[5], pts[6], pts[7]);
    }
  }
})();

// ---- state ----
let mode = 'play', hint = 'none', sel = null;   // sel: {kind: 'mine'|'real'|'site', i}
const mine = [];                                 // {x, z}
let judged = [], reveal = 0, anim = null, replayCap = '';
const show = {real: true, fit: true, sites: true};

// ---- view ----
const cv = el('view'), ctx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1, visB = 0, k = 1, ox = 0, oy = 0, fitK = 1, fitted = true, dirty = true;
const SX = x => ox + (x + half) * k, SY = z => oy + (z + half) * k;
const WX = sx => (sx - ox) / k - half, WZ = sy => (sy - oy) / k - half;
function fitView() {
  const s = Math.max(120, Math.min(W - 20, visB - 20));
  fitK = k = s / D.size; ox = (W - D.size * k) / 2; oy = (visB - D.size * k) / 2; fitted = true;
}
function clampView() {
  const m = D.size * k, pad = 60;
  ox = Math.min(W - pad, Math.max(pad - m, ox)); oy = Math.min(visB - pad, Math.max(pad - m, oy));
}
function zoomAt(f, cx, cy) {
  const nk = Math.min(fitK * 8, Math.max(fitK * .9, k * f)), wx = WX(cx), wz = WZ(cy);
  k = nk; ox = cx - (wx + half) * k; oy = cy - (wz + half) * k; fitted = false; clampView(); dirty = true;
}
function resize() {
  const r = cv.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
  dpr = Math.min(2, devicePixelRatio || 1);
  let vb = h;
  if (narrow.matches) { const pr = el('panel').getBoundingClientRect(); vb = Math.max(160, Math.min(h, pr.top - r.top)); }
  if (w === W && h === H && vb === visB) return;
  const cx = WX(W / 2), cz = WZ(visB / 2), keep = !fitted && W > 0;
  W = w; H = h; visB = vb; cv.width = w * dpr; cv.height = h * dpr;
  if (keep) { ox = W / 2 - (cx + half) * k; oy = visB / 2 - (cz + half) * k; clampView(); } else fitView();
}
// The card sits beside what it describes (above the sheet on phones).
function anchor() {
  if (sel.kind === 'mine') { const h = mine[sel.i]; return [SX(h.x), SY(h.z) - 12]; }
  const o = sel.kind === 'real' ? REAL[sel.i] : SITES[sel.i];
  return [SX(o.x), SY(o.z)];
}
function placeCard() {
  const c = el('card');
  if (c.hidden || !sel) return;
  if (narrow.matches) return;
  const [ax, ay] = anchor(), cw = c.offsetWidth, ch = c.offsetHeight;
  let x = ax + 30; if (x + cw > W - 8) x = ax - 30 - cw;
  x = Math.max(8, x);
  const y = Math.max(8, Math.min(visB - ch - 8, ay - ch / 2));
  Object.assign(c.style, {left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto'});
}

// ---- drawing ----
function draw() {
  resize();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e9e4da'; ctx.fillRect(0, 0, W, H);
  const mx = SX(-half), my = SY(-half), ms = D.size * k;
  ctx.imageSmoothingEnabled = k < 2.5;
  ctx.drawImage(base, mx, my, ms, ms);
  if (mode === 'play' && hint !== 'none') ctx.drawImage(getHint(hint), mx, my, ms, ms);
  if (mode === 'result' && show.fit) ctx.drawImage(getFit(), mx, my, ms, ms);
  ctx.strokeStyle = '#b6a57f'; ctx.lineWidth = 1; ctx.strokeRect(mx, my, ms, ms);
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip();
  contours(); streams();
  if (mode === 'result') { if (show.sites) sites(); if (show.real) realHouses(); links(); }
  ctx.restore();
  myHouses();
  furniture();
  placeCard();
}
function contours() {
  for (const [arr, w, c] of [[CONT.minor, .6, 'rgba(110,90,60,.28)'], [CONT.major, 1, 'rgba(100,78,48,.5)']]) {
    if (k < 1.1 && arr === CONT.minor) { ctx.globalAlpha = .6; }
    ctx.beginPath();
    for (let q = 0; q < arr.length; q += 4) { ctx.moveTo(SX(arr[q]), SY(arr[q + 1])); ctx.lineTo(SX(arr[q + 2]), SY(arr[q + 3])); }
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = 1;
  }
}
const SCOL = {1: '#1660b8', 2: '#4b93d6', 3: '#8a4fc8'};
function streams() {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const c of G.channels) {
    ctx.beginPath();
    for (let q = 0; q < c.pts.length; q += 2) ctx[q ? 'lineTo' : 'moveTo'](SX(c.pts[q]), SY(c.pts[q + 1]));
    ctx.setLineDash(c.c === 3 ? [5, 5] : []);
    ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = Math.min(5, 1.6 + c.o * .7) + 2; ctx.stroke();
    ctx.strokeStyle = SCOL[c.c] || SCOL[2]; ctx.lineWidth = Math.min(5, 1.6 + c.o * .7); ctx.stroke();
  }
  ctx.restore();
  ctx.font = `italic 600 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of RIVER) halo(l.text, SX(l.x), SY(l.z), '#1a4f8f');
}
function halo(t, x, y, col, lw = 3.5) {
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,253,248,.92)'; ctx.lineWidth = lw; ctx.strokeText(t, x, y);
  ctx.fillStyle = col; ctx.fillText(t, x, y);
}
const SITE_R = 60;   // metres: "near a site on the town map"
function sites() {
  ctx.font = `600 12.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  for (const [i, s] of SITES.entries()) {
    const x = SX(s.x), y = SY(s.z), isSel = sel && sel.kind === 'site' && sel.i === i;
    ctx.beginPath(); ctx.arc(x, y, SITE_R * k, 0, Math.PI * 2);
    ctx.setLineDash([6, 5]); ctx.strokeStyle = isSel ? '#3c2a7a' : 'rgba(80,60,140,.75)'; ctx.lineWidth = isSel ? 2.4 : 1.5; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(80,60,140,.06)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = '#4b3a8c'; ctx.fill();
    halo(s.label, x, y - 7, '#3c2a7a');
  }
}
const phaseAlpha = p => {
  if (!anim) return 1;
  const t = reveal;
  if (anim.kind === 'reveal') return Math.max(0, Math.min(1, t - p));
  if (t >= ORDER.length) return 1;
  const cur = Math.floor(t);
  return p < cur ? .22 : p === cur ? Math.min(1, (t - cur) * 3) : 0;
};
function realHouses() {
  for (const [i, d] of REAL.entries()) {
    const p = ORDER.indexOf(d.phase), a = phaseAlpha(p);
    if (a <= 0) continue;
    const x = SX(d.x), y = SY(d.z), r = Math.max(3, d.r * k);
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = (PHASES[d.phase] || PHASES['不明']).colour; ctx.fill();
    ctx.strokeStyle = sel && sel.kind === 'real' && sel.i === i ? '#000' : 'rgba(40,25,20,.7)';
    ctx.lineWidth = sel && sel.kind === 'real' && sel.i === i ? 2.5 : 1; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function links() {   // from each of my houses to the nearest real house, when it is close
  if (!show.real || anim) return;
  ctx.font = `600 11.5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const j of judged) {
    if (!j.near || j.near.d > 50) continue;
    const a = [SX(j.x), SY(j.z)], b = [SX(j.near.d0.x), SY(j.near.d0.z)];
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#2b241c'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.setLineDash([]);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 40) halo(Math.round(j.near.d) + 'm', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, '#2b241c');
  }
}
const GRADE_COL = {best: '#1d7a3a', good: '#2f8f83', edge: '#c9902b', site: '#5b45a5', none: '#7d7266'};
function myHouses() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [i, h] of mine.entries()) {
    const x = SX(h.x), y = SY(h.z), isSel = sel && sel.kind === 'mine' && sel.i === i, j = mode === 'result' && judged[i];
    // a small thatched roof over the spot, its number in a badge
    ctx.beginPath(); ctx.moveTo(x - 12, y - 5); ctx.quadraticCurveTo(x - 10, y - 21, x, y - 25); ctx.quadraticCurveTo(x + 10, y - 21, x + 12, y - 5); ctx.closePath();
    ctx.fillStyle = '#a8773f'; ctx.fill(); ctx.strokeStyle = '#4a2f14'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 6, y - 7); ctx.lineTo(x - 3, y - 18); ctx.moveTo(x + 6, y - 7); ctx.lineTo(x + 3, y - 18); ctx.moveTo(x, y - 6); ctx.lineTo(x, y - 20);
    ctx.strokeStyle = 'rgba(74,47,20,.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, isSel ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = j ? GRADE_COL[j.grade] : '#a0582a'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    if (isSel) { ctx.beginPath(); ctx.arc(x, y - 12, 19, 0, Math.PI * 2); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x + 11, y - 24, 7.5, 0, Math.PI * 2); ctx.fillStyle = '#2b241c'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = `700 10.5px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(String(i + 1), x + 11, y - 23.5);
    if (j) {
      ctx.font = `700 12px ${FONT}`;
      halo('+' + j.points, x + 28, y - 10, GRADE_COL[j.grade]);
    }
  }
}
function furniture() {
  // north arrow
  ctx.save(); ctx.translate(26, 30);
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(7, 6); ctx.lineTo(0, 2); ctx.lineTo(-7, 6); ctx.closePath();
  ctx.fillStyle = '#2b241c'; ctx.fill();
  ctx.font = `700 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; halo('北', 0, 9, '#2b241c');
  ctx.restore();
  // scale bar
  const m = [10, 20, 50, 100, 200].find(v => v * k >= 70) || 200, x = 14, y = visB - 16, w = m * k;
  ctx.fillStyle = 'rgba(255,253,248,.85)'; ctx.fillRect(x - 6, y - 20, w + 46, 28);
  ctx.strokeStyle = '#2b241c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y - 5); ctx.stroke();
  ctx.font = `12px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#2b241c'; ctx.fillText(m + 'm', x + w + 6, y);
  // what the blue line is
  ctx.font = `11.5px ${FONT}`;
  const leg = [['予想川筋（地形からの推定）', SCOL[1], []], ['水が地下を流れやすい区間', SCOL[3], [5, 4]]];
  const tw = Math.max(...leg.map(l => ctx.measureText(l[0]).width)), lx = W - tw - 46;
  ctx.fillStyle = 'rgba(255,253,248,.85)'; ctx.fillRect(lx - 6, visB - 50, tw + 40, 42);
  leg.forEach(([t, c, dash], i) => {
    const ly = visB - 33 + i * 18;
    ctx.setLineDash(dash); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, ly - 4); ctx.lineTo(lx + 22, ly - 4); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#2b241c'; ctx.fillText(t, lx + 28, ly);
  });
  if (replayCap && anim) {
    ctx.font = `700 14px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    halo(replayCap, 46, 30, '#2b241c', 4);
  }
}

let raf = 0;
function frame(t) {
  raf = 0;
  if (anim) {
    reveal = Math.max(0, Math.min(anim.end, (t - anim.t0) / anim.per));   // the frame time can be a little before t0
    if (reveal >= anim.end) { const done = anim.done; anim = null; reveal = ORDER.length; done && done(); }
    else replayCap = capFor(reveal);
    dirty = true;
  }
  if (dirty) { dirty = false; draw(); }
  if (anim) raf = requestAnimationFrame(frame);
}
const kick = () => { dirty = true; if (!raf) raf = requestAnimationFrame(frame); };
function capFor(t) {
  const p = ORDER[Math.min(ORDER.length - 1, Math.max(0, Math.floor(t)))], c = REAL.filter(d => d.phase === p).length;
  return `${PHASES[p].name}${PHASES[p].sub ? '（' + PHASES[p].sub + '）' : ''} ${c}軒`;
}

// ---- judging ----
function judge(h) {
  const f = feat(h.x, h.z), checks = RULES.map(r => pass(r, f[r.key]));
  let near = null;
  for (const d of REAL) { const dd = Math.hypot(d.x - h.x, d.z - h.z); if (!near || dd < near.d) near = {d: dd, d0: d}; }
  let grade = 'none', prox = 0, site = null;
  if (near.d <= 10) { grade = 'best'; prox = 8; } else if (near.d <= 25) { grade = 'good'; prox = 5; } else if (near.d <= 50) { grade = 'edge'; prox = 2; }
  if (prox < 4) for (const s of SITES) { const ds = Math.hypot(s.x - h.x, s.z - h.z); if (ds <= SITE_R && (!site || ds < site.d)) site = {d: ds, s}; }
  if (site) { grade = 'site'; prox = 4; }
  const ok = checks.filter(Boolean).length;
  return {x: h.x, z: h.z, f, checks, ok, near, site, grade, prox, points: ok * 3 + prox};
}
const GRADE_TEXT = {
  best: j => `実際の住居跡のすぐそば（${Math.round(j.near.d)}m）`,
  good: j => `ムラの中（実際の住居から${Math.round(j.near.d)}m）`,
  edge: j => `ムラのはずれ（実際の住居から${Math.round(j.near.d)}m）`,
  site: j => `${j.site.s.label}の近く（遺跡地図の位置から${Math.round(j.site.d)}m）`,
  none: j => `住居跡は見つかっていない場所（実際の住居から${Math.round(j.near.d)}m）`,
};
const RANKS = [[90, '縄文の家えらび名人'], [70, 'ムラに迎えられそう'], [45, 'ムラのはずれ暮らし'], [0, '新しい土地の開拓者']];

// ---- card ----
// Beside the house on wide screens; at the top of the sheet on phones, so the map stays free to tap.
function cardFor() {
  const small = narrow.matches, c = el(small ? 'pcard' : 'card');
  el(small ? 'card' : 'pcard').hidden = true;
  if (!sel) { c.hidden = true; return; }
  let h = '<button type="button" class="s3-x" aria-label="閉じる">×</button>';
  const rows = (f, marks) => {
    const cells = RULES.map(r => {
      const v = f[r.key], m = marks ? (pass(r, v) ? '<span class="ok"> ✓</span>' : '<span class="ng"> ✗</span>') : '', w = r.word(v);
      return [r.what, `${r.fmt(v)}${w && !small ? '（' + w + '）' : ''}${m}`];
    });
    return small ? '<ul class="sk-vals">' + cells.map(([a, b]) => `<li><span>${a}</span> ${b}</li>`).join('') + '</ul>'
      : '<table>' + cells.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + '</table>';
  };
  if (sel.kind === 'mine') {
    const hh = mine[sel.i], f = feat(hh.x, hh.z), j = mode === 'result' && judged[sel.i];
    h += `<h3>${NUM[sel.i]} の家<small>標高 ${Math.round(f.h)}m</small></h3>` + rows(f, !!j);
    if (j) h += `<p><b>${GRADE_TEXT[j.grade](j)}</b><br>条件 ${j.ok}/4 で${j.ok * 3}点、近さ${j.prox}点 → <b>${j.points}点</b></p>`;
    else h += '<button type="button" class="sk-btn" data-remove>この家を取り除く</button>';
  } else if (sel.kind === 'real') {
    const d = REAL[sel.i], P = PHASES[d.phase] || PHASES['不明'];
    h += `<h3>実際の住居<small>${P.name}${P.sub ? '（' + P.sub + '）' : ''}</small></h3>
      <p>直径 約${(d.r * 2).toFixed(1)}m・標高 ${Math.round(d.f.h)}m</p>` + rows(d.f, true);
  } else {
    const s = SITES[sel.i], f = feat(s.x, s.z);
    h += `<h3>${s.label}<small>${s.kana}</small></h3><p>${s.periods.join('・')}。${s.note}</p>
      <p class="s3-hint">町の遺跡地図の位置（代表点）。点線の円は採点に使う60mの範囲です。</p>` + rows(f, true);
  }
  c.innerHTML = h; c.hidden = false;
  c.querySelector('.s3-x').onclick = () => select(null);
  const rm = c.querySelector('[data-remove]');
  if (rm) rm.onclick = () => { mine.splice(sel.i, 1); select(null); slots(); };
}
function select(s) {
  sel = s; cardFor(); kick();
  if (s && narrow.matches) el('panel').scrollTop = 0;
  document.querySelectorAll('#slots li').forEach((li, i) => li.classList.toggle('sel', !!s && s.kind === 'mine' && s.i === i));
  document.querySelectorAll('#houses li').forEach((li, i) => li.classList.toggle('sel', !!s && s.kind === 'mine' && s.i === i));
}
let toastT = 0;
function toast(t) {
  const e = el('toast'); e.textContent = t; e.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 2600);
}

// ---- panel ----
function slots() {
  el('slots').innerHTML = NUM.map((s, i) => `<li class="${i < mine.length ? 'on' : ''}" ${i < mine.length ? `title="${i + 1}軒目"` : ''}>${i + 1}</li>`).join('');
  document.querySelectorAll('#slots li.on').forEach((li, i) => { li.onclick = () => select({kind: 'mine', i}); });
  el('check').disabled = mine.length < MAX;
  el('check').textContent = mine.length < MAX ? `答え合わせ（あと${MAX - mine.length}軒）` : '答え合わせ';
  if (sel && sel.kind === 'mine') select(sel);
  kick();
}
function hintScale() {
  const s = el('hint-scale');
  if (hint === 'none') { s.hidden = true; return; }
  const H = HINTS[hint], a = H.stops[0][0], b = H.stops[H.stops.length - 1][0];
  const g = H.stops.map(([v, c]) => `${c} ${((v - a) / (b - a) * 100).toFixed(0)}%`).join(',');
  s.innerHTML = `<span>${H.ends[0]}</span><i style="background:linear-gradient(90deg,${g})"></i><span>${H.ends[1]}</span>`;
  s.hidden = false;
}
document.querySelectorAll('input[name=hint]').forEach(r => r.onchange = () => { hint = r.value; hintScale(); kick(); });
el('reset').onclick = () => { mine.length = 0; select(null); slots(); };
el('check').onclick = () => {
  if (mine.length < MAX) return;
  mode = 'result'; judged = mine.map(judge); select(null);
  el('play').hidden = true; el('result').hidden = false; el('panel').scrollTop = 0;
  results();
  fitView(); show.real = el('show-real').checked = true;
  anim = {kind: 'reveal', t0: performance.now(), per: 450, end: ORDER.length, done: () => { replayCap = ''; countUp(); }};
  el('score').textContent = '0'; el('rank').textContent = '';
  kick();
};
el('again').onclick = () => {
  mode = 'play'; mine.length = 0; judged = []; anim = null; replayCap = '';
  el('play').hidden = false; el('result').hidden = true; el('panel').scrollTop = 0;
  select(null); slots();
};
el('replay').onclick = () => {
  show.real = el('show-real').checked = true;
  anim = {kind: 'replay', t0: performance.now(), per: 1500, end: ORDER.length, done: () => { replayCap = ''; el('replay-cap').textContent = ''; }};
  el('replay-cap').textContent = '初頭から順に、その時期の住居を濃く出します';
  kick();
};
for (const [id, key] of [['show-real', 'real'], ['show-fit', 'fit'], ['show-sites', 'sites']]) el(id).onchange = e => { show[key] = e.target.checked; kick(); };
function countUp() {
  const total = judged.reduce((s, j) => s + j.points, 0), t0 = performance.now();
  const step = t => {
    const f = Math.min(1, (t - t0) / 700);
    el('score').textContent = String(Math.round(total * f));
    if (f < 1) requestAnimationFrame(step); else el('rank').textContent = RANKS.find(r => total >= r[0])[1];
  };
  requestAnimationFrame(step);
}
const pct = (arr, q) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
function results() {
  el('houses').innerHTML = judged.map((j, i) => `<li><span class="n">${i + 1}</span><span class="g">${GRADE_TEXT[j.grade](j)}</span>
    <span class="p">${j.points}点</span><span class="c">条件 ${j.ok}/4（${RULES.filter((r, m) => j.checks[m]).map(r => r.name).join('・') || 'なし'}）</span></li>`).join('');
  document.querySelectorAll('#houses li').forEach((li, i) => { li.onclick = () => select({kind: 'mine', i}); });
  // what the real houses have in common
  const all4 = REAL.filter(d => RULES.every(r => pass(r, d.f[r.key]))).length;
  const ds = REAL.map(d => d.f.dist), rs = REAL.map(d => d.f.rise), sl = REAL.map(d => d.f.slope);
  const shade = REAL.filter(d => d.f.sun < 100).length;
  let fit4 = 0; for (let q = 0; q < N2; q++) fit4 += FIT[q] === 4;
  const fitSites = SITES.filter(s => FIT[cell(s.x, s.z)] === 4).map(s => s.label);
  const me4 = judged.filter(j => j.ok === 4).length, meNear = judged.filter(j => j.near.d <= 25).length;
  el('lesson').innerHTML = `実際の住居${REAL.length}軒の8割は、予想川筋から<b>${Math.round(pct(ds, .1))}〜${Math.round(pct(ds, .9))}m</b>離れ、
    沢より<b>${pct(rs, .1).toFixed(0)}〜${pct(rs, .9).toFixed(0)}m高い</b>、傾き<b>${pct(sl, .9).toFixed(0)}°まで</b>のゆるい尾根の上にあります。
    冬の日差しが平地より弱い北向きの斜面の住居は${shade ? shade + '軒だけ' : '1軒もありません'}。4つの条件すべてに当てはまる住居は${all4}軒です。<br>
    4つの条件がそろう場所（オレンジ）は、この地図の${Math.round(fit4 / N2 * 100)}%${fitSites.length ? '。町の遺跡地図の' + fitSites.join('・') + 'の位置も、そこに入っています' : ''}。<br>
    あなたの家は、5軒のうち${me4}軒が4つの条件をすべて満たし、${meNear}軒が実際の住居から25m以内でした。`;
  // legend with counts per phase
  el('legend').innerHTML = ORDER.map(p => { const c = REAL.filter(d => d.phase === p).length; return c ? `<span><i style="border-color:${PHASES[p].colour};background:${PHASES[p].colour}"></i>${PHASES[p].name} ${c}軒</span>` : ''; }).join('');
  el('strips').innerHTML = RULES.map(stripSVG).join('');
}
function stripSVG(r) {
  const [a, b] = r.axis, Wd = 300, X = v => 10 + (Math.min(b, Math.max(a, v)) - a) / (b - a) * (Wd - 20), ri = RULES.indexOf(r);
  const inN = REAL.filter(d => pass(r, d.f[r.key])).length, unit = r.key === 'slope' ? '°' : r.key === 'sun' ? '' : 'm';
  const bx0 = X(Math.max(a, r.lo)), bx1 = X(Math.min(b, r.hi));
  let s = `<rect x="${bx0}" y="2" width="${bx1 - bx0}" height="66" rx="4" fill="#f6d9a8"/>`;
  REAL.forEach((d, i) => { s += `<circle cx="${X(d.f[r.key]).toFixed(1)}" cy="${56 + ((i * 37) % 17) - 8}" r="2.4" fill="#6f655a" fill-opacity=".55"/>`; });
  // my houses, stacked in rows where they would overlap
  const marks = judged.map((j, i) => ({i, x: X(j.f[r.key]), ok: j.checks[ri]})).sort((p, q) => p.x - q.x), ends = [];
  for (const m of marks) { let row = 0; while (ends[row] !== undefined && m.x - ends[row] < 17) row++; ends[row] = m.x; m.y = 12 + row * 17; }
  for (const m of marks) s += `<circle cx="${m.x.toFixed(1)}" cy="${m.y}" r="8" fill="${m.ok ? '#a0582a' : '#fff'}" stroke="#a0582a" stroke-width="1.6"/>
    <text x="${m.x.toFixed(1)}" y="${m.y + 3.8}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${m.ok ? '#fff' : '#a0582a'}">${m.i + 1}</text>`;
  const ticks = [a, b, ...[r.lo, r.hi].filter(v => isFinite(v) && v > a && v < b)];
  s += `<line x1="10" x2="${Wd - 10}" y1="70" y2="70" stroke="#8d8271"/>` + ticks.map(v =>
    `<line x1="${X(v)}" x2="${X(v)}" y1="70" y2="74" stroke="#8d8271"/><text x="${X(v)}" y="84" text-anchor="middle" font-size="9.5" fill="#6f6455">${v}${unit}</text>`).join('');
  return `<div class="sk-strip"><div class="t"><b>${r.name}（${r.what}）</b><span>範囲 ${r.band}・実際の住居 ${inN}/${REAL.length}軒</span></div>
    <svg viewBox="0 0 ${Wd} 88" role="img" aria-label="${r.name}の比較">${s}</svg></div>`;
}

// ---- input ----
const ptrs = new Map();
let gest = null;
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function hitMine(x, y) {
  let best = -1, bd = 22;
  mine.forEach((h, i) => { const d = Math.hypot(SX(h.x) - x, SY(h.z) - 12 - y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function hitReal(x, y) {
  let best = -1, bd = Infinity;
  REAL.forEach((d, i) => { const dd = Math.hypot(SX(d.x) - x, SY(d.z) - y), lim = Math.max(7, d.r * k + 2); if (dd < lim && dd < bd) { bd = dd; best = i; } });
  return best;
}
function hitSite(x, y) { return SITES.findIndex(s => Math.hypot(SX(s.x) - x, SY(s.z) - y) < 12); }
function tryPlace(x, z, except = -1) {
  if (Math.abs(x) > half - 3 || Math.abs(z) > half - 3) { toast('地形データの外です'); return false; }
  if (mine.some((h, i) => i !== except && Math.hypot(h.x - x, h.z - z) < MIN_GAP)) { toast(`ほかの家に近すぎます（${MIN_GAP}m以上はなしてください）`); return false; }
  return true;
}
function tap(x, y) {
  if (mode === 'play') {
    const i = hitMine(x, y);
    if (i >= 0) { select({kind: 'mine', i}); return; }
    if (mine.length >= MAX) { toast('5軒建てました。家はドラッグで動かせます'); return; }
    const wx = WX(x), wz = WZ(y);
    if (!tryPlace(wx, wz)) return;
    mine.push({x: wx, z: wz}); select({kind: 'mine', i: mine.length - 1}); slots();
    if (mine.length === MAX) toast('5軒そろいました。「答え合わせ」を押してください');
    return;
  }
  let i = hitMine(x, y);
  if (i >= 0) return select({kind: 'mine', i});
  if (show.real && (i = hitReal(x, y)) >= 0) return select({kind: 'real', i});
  if (show.sites && (i = hitSite(x, y)) >= 0) return select({kind: 'site', i});
  select(null);
}
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  const [x, y] = pos(e); ptrs.set(e.pointerId, [x, y]);
  if (ptrs.size === 1) gest = {type: 'tap', x0: x, y0: y, ox0: ox, oy0: oy, hit: mode === 'play' ? hitMine(x, y) : -1};
  else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    gest = {type: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), k0: k, wx: WX((a[0] + b[0]) / 2), wz: WZ((a[1] + b[1]) / 2)};
  }
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  const [x, y] = pos(e); ptrs.set(e.pointerId, [x, y]);
  if (!gest) return;
  if (gest.type === 'pinch' && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    k = Math.min(fitK * 8, Math.max(fitK * .9, gest.k0 * d / gest.d0));
    ox = mx - (gest.wx + half) * k; oy = my - (gest.wz + half) * k; fitted = false; clampView(); kick(); return;
  }
  if (gest.type === 'tap' && Math.hypot(x - gest.x0, y - gest.y0) > 6) {
    if (gest.hit >= 0) { gest.type = 'drag'; gest.from = {...mine[gest.hit]}; select({kind: 'mine', i: gest.hit}); }
    else { gest.type = 'pan'; cv.classList.add('panning'); }
  }
  if (gest.type === 'pan') { ox = gest.ox0 + x - gest.x0; oy = gest.oy0 + y - gest.y0; fitted = false; clampView(); kick(); }
  if (gest.type === 'drag') {
    const h = mine[gest.hit]; h.x = Math.max(-half + 3, Math.min(half - 3, WX(x))); h.z = Math.max(-half + 3, Math.min(half - 3, WZ(y + 12)));
    cardFor(); kick();
  }
});
const up = e => {
  if (!ptrs.has(e.pointerId)) return;
  const [x, y] = pos(e); ptrs.delete(e.pointerId); cv.classList.remove('panning');
  if (!gest) return;
  if (gest.type === 'tap' && ptrs.size === 0) tap(x, y);
  if (gest.type === 'drag') {
    const h = mine[gest.hit];
    if (!tryPlace(h.x, h.z, gest.hit)) { Object.assign(h, gest.from); }
    cardFor(); kick();
  }
  if (ptrs.size === 0) gest = null;
  else if (gest.type === 'pinch') gest = {type: 'pan', x0: [...ptrs.values()][0][0], y0: [...ptrs.values()][0][1], ox0: ox, oy0: oy};
};
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); gest = null; cv.classList.remove('panning'); });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const [x, y] = pos(e);
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { ox -= e.deltaX; fitted = false; clampView(); kick(); return; }
  zoomAt(Math.exp(-e.deltaY * .0015), x, y);
}, {passive: false});
el('zin').onclick = () => zoomAt(1.5, W / 2, visB / 2);
el('zout').onclick = () => zoomAt(1 / 1.5, W / 2, visB / 2);
el('zfit').onclick = () => { fitView(); kick(); };
document.querySelector('.s3-grip').onclick = () => el('panel').classList.toggle('open');
el('panel').addEventListener('transitionend', kick);
addEventListener('resize', kick);
narrow.addEventListener('change', () => { cardFor(); kick(); });

el('loading').remove();
slots(); hintScale(); kick();
window.__sumika = {feat, REAL, RULES, FIT, mine, judge, scr: (x, z) => [SX(x), SY(z)], ms: Math.round(performance.now())};   // for checking in the console
})();

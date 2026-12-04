/* Jomon villages and today's land prices. Land-price points (MLIT, CC BY 4.0), Jomon site points and
   the four "Sori village" conditions computed on the 7.74 m terrain grid (work/build_tochi.py -> tochi-data.js,
   tochi/cond.webp, tochi/feat.webp, tochi/sun.webp). A tap anywhere looks the conditions up in feat/sun. */
(() => {
  'use strict';
  const T = window.TOCHI, D = window.LIDAR || {};
  const el = id => document.getElementById(id);
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  const blank = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
  const narrow = matchMedia('(max-width:820px)');
  const yen = n => n.toLocaleString('ja-JP');
  const tsubo = p => (Math.round(p * 3.30579 / 1000) / 10).toFixed(1);       // 万円 per tsubo
  const km = m => m >= 1000 ? +(m / 1000).toFixed(2) + 'km' : Math.round(m / 10) * 10 + 'm';
  const metres = (a, b) => Math.hypot((a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180), (a.lat - b.lat) * 110950);
  const KSJ = 'https://nlftp.mlit.go.jp/ksj/';
  const DISA = 'https://disaportal.gsi.go.jp/';

  // ---- the four conditions ----
  const RULES = [
    {key: 'slope', icon: '平', name: '平ら', band: '傾き10°まで', fmt: v => v.toFixed(1) + '°'},
    {key: 'dist', icon: '沢', name: '沢に近い', band: '予想川筋から30〜80m', fmt: v => v == null ? '180m以上' : Math.round(v) + 'm'},
    {key: 'rise', icon: '高', name: '沢より少し高い', band: '川筋より5〜13m高い', fmt: v => v == null ? '—' : v.toFixed(1) + 'm'},
    {key: 'sun', icon: '日', name: '冬に日が当たる', band: '冬至の日差しが平地（100）以上', fmt: v => Math.round(v) + ''},
  ];
  const pass = (key, v) => { const [lo, hi] = T.rules[key]; return v != null && v >= lo && (hi == null || v <= hi); };
  const score = f => RULES.filter(r => pass(r.key, f[r.key])).length;
  // what a failed condition means today (explanation, not a finding)
  const today = (key, v) => ({
    slope: '傾いた土地。縄文のムラは避けましたが、今は造成して平らにして建てることもあります。',
    dist: v == null || v > 80 ? '沢から離れた土地。縄文の人には水くみが遠い場所ですが、今は水道があります。' :
      '沢のすぐそば。大雨のときの水の流れに気をつけたい場所です。',
    rise: v != null && v > 13 ? '沢からかなり高い土地。水くみは遠くなりますが、水があふれる心配は小さい側です。' :
      '沢との高さの差が小さい土地。大雨のときの水や水はけに気をつけたい場所です。',
    sun: '冬の日差しが平地より少ない北向きの斜面。冬の暖かさや雪どけに関わります。',
  })[key];
  const condList = f => `<ul class="t-cond">${RULES.map(r => {
    const ok = pass(r.key, f[r.key]);
    return `<li class="${ok ? 'ok' : 'ng'}"><i>${r.icon}</i><div><b>${r.name}</b>：${r.fmt(f[r.key])}<small>ムラの条件：${r.band}${ok ? '' : `<br><span class="t-now">${today(r.key, f[r.key])}</span>`}</small></div></li>`;
  }).join('')}</ul>`;
  const dots = n => `<span class="t-dots" aria-label="4つのうち${n}つ">${'●'.repeat(n)}<span>${'●'.repeat(4 - n)}</span></span>`;
  const verdict = n => n === 4 ? '5000年前のムラと同じ条件がそろう土地です。' : n === 3 ? 'ムラの条件にあと一つの土地です。' :
    n === 2 ? 'ムラの条件の半分がそろう土地です。' : 'ムラの条件からは外れる土地です。';

  // ---- map ----
  const map = L.map('map', {zoomControl: true, minZoom: 11, maxZoom: 19});
  const gsi = 'https://maps.gsi.go.jp/development/ichiran.html';
  const pale = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {maxNativeZoom: 18, attribution: link(gsi, '地理院タイル')}).addTo(map);
  const photo = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {maxNativeZoom: 18, attribution: link(gsi, '地理院タイル')});
  const Shade = L.TileLayer.extend({getTileUrl(c) { const k = c.z + '/' + c.x + '/' + c.y; return this.options.have.has(k) ? 'lidar-tiles/shade/' + k + '.webp' : blank; }});
  const shade = D.shade && new Shade('', {have: new Set(D.shade.tiles), bounds: D.shade.bounds, maxNativeZoom: 17, opacity: .5, className: 'j-shade',
    attribution: `陰影：${link('https://www.geospatial.jp/ckan/dataset/r3-4-50cmdem', '長野県林務部 50cmDEM')}（CC BY）を加工`});
  if (shade) shade.addTo(map);
  const cond = L.imageOverlay('tochi/cond.webp', T.grid.bounds, {opacity: .8, interactive: false, className: 't-cond-layer',
    attribution: `条件の計算：${link('https://tiles.gsj.jp/tiles/elev2/index.html', '産総研シームレス標高タイル')}（原データ：長野県林業総合センター・長野県砂防課）と国土地理院10m標高を加工`}).addTo(map);
  map.attributionControl.addAttribution(`地価：${link(KSJ, '国土数値情報（地価公示・都道府県地価調査）')}（国土交通省）を加工して作成`);

  const Base = L.Control.extend({options: {position: 'topright'}, onAdd() {
    const box = L.DomUtil.create('div', 'j-legend');
    box.innerHTML = `<label><input type="radio" name="tbase" value="pale" checked> 地図＋起伏</label><br>
      <label><input type="radio" name="tbase" value="photo"> 航空写真</label><br>
      <label><input type="checkbox" id="cond-on" checked> <i class="t-sw"></i>条件がそろう土地</label>`;
    L.DomEvent.disableClickPropagation(box);
    box.querySelectorAll('input[name=tbase]').forEach(r => r.onchange = () => {
      map.removeLayer(pale); map.removeLayer(photo);
      (r.value === 'photo' ? photo : pale).addTo(map).bringToBack();
      if (shade) shade.setOpacity(r.value === 'photo' ? .2 : .5);
    });
    box.querySelector('#cond-on').onchange = e => e.target.checked ? cond.addTo(map) : map.removeLayer(cond);
    return box;
  }});
  new Base().addTo(map);
  const legendHtml = `<span><i class="t-sw"></i>ムラの4条件がそろう土地（計算）</span><span><i class="t-site"></i>縄文の遺跡（代表点）</span><span><i class="t-lp"></i>地価の地点（1㎡の価格）</span>`;
  const Legend = L.Control.extend({options: {position: 'bottomleft'}, onAdd() {
    const box = L.DomUtil.create('div', 'j-legend j-legend-map t-legend'); box.innerHTML = legendHtml; return box;
  }});
  new Legend().addTo(map);
  el('legend-inline').innerHTML = legendHtml;
  if (narrow.matches) {
    map.attributionControl.setPosition('topright');
    const a = map.attributionControl.getContainer();
    a.addEventListener('click', e => { if (!e.target.closest('a')) a.classList.toggle('open'); });
  }

  // Jomon sites
  const siteLayer = L.layerGroup().addTo(map);
  for (const s of T.sites) {
    const m = L.circleMarker([s.lat, s.lon], {radius: 5, color: '#fff', weight: 1.5, fillColor: '#5a3a22', fillOpacity: 1, className: 't-site-m'})
      .bindTooltip(`${s.name}<small>${s.periods.join('・')}</small>`, {direction: 'top', offset: [0, -4], className: 't-tip'});
    m.on('click', e => { L.DomEvent.stopPropagation(e); showHere(L.latLng(s.lat, s.lon), s); });
    m.addTo(siteLayer);
  }
  const labels = L.layerGroup();
  for (const s of T.sites) L.marker([s.lat, s.lon], {interactive: false, icon: L.divIcon({className: 't-site-label', html: s.name, iconSize: null, iconAnchor: [-7, 7]})}).addTo(labels);
  const syncLabels = () => map.getZoom() >= 15 ? labels.addTo(map) : map.removeLayer(labels);
  map.on('zoomend', syncLabels);

  // land-price points
  const pins = T.points.map((p, i) => {
    const m = L.marker([p.lat, p.lon], {riseOnHover: true, keyboard: true, title: `${p.label} ${yen(p.price)}円/㎡`,
      icon: L.divIcon({className: 't-pin-wrap', html: `<i class="t-pin-dot"></i><div class="t-pin${p.use === '住宅地' ? '' : ' biz'}"><b>${(p.price / 10000).toFixed(2)}</b>万円</div>`, iconSize: null, iconAnchor: [0, 0]})});
    m.on('click', e => { L.DomEvent.stopPropagation(e); showPoint(i); });
    return m.addTo(map);
  });
  // Tags near the station overlap at town zoom: shift each one up or down until it is clear,
  // and leave a dot at the true place when a tag has moved.
  function declutter() {
    const placed = [];
    const order = T.points.map((p, i) => [map.latLngToContainerPoint([p.lat, p.lon]), i]).sort((a, b) => a[0].y - b[0].y);
    for (const [pt, i] of order) {
      const tag = pins[i].getElement()?.querySelector('.t-pin');
      if (!tag) continue;
      const w = tag.offsetWidth + 4, h = tag.offsetHeight + 3;
      let dy = 0;
      for (const cand of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
        dy = cand > 0 ? cand * h + 14 : cand * h;          // below: clear the dot too
        const box = {x: pt.x - w / 2, y: pt.y - h - 7 + dy, w, h};
        if (!placed.some(b => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h)) { placed.push(box); break; }
      }
      tag.style.setProperty('--dy', dy + 'px');
      tag.classList.toggle('moved', dy !== 0);
    }
  }
  map.on('zoomend', declutter);

  // ---- tap lookup ----
  let FEAT = null, loading = null;
  const readImage = async url => {
    const blob = await (await fetch(url)).blob();
    let img;
    try { img = await createImageBitmap(blob, {premultiplyAlpha: 'none', colorSpaceConversion: 'none'}); }
    catch (e) { img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(blob); }); }
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(img, 0, 0);
    return {w: img.width, h: img.height, d: x.getImageData(0, 0, img.width, img.height).data};
  };
  const loadFeat = () => loading || (loading = Promise.all([readImage('tochi/feat.webp'), readImage('tochi/sun.webp')]).then(([f, s]) => (FEAT = {f, s})));
  function featAt(lat, lon) {
    const g = T.grid, WORLD = 2 ** g.z * g.size, sn = Math.sin(lat * Math.PI / 180);
    const x = (lon + 180) / 360 * WORLD - .5, y = (.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * WORLD - .5;
    const r = Math.round((y - g.row0) / g.down), c = Math.round((x - g.col0) / g.down);
    if (r < 0 || c < 0 || r >= FEAT.f.h || c >= FEAT.f.w) return null;
    const k = (r * FEAT.f.w + c) * 4, d = FEAT.f.d;
    return {slope: d[k] / 2, dist: d[k + 1] === 255 ? null : d[k + 1] * 2, rise: d[k + 2] === 255 ? null : d[k + 2] - 30, sun: FEAT.s.d[k]};
  }
  const nearSites = (ll, n = 3) => T.sites.map(s => [metres(ll, s), s]).sort((a, b) => a[0] - b[0]).slice(0, n);
  const nearPoint = ll => T.points.map((p, i) => [metres(ll, p), p, i]).sort((a, b) => a[0] - b[0])[0];
  const siteList = (ll, skip) => `<ul class="t-near">${nearSites(ll, skip ? 4 : 3).filter(([, s]) => s !== skip).slice(0, 3).map(([d, s]) =>
    `<li data-site="${T.sites.indexOf(s)}"><b>${s.name}</b><span>${km(d)}</span><small>${s.periods.join('・')}${s.src === 'machishi' ? '（町史の中期の主な遺跡）' : ''}</small></li>`).join('')}</ul>`;

  const here = el('here');
  let pin = null;
  function setPin(ll) {
    if (pin) pin.setLatLng(ll); else pin = L.circleMarker(ll, {radius: 9, color: '#2b241c', weight: 2.5, fillColor: '#fff', fillOpacity: .9, interactive: false}).addTo(map);
  }
  function open() {
    el('intro').hidden = true; here.hidden = false;
    el('panel').scrollTop = 0;
  }
  // Phone: keep the sheet half open and slide the map so the place shows above it.
  function reveal(ll, zoom) {
    if (zoom != null && zoom > map.getZoom()) map.setView(ll, zoom, {animate: false});
    if (!narrow.matches) { if (zoom != null) map.panTo(ll); return; }
    el('panel').classList.remove('open');
    const size = map.getSize(), pt = map.latLngToContainerPoint(ll), top = (size.y - el('panel').offsetHeight) / 2;
    map.panBy([pt.x - size.x / 2, pt.y - Math.max(60, top)], {animate: true});
  }
  function close() {
    here.hidden = true; el('intro').hidden = false;
    if (pin) { map.removeLayer(pin); pin = null; }
    pins.forEach(m => m.getElement()?.querySelector('.t-pin')?.classList.remove('on'));
  }
  async function showHere(ll, site, zoom) {
    setPin(ll); pins.forEach(m => m.getElement()?.querySelector('.t-pin')?.classList.remove('on'));
    here.innerHTML = `<button type="button" class="t-x" aria-label="閉じる">×</button><p class="t-muted">読み込み中…</p>`; open();
    await loadFeat();
    const f = featAt(ll.lat, ll.lng);
    const p = {lat: ll.lat, lon: ll.lng};
    if (!f) { here.innerHTML = `<button type="button" class="t-x" aria-label="閉じる">×</button><h2>この場所</h2><p>計算した範囲（富士見町とそのまわり）の外です。</p>`; return; }
    const n = score(f), [dp, , lp] = nearPoint(p);
    here.innerHTML = `<button type="button" class="t-x" aria-label="閉じる">×</button>
      <h2>${site ? `${site.name}遺跡のあたり <small>${site.periods.join('・')}</small>` : 'この場所を縄文の目で見る'}</h2>
      <div class="t-score">${dots(n)}<b>${n}</b><span>/4　${verdict(n)}</span></div>
      <section class="t-sec guess"><h4>計算</h4>${condList(f)}<p class="t-small t-muted">約23m四方の値。標高データから計算した目安で、その土地を測ったものではありません。</p></section>
      <section class="t-sec fact"><h4>調査結果</h4>
        <p><b>近くの縄文の遺跡</b></p>${siteList(p, site)}
        <p><b>近くの地価の地点</b></p>
        <ul class="t-near"><li data-point="${lp}"><b>${T.points[lp].label}</b><span>${km(dp)}</span><small>${yen(T.points[lp].price)}円/㎡（坪 約${tsubo(T.points[lp].price)}万円）・${T.points[lp].use}・${T.points[lp].addr}</small></li></ul>
      </section>
      <p class="t-small">土地の災害の危険は ${link(DISA, '重ねるハザードマップ')} で確かめてください。</p>`;
    reveal(ll, zoom);
  }
  function spark(h) {
    const W = 300, H = 70, xs = h.map(v => v[0]), ys = h.map(v => v[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) * .9, y1 = Math.max(...ys) * 1.05;
    const X = x => 6 + (x - x0) / Math.max(1, x1 - x0) * (W - 12), Y = y => H - 14 - (y - y0) / (y1 - y0) * (H - 24);
    const pts = h.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
    return `<svg class="t-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="${x0}年から${x1}年の価格の動き">
      <polyline points="${pts}" fill="none" stroke="#8a4b1c" stroke-width="2"/>
      <circle cx="${X(x0)}" cy="${Y(h[0][1])}" r="3" fill="#8a4b1c"/><circle cx="${X(x1)}" cy="${Y(h[h.length - 1][1])}" r="3" fill="#8a4b1c"/>
      <text x="6" y="${H - 2}" font-size="10" fill="#6f6455">${x0}年</text><text x="${W - 6}" y="${H - 2}" font-size="10" fill="#6f6455" text-anchor="end">${x1}年</text></svg>`;
  }
  function showPoint(i) {
    const p = T.points[i], ll = L.latLng(p.lat, p.lon), n = p.f.n, h = p.hist, first = h[0];
    setPin(ll);
    pins.forEach((m, j) => m.getElement()?.querySelector('.t-pin')?.classList.toggle('on', j === i));
    const chg = h.length > 1 ? Math.round((p.price / first[1] - 1) * 100) : null;
    here.innerHTML = `<button type="button" class="t-x" aria-label="閉じる">×</button>
      <h2>${p.label} <small>${p.kind === '公示' ? '地価公示' : '地価調査'}・${p.use}</small></h2>
      <p class="t-price-big"><b>${yen(p.price)}</b>円/㎡<span>坪 約${tsubo(p.price)}万円・${p.date}時点・${p.chg ? `前の年から${p.chg > 0 ? '+' : ''}${p.chg}%` : '前の年と同じ'}</span></p>
      <section class="t-sec fact"><h4>調査結果</h4>
        ${h.length > 1 ? `${spark(h)}<p class="t-small">${first[0]}年 ${yen(first[1])}円 → ${h[h.length - 1][0]}年 ${yen(p.price)}円（${chg > 0 ? '+' : ''}${chg}%）</p>` : ''}
        <table class="t-tbl"><tr><th>所在</th><td>${p.addr}</td></tr><tr><th>広さ</th><td>${p.area}㎡</td></tr>
        <tr><th>まわり</th><td>${p.around}</td></tr>${p.zone ? `<tr><th>用途地域</th><td>${p.zone}</td></tr>` : ''}
        <tr><th>駅から</th><td>${p.sta}駅 ${km(p.staM)}</td></tr></table>
        <p><b>近くの縄文の遺跡</b></p>${siteList(p)}
      </section>
      <div class="t-score">${dots(n)}<b>${n}</b><span>/4　${verdict(n)}</span></div>
      <section class="t-sec guess"><h4>計算</h4>${condList(p.f)}<p class="t-small t-muted">約7.7m四方の標高データから計算した目安です。</p></section>
      <p class="t-small t-muted">標準地（その地域で標準的な土地）の1㎡あたりの価格で、個々の土地の売り出し価格ではありません。</p>`;
    open();
    reveal(ll, 15);
  }
  map.on('click', e => showHere(e.latlng));
  here.addEventListener('click', e => {
    if (e.target.closest('.t-x')) { close(); return; }
    const s = e.target.closest('[data-site]'), q = e.target.closest('[data-point]');
    if (s) { const x = T.sites[+s.dataset.site]; showHere(L.latLng(x.lat, x.lon), x, 15); }
    else if (q) showPoint(+q.dataset.point);
  });

  // ---- intro ----
  const S = T.stats, C = T.check.sori;
  el('rules').innerHTML = RULES.map(r => `<li><i>${r.icon}</i><b>${r.name}</b><small>${r.band}</small></li>`).join('');
  el('stats').innerHTML = `<div><b>${Math.round(S.sitesNear / S.sites * 100)}%</b><span>遺跡の${S.sites}か所のうち、オレンジの土地から${S.nearM}m以内</span></div>
    <div><b>${Math.round(S.shareNearBand)}%</b><span>同じ高さ（標高${yen(S.band[0])}〜${yen(S.band[1])}m）の土地全体では</span></div>`;
  el('stats-note').innerHTML = `縄文の遺跡は、オレンジの土地のそばに<b>ふつうの約${(S.sitesNear / S.sites * 100 / S.shareNearBand).toFixed(1)}倍</b>集まっています。オレンジの土地そのものは同じ高さの土地の${S.share4Band}%しかありません。曽利の住居${T.check.of}軒は、すべてオレンジの土地から${S.nearM}m以内です。<span class="t-muted">（計算。遺跡の位置は代表点です）</span>`;
  el('points').innerHTML = T.points.map((p, i) => `<li data-i="${i}">
    <div class="t-price"><b>${yen(p.price)}</b><span>円/㎡</span><small>坪 約${tsubo(p.price)}万円</small></div>
    <div class="t-pinfo"><b>${p.label}</b> <em>${p.kind === '公示' ? '地価公示' : '地価調査'}・${p.use}</em>
      <small>${p.addr}</small>
      <small>${dots(p.f.n)} ムラの条件 ${p.f.n}/4・いちばん近い遺跡 ${p.near[0].name} ${km(p.near[0].m)}</small></div></li>`).join('');
  el('points').addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) showPoint(+li.dataset.i); });
  el('about').innerHTML = `
    <h3>調査結果・公的なデータ</h3>
    <ul>
      <li><b>地価</b>：${link(KSJ, '国土数値情報')}の「地価公示データ」（2026年1月1日時点）と「都道府県地価調査データ」（2026年7月1日時点）、国土交通省、CC BY 4.0。価格は標準地の1㎡あたり。坪は㎡×3.30579で換算。値動きは同じ地点が続けて調べられている年だけを描いています。</li>
      <li><b>縄文の遺跡</b>：町の資料（新井戸尻考古館基本計画 2024）の分布図と『富士見町史』の図から読み取った代表点${S.sites}か所。町内の縄文遺跡は162か所あり、そのうち位置が分かるものです。地図にない場所に遺跡がないとはいえません。</li>
      <li><b>曽利の住居${T.check.of}軒</b>：曽利遺跡の総括報告書（2025）第129図。</li>
      <li><b>届出</b>：文化財保護法第93条（周知の埋蔵文化財包蔵地での土木工事は、着手の60日前までに届出）。</li>
    </ul>
    <h3>計算</h3>
    <ul>
      <li><b>4つの条件</b>は「どこに住む？」と同じ範囲です（傾き10°まで、予想川筋から30〜80m、川筋より5〜13m高い、冬至9〜15時の日差しが平地以上・影は数えない）。ここでは町全体を、約7.7m間隔の標高（産総研シームレス標高タイル：長野県林業総合センター・長野県砂防課のレーザ測量由来、欠けるところは国土地理院10m）から計算しています。予想川筋は水の推定レイヤーと同じ（集水面積0.03km²以上）。</li>
      <li><b>検算</b>：曽利の住居${T.check.of}軒のうち、この計算で4つそろうのは${C.all4}軒（傾き${C.slope}・川筋${C.dist}・高さ${C.rise}・日差し${C.sun}軒）。1mの航空レーザを使った「どこに住む？」では64軒です。格子が粗いぶん、傾きと日差しがぶれます。オレンジの土地から${S.nearM}m以内には${C.near4}軒すべてが入ります。</li>
      <li><b>割合</b>：遺跡の代表点${S.sites}か所のうち${S.sitesNear}か所がオレンジの土地から${S.nearM}m以内。比べる相手は、遺跡と同じ標高（${yen(S.band[0])}〜${yen(S.band[1])}m）の土地全体です。</li>
      <li>地図を押したときの値は約23m四方、地価の地点の値は約7.7m四方です。</li>
    </ul>
    <h3>推定・注意</h3>
    <ul>
      <li>4つの条件は曽利の住居の大部分が入る範囲で、縄文の人がこの基準で場所を選んだという意味ではありません。</li>
      <li>条件が外れたときの「今は…」の説明は、このページの解説です。</li>
      <li>今の住みやすさ（災害の危険、上下水道、道路、買い物）はこの地図では分かりません。${link(DISA, '重ねるハザードマップ')}や町の情報で確かめてください。</li>
      <li>地価は標準地の価格で、個々の土地の売買の価格ではありません。</li>
      <li>予想川筋は地形からの推定で、実際の水の流れや湧水とは違うことがあります。</li>
    </ul>`;

  document.querySelector('.j-grip').onclick = () => el('panel').classList.toggle('open');
  map.fitBounds(L.latLngBounds(T.points.map(p => [p.lat, p.lon]).concat(T.sites.map(s => [s.lat, s.lon]))),
    {paddingTopLeft: [10, 10], paddingBottomRight: narrow.matches ? [10, 260] : [10, 10]});
  syncLabels(); declutter();
  if ('requestIdleCallback' in window) requestIdleCallback(() => loadFeat()); else setTimeout(loadFeat, 1500);
  window.__tochi = {map, featAt: (a, b) => FEAT && featAt(a, b), loadFeat, showPoint, showHere};
})();

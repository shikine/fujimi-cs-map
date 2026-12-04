/* Jomon settlements of Fujimi by period: areas from the town's site-distribution figure, points and
   dwelling counts from excavation reports (data built by work/build_jomon.py into jomon-data.js). */
(() => {
  'use strict';
  const J = window.JOMON, D = window.LIDAR || {};
  const el = id => document.getElementById(id);
  const link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
  const blank = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
  const P = Object.fromEntries(J.periods.map(p => [p.id, p]));
  const ALL = {id: 'all', name: 'すべての時期', years: '約7,000〜2,800年前', colour: '#2b241c',
    sub: '前期から晩期まで、時期ごとの集落を重ねて表示します。町内の縄文遺跡は162か所あり、この地図はそのうち報告書や町の分布図で時期・内容が分かる遺跡と、『富士見町史』の中期の主な遺跡を載せています。', refs: ['plan2024']};
  const ORDER = ['early', 'midA', 'midB', 'late', 'final', 'all'];
  const cites = keys => keys.map(k => J.refs[k] && link(J.refs[k].url, J.refs[k].short)).filter(Boolean).join('・');
  const narrow = matchMedia('(max-width:820px)');

  const map = L.map('map', {zoomControl: true, minZoom: 11, maxZoom: 19});
  const gsi = 'https://maps.gsi.go.jp/development/ichiran.html';
  const pale = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png', {maxNativeZoom: 18, attribution: link(gsi, '地理院タイル')}).addTo(map);
  const photo = L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg', {maxNativeZoom: 18, attribution: link(gsi, '地理院タイル')});
  // Relief from the 50 cm DEM (Fujimi only), multiplied over the base so the ridges and valleys read.
  const Shade = L.TileLayer.extend({getTileUrl(c) { const k = c.z + '/' + c.x + '/' + c.y; return this.options.have.has(k) ? 'lidar-tiles/shade/' + k + '.webp' : blank; }});
  const shade = D.shade && new Shade('', {have: new Set(D.shade.tiles), bounds: D.shade.bounds, maxNativeZoom: 17, opacity: .55, className: 'j-shade',
    attribution: `陰影：${link('https://www.geospatial.jp/ckan/dataset/r3-4-50cmdem', '長野県林務部 50cmDEM')}（CC BY）を加工`});
  if (shade) shade.addTo(map);

  const Base = L.Control.extend({options: {position: 'topright'}, onAdd() {
    const box = L.DomUtil.create('div', 'j-legend');
    box.innerHTML = `<label><input type="radio" name="jbase" value="pale" checked> 地図＋起伏</label><br>
      <label><input type="radio" name="jbase" value="photo"> 航空写真</label>`;
    L.DomEvent.disableClickPropagation(box);
    box.querySelectorAll('input').forEach(r => r.onchange = () => {
      map.removeLayer(pale); map.removeLayer(photo);
      (r.value === 'photo' ? photo : pale).addTo(map).bringToBack();
      if (shade) shade.setOpacity(r.value === 'photo' ? .25 : .55);
    });
    return box;
  }});
  new Base().addTo(map);

  const legendHtml = J.periods.map(p => `<span><i style="background:${p.colour}"></i>${p.name}</span>`).join('') +
    `<span><i class="ring" style="border:2px solid #555"></i>円の大きさ＝報告書の住居数</span><span><i style="background:#8f8a86"></i>時期不明の範囲（すべてのみ）</span>` +
    `<span><i class="ring machi-dot"></i><i class="ring machi-ring"></i>町史の中期の遺跡（●重要）</span>`;
  const Legend = L.Control.extend({options: {position: 'bottomleft'}, onAdd() {
    const box = L.DomUtil.create('div', 'j-legend j-legend-map');
    box.innerHTML = legendHtml;
    return box;
  }});
  new Legend().addTo(map);
  el('legend-inline').innerHTML = legendHtml;
  // Phone: the sheet covers the bottom corners, so the credits fold into a tap target at the top.
  if (narrow.matches) {
    map.attributionControl.setPosition('topright');
    const a = map.attributionControl.getContainer();
    a.addEventListener('click', e => { if (!e.target.closest('a')) a.classList.toggle('open'); });
  }

  // Period areas from the town's figure.
  const b = J.areas.bounds;
  const areas = Object.fromEntries(Object.entries(J.areas.files).map(([id, f]) => [id, L.imageOverlay(f, b, {opacity: .62, interactive: false,
    attribution: `集落の範囲：${link(J.refs.plan2024.url, '富士見町（2024）新井戸尻考古館基本計画')}の分布図をもとに作成`})]));

  // Sites
  const houses = (s, pid) => {
    if (pid === 'all') return s.total || Object.values(s.periods).reduce((n, e) => n + (e.houses || 0), 0) || null;
    return s.periods[pid] && s.periods[pid].houses;
  };
  const radius = n => n ? 6 + 2.3 * Math.sqrt(n) : 5;
  const mainPeriod = s => Object.keys(s.periods)[0];
  const popup = s => {
    const rows = ORDER.filter(id => s.periods[id]).map(id => {
      const e = s.periods[id];
      return `<p><span class="tag" style="background:${P[id].colour}">${P[id].name}</span>${e.houses ? `<b>住居${e.houses}軒</b> ` : ''}${e.note}</p>`;
    }).join('');
    const machi = s.machishi ? `<p class="machi">『富士見町史』の中期の主な遺跡に${s.machishi === 'dot' ? '<b>●重要遺跡</b>' : '○'}として載る（${cites(['machishi'])}）。</p>` : '';
    const where = {plan: '町の分布図の範囲の中心', report: '報告書抄録の代表点', machishi: '町史の分布図の印'}[s.pos];
    return `<div class="j-pop"><h3>${s.name}<small>${s.kana || ''}</small></h3>${rows}${s.totalNote ? `<p>${s.totalNote}</p>` : ''}${machi}
      <p class="src">位置：${where}${s.posNote ? '。' + s.posNote : ''}／出典：${cites(s.refs)}</p></div>`;
  };
  const markers = J.sites.map(s => {
    const m = L.circleMarker([s.lat, s.lon], {radius: 5, weight: 2, color: '#fff', fillOpacity: .95});
    m.bindPopup(popup(s), {maxWidth: 320, autoPanPaddingBottomRight: narrow.matches ? [10, 260] : [10, 10]});
    m.bindTooltip(s.name, {permanent: true, direction: 'right', offset: [6, 0], className: 'j-label'});
    m.site = s;
    return m;
  });
  const group = L.featureGroup(markers).addTo(map);

  // 曽利: each dwelling read from the report's fig.129 (position, size, period), drawn as a circle in metres.
  const SORI = J.sori;
  const SUB = {'初頭': '#eeb1d8', '前葉': '#d66fb6', '中葉': '#9c1f78', '後葉': '#df8a1c', '重複': '#a39a8e', '不明': '#6d665e'};
  const SUBNAME = {'初頭': '中期初頭（九兵衛尾根期）', '前葉': '中期前葉（狢沢・新道期）', '中葉': '中期中葉（藤内・井戸尻期）', '後葉': '中期後葉（曽利期）', '重複': '多時期の重複', '不明': '時期不明'};
  const subPeriod = Object.fromEntries(SORI.phases.map(p => [p.name, p.period]));
  const homes = L.featureGroup(SORI.dwellings.map(d => {
    const c = L.circle([d.lat, d.lon], {radius: d.r, weight: 1.5, color: '#3a2a1a', fillColor: SUB[d.phase], fillOpacity: .85})
      .bindPopup(`<div class="j-pop"><h3>曽利遺跡の住居<small>${SUBNAME[d.phase]}</small></h3><p>直径およそ${Math.round(d.r * 2)}m。位置・大きさ・時期は総括報告書の${SORI.figure}から読み取ったもの（${cites([SORI.ref])}）。</p></div>`);
    c.phase = d.phase;
    return c;
  }));
  const HOUSE_ZOOM = 16;
  function showHouses() {
    if (map.getZoom() >= HOUSE_ZOOM) homes.addTo(map); else map.removeLayer(homes);
  }
  map.on('zoomend', showHouses);

  // Middle Jomon sites of the town history (『富士見町史』) that are not on the page from the reports:
  // ● important / ○ other, shown in the Middle Jomon views and "all" (the map has no finer periods).
  const MACHI = J.machishi;
  const machiName = s => s.name + (s.uncertain ? '？' : '');
  const machiPopup = s => `<div class="j-pop"><h3>${machiName(s)}<small>${s.mark === 'dot' ? '●重要遺跡' : '○'}</small></h3>
      <p><span class="tag" style="background:#4a3426">中期</span>『富士見町史』の「${MACHI.figure}」に載る遺跡。中期の中のどの時期かは、この図からは分からない。</p>
      ${s.note ? `<p>${s.note}</p>` : ''}${s.uncertain ? '<p>名前は図の小さな文字から読んだもので、読み違いがあるかもしれない。</p>' : ''}
      <p class="src">位置：町史の分布図の印（縮尺が小さく、100m程度ずれることがある）／出典：${cites(s.refs)}</p></div>`;
  const machiMarkers = MACHI.sites.map(s => {
    const dot = s.mark === 'dot';
    const m = L.circleMarker([s.lat, s.lon], {radius: dot ? 5 : 4, weight: dot ? 1.5 : 2, color: dot ? '#fff' : '#4a3426',
      fillColor: dot ? '#4a3426' : '#fff', fillOpacity: 1});
    m.bindPopup(machiPopup(s), {maxWidth: 320, autoPanPaddingBottomRight: narrow.matches ? [10, 260] : [10, 10]});
    m.bindTooltip(machiName(s), {permanent: true, direction: 'right', offset: [5, 0], className: 'j-label j-label-machi'});
    m.site = s;
    return m;
  });
  const machi = L.featureGroup(machiMarkers);
  let machiWanted = true;
  const machiOn = () => machiWanted && ['midA', 'midB', 'all'].includes(current);
  function showMachi() {
    if (machiOn()) { machi.addTo(map); markers.forEach(m => m.active && m.bringToFront()); } else map.removeLayer(machi);
    const on = map.getZoom() >= 15;
    machiMarkers.forEach(m => { const t = m.getTooltip(); if (t) t.setOpacity(on ? 1 : 0); });
  }
  map.on('zoomend', showMachi);

  let current = 'midA', timer = 0;
  function showLabels() {
    const on = map.getZoom() >= 14;
    markers.forEach(m => { const t = m.getTooltip(); if (t) t.setOpacity(on && m.active ? 1 : 0); });
  }
  function select(pid) {
    current = pid;
    const per = pid === 'all' ? ALL : P[pid];
    Object.entries(areas).forEach(([id, layer]) => {
      const on = pid === 'all' ? true : id === pid;
      if (on) layer.addTo(map); else map.removeLayer(layer);
      layer.setOpacity(pid === 'all' ? (id === 'unknown' ? .45 : .5) : .62);
    });
    let n = 0, h = 0, hasHouses = false;
    markers.forEach(m => {
      const s = m.site, e = pid === 'all' ? true : s.periods[pid];
      m.active = !!e;
      if (e) {
        n++;
        const k = houses(s, pid); if (k) { h += k; hasHouses = true; }
        const col = pid === 'all' ? (P[mainPeriod(s)] || {colour: '#8f8a86'}).colour : per.colour;
        m.setStyle({radius: radius(k), fillColor: col, color: '#fff', weight: 2, opacity: 1, fillOpacity: .95, dashArray: e.uncertain ? '3 3' : null});
        m.setRadius(radius(k));
        m.bringToFront();
      } else {
        m.setStyle({fillColor: '#b8afa2', color: '#fff', weight: 1, opacity: .7, fillOpacity: .45, dashArray: null});
        m.setRadius(3.5);
      }
    });
    showLabels();
    // 曽利 dwellings: the selected period's houses solid, the rest as faint outlines.
    homes.eachLayer(c => {
      const on = pid === 'all' ? true : subPeriod[c.phase] === pid;
      c.setStyle(on ? {fillColor: SUB[c.phase], fillOpacity: .85, opacity: 1, weight: 1.5, dashArray: null}
                    : {fillColor: '#ffffff', fillOpacity: .15, opacity: .45, weight: 1, dashArray: '2 3'});
      if (on) c.bringToFront();
    });
    renderSori(pid);
    showMachi();
    renderMachi(pid);
    document.querySelectorAll('#periods button').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.id === pid)));
    el('p-name').textContent = per.name;
    el('p-years').textContent = per.years + (['early', 'late', 'final'].includes(pid) ? '（目安）' : '');
    el('p-sub').innerHTML = `${per.sub} <small>（${cites(per.refs)}）</small>`;
    el('p-stats').innerHTML = `<div><b>${n}</b><span>報告書・町の分布図の集落・遺跡</span></div><div><b>${hasHouses ? h + '軒' : '―'}</b><span>報告書に数がある住居（調べた範囲のみ）</span></div>` +
      (machiOn() ? `<div><b>+${MACHI.sites.length}</b><span>町史の中期の遺跡（黒い印）</span></div>` : '');
    const list = markers.filter(m => m.active).map(m => m.site)
      .sort((a, c) => (houses(c, pid) || 0) - (houses(a, pid) || 0) || a.lat - c.lat);
    el('p-sites').innerHTML = list.map(s => {
      const k = houses(s, pid), e = pid === 'all' ? null : s.periods[pid];
      const col = pid === 'all' ? (P[mainPeriod(s)] || {colour: '#8f8a86'}).colour : per.colour;
      const note = e ? e.note : (s.totalNote || Object.values(s.periods).map(x => x.note)[0] || '');
      const r = Math.max(10, Math.min(22, radius(k) * 1.4));
      const mk = s.machishi ? `<em>町史${s.machishi === 'dot' ? '●' : '○'}</em>` : '';
      return `<li data-name="${s.name}"><span class="j-dot" style="width:${r}px;height:${r}px;background:${col}"></span><div><b>${s.name}</b>${k ? `<em>住居${k}軒</em>` : ''}${mk}<small>${note}</small></div></li>`;
    }).join('');
    el('p-sites').querySelectorAll('li').forEach(li => li.onclick = () => {
      const m = markers.find(x => x.site.name === li.dataset.name);
      if (narrow.matches) el('panel').classList.remove('open');
      map.setView(m.getLatLng(), Math.max(map.getZoom(), 15), {animate: true});
      m.openPopup();
    });
  }

  // Panel section on 曽利: counts per phase from the figure, and a button to fly to the houses.
  const counts = SORI.dwellings.reduce((o, d) => (o[d.phase] = (o[d.phase] || 0) + 1, o), {});
  function renderSori(pid) {
    const rows = Object.keys(SUB).filter(p => counts[p]).map(p => {
      const on = pid === 'all' || subPeriod[p] === pid;
      return `<span class="${on ? '' : 'off'}"><i style="background:${SUB[p]}"></i>${SUBNAME[p]} ${counts[p]}軒</span>`;
    }).join('');
    el('sori').innerHTML = `<h3>曽利のムラ ― 住居の配置</h3>
      <p>総括報告書の第129図（1/1500）から、住居${SORI.dwellings.length}軒の位置・大きさ・時期を読み取って地図に重ねました。拡大すると円で表示されます。選んだ時期の住居ははっきり、ほかの時期は点線で示します。</p>
      <div class="j-sori-legend">${rows}</div>
      <p>中期初頭は環状集落で、中央広場は今の井戸尻考古館の北側の芝地とみられます。時期が下るにつれて集落の中心は南へ移り（図から測ると、後葉の住居の中心は初頭〜中葉より30〜40m南）、中期後葉（曽利期）の集落は考古館の南側にも広がります。遺跡の南半分は未調査です（${cites([SORI.ref])}）。</p>
      <p class="j-cite">2021〜23年の調査で、曽利遺跡の範囲は北側（それまで大花遺跡とされた範囲の一部）まで広がることが分かりました。色の面の範囲（町の分布図、2024年）はそれ以前のものなので、住居の円がその北側にはみ出して見えます。</p>
      <button type="button" id="sori-go" class="j-go">曽利のムラを見る</button> <a class="j-go" href="site3d.html?site=sori">3Dで眺める（住居を再現）</a> <a class="j-go" href="section.html?site=sori">輪切りで見る（断面図）</a> <a class="j-go" href="sumika.html?site=sori">どこに住む？ゲーム</a> <a class="j-go" href="koyomi.html">道具で読む一年</a> <a class="j-go" href="tochi.html">今の土地と比べる（地価）</a>`;
    el('sori-go').onclick = () => {
      if (narrow.matches) el('panel').classList.remove('open');
      // Circles have no bounds until they are on the map, so use their centres.
      map.fitBounds(L.latLngBounds(SORI.dwellings.map(d => [d.lat, d.lon])), {paddingTopLeft: [20, 20], paddingBottomRight: narrow.matches ? [20, 240] : [20, 20], maxZoom: 18});
    };
  }

  // Panel section on the town-history sites: what they are, a toggle, and a list to fly to.
  const machiList = machiMarkers.slice().sort((a, c) => (a.site.mark === c.site.mark ? 0 : a.site.mark === 'dot' ? -1 : 1) || c.site.lat - a.site.lat);
  let machiOpen = false;
  function renderMachi(pid) {
    const nDot = MACHI.sites.filter(s => s.mark === 'dot').length;
    const mid = ['midA', 'midB', 'all'].includes(pid);
    el('machi').innerHTML = `<h3>『富士見町史』の中期の遺跡</h3>
      <p>町史の分布図「${MACHI.figure}」から${MACHI.total}か所を読み取りました。うち${MACHI.matched}か所はこの地図の遺跡と同じで、残りの${MACHI.sites.length}か所を黒い印（●重要遺跡${nDot}・○${MACHI.sites.length - nDot}）で示します。中期の中のどの時期かはこの図から分からないので、中期と「すべての時期」の表示で出します${mid ? '' : '（今の時期では隠しています）'}。</p>
      <label class="j-check"><input type="checkbox" id="machi-on" ${machiWanted ? 'checked' : ''}> 地図に表示する</label>
      <details id="machi-list" ${machiOpen ? 'open' : ''}><summary>遺跡の一覧（${MACHI.sites.length}か所、北から）</summary>
      <ul>${machiList.map((m, i) => `<li data-i="${i}"><i class="${m.site.mark === 'dot' ? 'machi-dot' : 'machi-ring'}"></i>${machiName(m.site)}</li>`).join('')}</ul></details>
      <p class="j-cite">図は縮尺が小さく、位置は100m程度ずれることがあります。名前の読みが不確かなものには「？」を付けました。</p>`;
    el('machi-on').onchange = e => { machiWanted = e.target.checked; select(current); };
    el('machi-list').ontoggle = e => { machiOpen = e.target.open; };
    el('machi-list').querySelectorAll('li').forEach(li => li.onclick = () => {
      const m = machiList[+li.dataset.i];
      if (!['midA', 'midB', 'all'].includes(current)) select('midA');
      if (!machiWanted) { machiWanted = true; select(current); }
      if (narrow.matches) el('panel').classList.remove('open');
      map.setView(m.getLatLng(), Math.max(map.getZoom(), 15), {animate: true});
      m.openPopup();
    });
  }

  el('periods').innerHTML = ORDER.map(id => {
    const p = id === 'all' ? ALL : P[id];
    return `<button type="button" data-id="${id}" aria-pressed="false"><i style="background:${p.colour}"></i>${p.name}</button>`;
  }).join('');
  el('periods').querySelectorAll('button').forEach(btn => btn.onclick = () => { stop(); select(btn.dataset.id); });

  function stop() { if (timer) clearInterval(timer); timer = 0; el('play').textContent = '▶'; el('play').setAttribute('aria-label', '時期を順に再生'); }
  el('play').onclick = () => {
    if (timer) { stop(); return; }
    const seq = ['early', 'midA', 'midB', 'late', 'final'];
    let i = Math.max(0, seq.indexOf(current));
    if (current === 'final' || current === 'all') i = -1;
    const next = () => { i = (i + 1) % seq.length; select(seq[i]); if (i === seq.length - 1) stop(); };
    next();
    timer = setInterval(next, 3200);
    el('play').textContent = '❚❚'; el('play').setAttribute('aria-label', '一時停止');
  };
  map.on('zoomend', showLabels);

  // Phone: drag handle toggles the sheet height.
  document.querySelector('.j-grip').onclick = () => el('panel').classList.toggle('open');

  const refs = Object.values(J.refs).map(r => `<li>${link(r.url, r.cite)}</li>`).join('');
  el('about').innerHTML = `
    <h3>集落の範囲（色の面）</h3>
    <p>${link(J.refs.plan2024.url, '富士見町（2024）新井戸尻考古館基本計画')}に載っている「井戸尻遺跡群」の時期別分布図（緑＝前期、桃＝中期前葉〜中葉、橙＝中期後葉、青＝後期）を、国土地理院の地形図と道路・線路・等高線の重なりで位置合わせし、色ごとに抜き出して描き直しました。報告書抄録の代表点との差は、多くの遺跡で50〜200mです。図の凡例にない薄赤の範囲（5か所）は「時期不明」として、「すべての時期」だけに表示しています。井戸尻遺跡群の外側（広原・蛇込・御射山中・坪平）は、報告書抄録の代表点だけを示しています。</p>
    <h3>晩期（紫）</h3>
    <p>町の分布図には晩期の色がないので、晩期は面を描かず、発掘調査報告書に晩期の遺構や遺物が書かれた遺跡を点で示しています（中尾・机原三本松・唐渡宮・居平・曽利・大花・坂平・山沢上）。中尾の住居3軒は机原三本松の報告書、中尾・山沢上の時期は報告書に載っている町の遺跡台帳によります。土器片だけ、または後期〜晩期と幅のあるもの（曽利・坂平）は点線の円です。</p>
    <h3>町史の中期の遺跡（黒い印）</h3>
    <p>${link(J.refs.machishi.url, '富士見町（2024）新井戸尻考古館基本計画')}のp.4に再掲されている『富士見町史』上巻の「${MACHI.figure}」から、印（●重要遺跡・○）と遺跡名を読み取り、図の標高点や報告書で位置の分かる遺跡など8点で国土地理院の地図に位置合わせしました（合わせた点のずれは30〜130m）。${MACHI.total}か所のうち${MACHI.matched}か所は報告書や町の分布図の遺跡と同じなので、その遺跡の説明に「町史●／○」と書き添えました。御所平・札沢は、報告書抄録の代表点が町史の図の位置から400m余り離れていたため、図の位置に置いています。</p>
    <h3>円と住居の数</h3>
    <p>円の大きさは、発掘調査報告書や抄録に書かれた竪穴住居の数です。調査した範囲で見つかった数で、集落にあった住居の総数ではありません。数の書かれていない遺跡は小さな円です。</p>
    <h3>年代</h3>
    <p>中期は町の土器編年表（中期＝約5,500〜4,500年前。九兵衛尾根式→狢沢式→新道式→藤内式→井戸尻式→曽利式）によります。前期・後期・晩期の年代は一般的な目安です。</p>
    <h3>八ヶ岳山麓の集落の特徴</h3>
    <p>曽利遺跡の総括報告書（${cites(['sori2025'])}）は、八ヶ岳西南麓の集落の特徴を次のようにまとめています。</p>
    <ol><li>一つの尾根の上で場所を変えながら、時期の違う集落が次々に営まれる。</li>
      <li>大きな集落のまわりに、中・小の集落が短い期間営まれる。</li>
      <li>同じ時期の集落が、沢をはさんで向き合う（井戸尻と曽利は百々川をはさんで向き合う）。</li></ol>
    <h3>この地図で分からないこと</h3>
    <p>町内の縄文遺跡は162か所（遺跡全体は204か所、${cites(['plan2024'])}）で、この地図はそのうち${J.sites.length + MACHI.sites.length}か所（報告書・町の分布図から${J.sites.length}、町史から${MACHI.sites.length}）です。発掘されていない場所に集落がなかったとはいえません。住居の配置や家の形の再現は、報告書の図面をさらに読み込む必要があります。</p>
    <h3>出典</h3><ul>${refs}</ul>`;

  // Initial view: the Idojiri site group (the outlying sites are a zoom-out away), leaving room for the phone sheet.
  map.fitBounds(b, {paddingTopLeft: [10, 10], paddingBottomRight: narrow.matches ? [10, 260] : [10, 10]});
  select(current);
  showHouses();
})();

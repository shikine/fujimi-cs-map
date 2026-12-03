/* 道具で読む 曽利のムラの一年: the tools and plant remains found at 曽利 (2025 report), with clues on how
   they were used (曽利 2025 analyses, 唐渡宮 1988 use-wear notes), laid out on a ring of the year.
   What was found and the clues are from the reports; the months each task is placed in are this page's guess. */
(function () {
'use strict';
const el = id => document.getElementById(id);
const narrow = matchMedia('(max-width:820px)');
const REF = {sori: '曽利 2025', karato: '唐渡宮 1988'};

// ---- icons (40x40) ----
const ICON = {
  kuwa: '<path d="M15 5h10l4 27c-6 4-12 4-18 0z" fill="#8f8a7f" stroke="#4d4740" stroke-width="1.5"/><path d="M16 12h8M15.5 19h9" stroke="#6d675e" stroke-width="1" opacity=".6"/>',
  hocho: '<path d="M5 15c10-6 20-6 30 0l-2 10c-9 4-17 4-26 0z" fill="#8a8578" stroke="#4d4740" stroke-width="1.5"/><path d="M8 24c8 3 16 3 24 0" stroke="#d8d2c4" stroke-width="1.2" fill="none"/>',
  kubomi: '<ellipse cx="20" cy="22" rx="15" ry="11" fill="#9c958a" stroke="#4d4740" stroke-width="1.5"/><ellipse cx="20" cy="21" rx="4.5" ry="3.2" fill="#5d574f"/>',
  usu: '<ellipse cx="20" cy="26" rx="17" ry="9.5" fill="#8d877c" stroke="#4d4740" stroke-width="1.5"/><ellipse cx="20" cy="25" rx="11" ry="5" fill="#a9a397"/><ellipse cx="25" cy="15" rx="7" ry="5" fill="#b3ac9f" stroke="#4d4740" stroke-width="1.3"/>',
  fukabachi: '<path d="M9 7h22l-3 24c-1 4-15 4-16 0z" fill="#b07a4f" stroke="#5a3a22" stroke-width="1.5"/><path d="M10 13h20M11 19c6 3 12 3 18 0M12 25c5 2 11 2 16 0" stroke="#7a4f2e" stroke-width="1.1" fill="none"/>',
  yuko: '<path d="M12 7h16v5l3 2v14c0 5-22 5-22 0V14l3-2z" fill="#a8603c" stroke="#5a3a22" stroke-width="1.5"/><path d="M8.5 14h23" stroke="#5a3a22" stroke-width="1.8"/><circle cx="14" cy="10.5" r="1.1" fill="#3b2414"/><circle cx="20" cy="10.5" r="1.1" fill="#3b2414"/><circle cx="26" cy="10.5" r="1.1" fill="#3b2414"/>',
  tsurite: '<path d="M8 23c0 9 24 9 24 0z" fill="#b07a4f" stroke="#5a3a22" stroke-width="1.5"/><path d="M10 23c0-15 20-15 20 0" fill="none" stroke="#5a3a22" stroke-width="2.6"/><path d="M20 14c-3.5 3-2.5 6.5 0 7.5c2.5-1 3.5-4.5 0-7.5z" fill="#f2a93b"/>',
  zoku: '<path d="M20 4l9 26l-5-3l-4 7l-4-7l-5 3z" fill="#2f2f38" stroke="#121218" stroke-width="1.2"/><path d="M20 9l3.5 13" stroke="#77778a" stroke-width="1"/>',
  sui: '<ellipse cx="20" cy="20" rx="11" ry="15" fill="#9a958b" stroke="#4d4740" stroke-width="1.5"/><path d="M9 20h22" stroke="#4d4740" stroke-width="2.4"/>',
  ono: '<path d="M13 6c4-2 10-2 14 0l3 24c-6 5-14 5-20 0z" fill="#6f7f6c" stroke="#3a4537" stroke-width="1.5"/><path d="M11 29c6 4 12 4 18 0" stroke="#cbd6c5" stroke-width="1.3" fill="none"/>',
  kuri: '<path d="M20 6c6 5 13 10 13 18c0 6-6 10-13 10S7 30 7 24c0-8 7-13 13-18z" fill="#8a4b22" stroke="#4a2810" stroke-width="1.5"/><path d="M9 26c7 3 15 3 22 0" stroke="#e2c79f" stroke-width="3" fill="none"/>',
};
const svgIcon = (k, cls = '') => `<svg viewBox="0 0 40 40" class="${cls}" aria-hidden="true">${ICON[k]}</svg>`;

// ---- tools: what was found, clues to their use (reports), and the guess (this page) ----
const TOOLS = [
  {id: 'kuwa', name: '石鍬', alias: '打製石斧', works: ['dig'],
    found: [['多くの住居址や小竪穴から出ている。刃の形で、有肩刃広鍬・偏刃鍬・靴形鍬などに分けられている（106号住居址など）。', 'sori'],
      ['110号住居址（中期初頭）では、14点がまとまって出た。', 'sori']],
    clue: [['刃の縁に「土擦れ」が見られるものがある。靴形のものは、草取りの鎌に当てられている。', 'karato']],
    guess: '土を掘る道具。根を掘る、竪穴や貯蔵穴を掘る、畑を耕す、などが考えられます。「石鍬」は、八ヶ岳南麓で作物が育てられていたとみる立場からの呼び名です。根を掘るなら葉が枯れた秋〜春、畑なら春とみて、春と秋に置きました。'},
  {id: 'hocho', name: '石庖丁', alias: '横刃形石器', works: ['cut'],
    found: [['住居址から多く出ている。端に抉りを入れた「側端抉り入り石庖丁」もある。106号住居址の横刃型石器は「石庖丁とするにはあまり定型的ではない」とされる。', 'sori'],
      ['110号住居址では、7点がまとまって出た。', 'sori']],
    clue: [['刃こぼれのあるものが記録されている。', 'karato']],
    guess: '草や穂、つるなどを切ったり摘み取ったりする道具とみて、夏〜秋に置きました。'},
  {id: 'kubomi', name: '凹石・磨り石', alias: 'くぼみ石・すり石・たたき石', works: ['grind'],
    found: [['凹石は多くの遺構から出ていて、四つの面すべてに窪みをつけたものもある（110号住居址）。磨り石・敲石も出ている。', 'sori']],
    clue: [['磨り石を石うすに当てると、磨った方向がよく合うものがある。磨り石の多くには凹穴もついている。', 'karato']],
    guess: '木の実を台にのせて割る、たたく、すりつぶす道具とみて、木の実を拾ったあとの秋〜冬に置きました。'},
  {id: 'usu', name: '磨りうす', alias: '石皿', works: ['grind'],
    found: [['凹面に磨った形跡のあるものが出ている。106号住居址では炉の石に使われ、145号小竪穴（中期初頭の墓とみられる）では逆さに置かれていた。', 'sori']],
    clue: [['磨り石と組にして使ったとみられる。', 'karato']],
    guess: 'クリやトチなどの木の実を粉にする台とみて、秋〜春に置きました。'},
  {id: 'fukabachi', name: '深鉢', alias: '煮炊きの土器', works: ['cook', 'grind'],
    found: [['住居址から出る土器の中心。111号住居址の小さな深鉢（曽利Ⅱ式）は、口の内側に炭化物が厚くこびりついていた。', 'sori'],
      ['103号住居址の深鉢（藤内Ⅱ式）についた炭化物の年代は、紀元前3026〜2910年（確率92.7%の範囲）。', 'sori']],
    clue: [['111号住居址の深鉢の炭化物は、分析で「陸の動物を中心に、植物が混ざったもの」と推定された。', 'sori'],
      ['外側の煤と、内側のお焦げ・煮こぼれの付き方から、煮炊きのしかたが調べられている。', 'karato']],
    guess: '一年中の煮炊きの鍋。木の実のアク抜きや、肉と木の実などを一緒に煮る料理にも使ったと考えられます。'},
  {id: 'yuko', name: '有孔鍔付土器', alias: 'つばと小さな穴のある土器', works: ['berry', 'nuts'],
    found: [['106号住居址（中期中葉・井戸尻Ⅰ期）で、炉の南の床に、割れずに据え置かれていた竹筒形の土器。外側に赤い塗りの痕がある。', 'sori']],
    clue: [['中の土から、炭化したクリ（殻と、食べる部分の子葉）・オニグルミ・トチノキ・キハダ・ニワトコが見つかった。', 'sori'],
      ['報告書は、有孔鍔付土器を酒づくりの道具とみる説にふれ、ニワトコで酒を醸せることから、用途を考える大事な手がかりになるとしている。', 'sori']],
    guess: '酒づくりのほか、木の実をしまう器、太鼓とみる説もあります。中の実のうち、ニワトコは初夏〜夏、ほかは秋に実るので、夏〜秋に置きました。'},
  {id: 'tsurite', name: '釣手土器', alias: '香炉形土器', works: ['light'],
    found: [['111号住居址から、煤や炭化物のついた香炉形土器が出た。1969年の第3次調査でも、29号住居址から2点出ている。', 'sori']],
    clue: [['ついていた炭化物は、分析で「タンパク質の少ない植物（油を含む）が主体で、陸の動物の脂を含む可能性もある」とされた。比較的低い温度で加熱を続けたときにできる物質も見つかった。', 'sori']],
    guess: '植物の油や動物の脂を燃やす「あかり」とみる研究があります（報告書の参考文献「縄文のあかり」）。一年中使えますが、夜の長い冬にとくに役立ったと考えました。'},
  {id: 'zoku', name: '石鏃', alias: '石のやじり', works: ['hunt'],
    found: [['黒曜石やチャートの石鏃が出ている。つくりかけ（未成品）もある。110号住居址では、黒曜石の石鏃5点・錐2点・楔形石器4点がまとまって出た。', 'sori']],
    clue: [],
    guess: '弓矢の矢じり。シカやイノシシなどの狩りに使ったとみて、木の葉が落ちて見通しがよく、動物が脂をたくわえる冬を中心に置きました。'},
  {id: 'sui', name: '有溝石錘', alias: '溝のある石のおもり', works: ['fish'],
    found: [['溝をめぐらせた石のおもりが1点、後期とみられる柱穴状の遺構（45号小竪穴）から出た。', 'sori']],
    clue: [],
    guess: '網や糸のおもり。百々川などで魚をとるのに使ったとみて、夏〜秋に置きました。後期のもので、ほかの道具（おもに中期）より新しい時期です。'},
  {id: 'ono', name: '磨製石斧', alias: 'みがいた石の斧', works: ['wood'],
    found: [['乳棒状磨製石斧（折れたもの、刃先が欠けたもの、別の道具に作り直したもの）や、透閃石岩の定角式磨製石斧が出ている。', 'sori']],
    clue: [],
    guess: '木を切り倒したり、柱や道具をつくったりする斧。草が枯れて森に入りやすい冬〜早春に置きました。'},
];
const T = Object.fromEntries(TOOLS.map(t => [t.id, t]));

// ---- tasks of the year (rings, outer to inner). seg: [from month, to month] inclusive; 'all' = all year ----
const WORKS = [
  {id: 'nuts', name: 'クリ・クルミ・トチの実をひろう', lines: ['クリ・クルミ・トチの', '実をひろう'], seg: [[9, 10]], col: '#b5651d', tools: ['yuko'], badge: ['kuri'],
    fact: [['106号住居址の有孔鍔付土器の中から、炭化したクリ・オニグルミ・トチノキが見つかった。', 'sori']],
    guess: 'どれも秋に実が落ちます。拾い集めて、冬のあいだの食べものにしたと考えられます。'},
  {id: 'berry', name: 'ニワトコ・キハダの実をとる', lines: ['ニワトコ・キハダの', '実をとる'], seg: [[6, 10]], col: '#8d3b6b', tools: ['yuko'], badge: ['yuko'],
    fact: [['同じ土器の中から、炭化したニワトコとキハダも見つかった。報告書は、キハダは食用のほか香辛料や薬にも使われること、ニワトコは煮詰めるなどして使った可能性があることにふれている。', 'sori']],
    guess: 'ニワトコは初夏〜夏、キハダは秋に実が熟します。'},
  {id: 'grind', name: '木の実を割る・粉にする', lines: ['木の実を割る・', '粉にする'], seg: [[10, 3]], col: '#6e5a48', tools: ['kubomi', 'usu', 'fukabachi'], badge: ['kubomi', 'usu'],
    guess: '拾った木の実は、割って中身を取り出し、粉にしたり、トチのようにアクを抜いたりしてから食べます。たくわえた木の実を食べる秋の終わりから春先まで続くしごととみました。'},
  {id: 'cut', name: '草や穂を切る', seg: [[7, 10]], col: '#9a8a2e', tools: ['hocho'], badge: ['hocho'],
    guess: '草や穂、つるなどを切ったり摘み取ったりする季節とみました。'},
  {id: 'dig', name: '土を掘る', seg: [[3, 5], [10, 11]], col: '#7f6440', tools: ['kuwa'], badge: ['kuwa'],
    guess: '根を掘る、竪穴や貯蔵穴を掘る、畑を耕す、など。根なら秋〜春、畑なら春とみました。'},
  {id: 'fish', name: '川で魚をとる', seg: [[6, 9]], col: '#3b7fa3', tools: ['sui'], badge: ['sui'],
    guess: '水がぬるむ夏〜秋に、百々川などで魚をとったとみました（おもりは後期のもの）。'},
  {id: 'hunt', name: '狩りをする', seg: [[11, 2]], col: '#4f5a6b', tools: ['zoku'], badge: ['zoku'],
    guess: '木の葉が落ちて見通しがよく、動物が脂をたくわえる冬に、シカやイノシシなどを狩ったとみました。'},
  {id: 'wood', name: '木を切る', seg: [[12, 3]], col: '#5f7454', tools: ['ono'], badge: ['ono'],
    guess: '家の柱や薪、道具の材料にする木を、草が枯れて森に入りやすい冬〜早春に切ったとみました。'},
  {id: 'cook', name: '煮炊きをする', seg: 'all', col: '#a2532c', tools: ['fukabachi'], badge: ['fukabachi'], at: 205,
    guess: '深鉢での煮炊きは一年中のしごとです。'},
  {id: 'light', name: 'あかりをともす', seg: 'all', col: '#c08a1e', tools: ['tsurite'], badge: ['tsurite'], at: 155,
    guess: '一年中ですが、夜の長い冬にとくに大事だったと考えました。'},
];
const Wk = Object.fromEntries(WORKS.map(w => [w.id, w]));
const PLANTS = [
  ['クリ', '炭化した殻と子葉（食べる部分）', '9〜10月'],
  ['オニグルミ', '炭化した殻', '9〜10月'],
  ['トチノキ', '炭化した種子', '9〜10月'],
  ['キハダ', '炭化した種', '9〜10月'],
  ['ニワトコ', '炭化した種', '6〜8月'],
  ['メヒシバ属・アカザ属・スベリヒユ属', '野生の草の種（何かの拍子に土器に入り込んだとみられる）', ''],
];
const SEASONS = [{name: '春', seg: [3, 5], col: '#cfe3b0'}, {name: '夏', seg: [6, 8], col: '#b9ded8'},
  {name: '秋', seg: [9, 11], col: '#f2cc98'}, {name: '冬', seg: [12, 2], col: '#d3d9e7'}];
const seasonOf = m => SEASONS.find(s => inSeg(m, s.seg)).name;
function inSeg(m, [a, b]) { return a <= b ? m >= a && m <= b : m >= a || m <= b; }
const covers = (w, m) => w.seg === 'all' || w.seg.some(s => inSeg(m, s));
const monthText = w => w.seg === 'all' ? '一年中' : w.seg.map(([a, b]) => `${a}月〜${b}月`).join('、');

// ---- ring geometry (viewBox 600, months clockwise from the top) ----
const C = 300, R_OUT = 296, R_SEAS = 274, R_MON = 259, R0 = 236, STEP = 13.2, BW = 10.5, R_IN = 100;
const rad = a => a * Math.PI / 180;
const pt = (r, a) => [C + r * Math.sin(rad(a)), C - r * Math.cos(rad(a))];
const f1 = v => v.toFixed(1);
function arc(r, a0, a1, rev = false) {
  const [x0, y0] = pt(r, rev ? a1 : a0), [x1, y1] = pt(r, rev ? a0 : a1), large = a1 - a0 > 180 ? 1 : 0;
  return `M${f1(x0)} ${f1(y0)}A${r} ${r} 0 ${large} ${rev ? 0 : 1} ${f1(x1)} ${f1(y1)}`;
}
function sector(r0, r1, a0, a1) {
  const [ax, ay] = pt(r1, a0), [bx, by] = pt(r1, a1), [cx, cy] = pt(r0, a1), [dx, dy] = pt(r0, a0), large = a1 - a0 > 180 ? 1 : 0;
  return `M${f1(ax)} ${f1(ay)}A${r1} ${r1} 0 ${large} 1 ${f1(bx)} ${f1(by)}L${f1(cx)} ${f1(cy)}A${r0} ${r0} 0 ${large} 0 ${f1(dx)} ${f1(dy)}Z`;
}
const span = ([a, b]) => [(a - 1) * 30, b * 30 + (b < a ? 360 : 0)];   // degrees; wraps past December

// ---- state ----
const now = new Date();
let sel = {kind: 'month', id: now.getMonth() + 1};

function draw() {
  const svg = el('ring');
  let s = '<defs></defs>';
  // month hit areas and the selected month
  for (let m = 1; m <= 12; m++) {
    const on = sel.kind === 'month' && sel.id === m;
    s += `<path class="hit" data-month="${m}" d="${sector(R_IN, R_OUT, (m - 1) * 30, m * 30)}" fill="${on ? 'rgba(242,193,78,.28)' : 'rgba(0,0,0,0)'}"/>`;
  }
  // seasons
  for (const se of SEASONS) {
    const [a0, a1] = span(se.seg), mid = (a0 + a1) / 2 % 360, rev = mid > 90 && mid < 270;
    s += `<path class="hit" data-month="${se.seg[0]}" d="${sector(R_SEAS, R_OUT, a0 + .4, a1 - .4)}" fill="${se.col}"/>`;
    s += `<path id="se-${se.name}" d="${arc((R_SEAS + R_OUT) / 2 + (rev ? 4 : -4), a0, a1, rev)}" fill="none"/>`;
    s += `<text font-size="13" font-weight="700" fill="#4b4035" pointer-events="none"><textPath href="#se-${se.name}" startOffset="50%" text-anchor="middle">${se.name}</textPath></text>`;
  }
  // month lines and labels
  for (let m = 1; m <= 12; m++) {
    const [x0, y0] = pt(R_IN, (m - 1) * 30), [x1, y1] = pt(R_SEAS, (m - 1) * 30), [lx, ly] = pt(R_MON, (m - .5) * 30);
    const on = sel.kind === 'month' && sel.id === m;
    s += `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" stroke="#d9cfbf" stroke-width="1" pointer-events="none"/>`;
    s += `<text class="hit" data-month="${m}" x="${f1(lx)}" y="${f1(ly)}" text-anchor="middle" dominant-baseline="central" font-size="${on ? 15 : 13}" font-weight="700" fill="${on ? '#8a4b1c' : '#4b4035'}">${m}月</text>`;
  }
  // what is highlighted
  const activeWork = w => sel.kind === 'month' ? covers(w, sel.id) : sel.kind === 'work' ? w.id === sel.id : w.tools.includes(sel.id);
  const activeTool = id => sel.kind === 'tool' ? id === sel.id : sel.kind === 'work' ? Wk[sel.id].tools.includes(id)
    : WORKS.some(w => covers(w, sel.id) && w.tools.includes(id));
  // task rings
  WORKS.forEach((w, i) => {
    const r = R0 - i * STEP, cls = 'arc' + (activeWork(w) ? '' : ' dim');
    const segs = w.seg === 'all' ? [[0, 360]] : w.seg.map(span);
    segs.forEach(([a0, a1], k) => {
      const full = a1 - a0 >= 360;
      const d = full ? `${arc(r, 0, 180)}${arc(r, 180, 360).replace('M', ' L')}` : arc(r, a0 + 1.2, a1 - 1.2);
      s += `<path class="${cls}" data-work="${w.id}" d="${d}" fill="none" stroke="${w.col}" stroke-width="${BW}" stroke-linecap="round"/>`;
      // label along the ring, where it fits
      const la0 = full ? (w.at || 0) + 16 : a0 + 1.2, la1 = full ? la0 + 120 : a1 - 1.2;
      const mid = (la0 + la1) / 2 % 360, rev = mid > 90 && mid < 270, len = 2 * Math.PI * r * (la1 - la0) / 360;
      if (k === 0 && len > w.name.length * 10.5 + 34) {
        s += `<path id="w-${w.id}" d="${arc(r, la0, la1, rev)}" fill="none"/>`;
        s += `<text class="${cls}" data-work="${w.id}" font-size="10" font-weight="600" fill="#fff" dominant-baseline="central"><textPath href="#w-${w.id}" startOffset="${rev ? 44 : 56}%" text-anchor="middle">${w.name}</textPath></text>`;
      }
    });
    // tool badges near the start of the ring
    const [b0] = w.seg === 'all' ? [w.at || 0] : span(w.seg[0]);
    (w.badge || []).forEach((id, j) => {
      const a = b0 + (w.seg === 'all' ? 0 : 1.2) + (j + .5) * (25 / r) * 180 / Math.PI, [x, y] = pt(r, a);
      const isTool = !!T[id], on = isTool ? activeTool(id) : activeWork(w);
      s += `<g class="tool${on ? '' : ' dim'}${sel.kind === 'tool' && sel.id === id ? ' on' : ''}" ${isTool ? `data-tool="${id}"` : `data-work="${w.id}"`} transform="translate(${f1(x)} ${f1(y)})">
        <circle r="11.5" fill="#fffdf8" stroke="${w.col}" stroke-width="1.6"/><svg x="-9.5" y="-9.5" width="19" height="19" viewBox="0 0 40 40">${ICON[id]}</svg></g>`;
    });
  });
  // today
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), ta = (now.getMonth() + (now.getDate() - 1) / dim) * 30;
  const [tx0, ty0] = pt(R_IN, ta), [tx1, ty1] = pt(R_SEAS, ta), [p1x, p1y] = pt(R_SEAS + 1, ta), [p2x, p2y] = pt(R_OUT - 1, ta - 2.2), [p3x, p3y] = pt(R_OUT - 1, ta + 2.2);
  s += `<line x1="${f1(tx0)}" y1="${f1(ty0)}" x2="${f1(tx1)}" y2="${f1(ty1)}" stroke="#2b241c" stroke-width="1.2" stroke-dasharray="3 3" pointer-events="none"/>`;
  s += `<path d="M${f1(p1x)} ${f1(p1y)}L${f1(p2x)} ${f1(p2y)}L${f1(p3x)} ${f1(p3y)}Z" fill="#2b241c" pointer-events="none"/>`;
  // centre
  s += `<circle cx="${C}" cy="${C}" r="${R_IN - 4}" fill="#fffdf8" stroke="#e3dacb" stroke-width="1.5"/>`;
  s += centre();
  svg.innerHTML = s;
}
function centre() {
  const t = (x, y, size, w, col, txt) => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${size}" font-weight="${w}" fill="${col}" pointer-events="none">${txt}</text>`;
  if (sel.kind === 'month') {
    const n = WORKS.filter(w => covers(w, sel.id)).length;
    const today = sel.id === now.getMonth() + 1 ? '今月' : '';
    return t(C, C - 34, 13, 600, '#8a4b1c', today) + t(C, C - 4, 40, 700, '#2b241c', sel.id + '月') + t(C, C + 32, 14, 600, '#6f6455', `${seasonOf(sel.id)}・しごと${n}つ`);
  }
  if (sel.kind === 'tool') {
    const tl = T[sel.id];
    return `<svg x="${C - 30}" y="${C - 58}" width="60" height="60" viewBox="0 0 40 40">${ICON[tl.id]}</svg>` + t(C, C + 16, tl.name.length > 5 ? 15 : 18, 700, '#2b241c', tl.name) + t(C, C + 40, 11.5, 400, '#6f6455', tl.alias);
  }
  const w = Wk[sel.id], parts = w.lines || [w.name];
  return parts.map((p, i) => t(C, C - 12 * (parts.length - 1) + i * 24 - 6, p.length > 8 ? 14 : 16, 700, w.col, p)).join('') + t(C, C + 34, 12, 400, '#6f6455', monthText(w) + '（推定）');
}

// ---- panel ----
const refTag = r => `<span class="ky-ref">（${REF[r]}）</span>`;
const list = items => '<ul>' + items.map(([txt, r]) => `<li>${txt}${refTag(r)}</li>`).join('') + '</ul>';
const toolChip = id => `<button type="button" data-tool="${id}">${svgIcon(id)}${T[id].name}</button>`;
const workChip = id => `<button type="button" data-work="${id}"><i style="background:${Wk[id].col}"></i>${Wk[id].name}</button>`;
function detail() {
  let h = '';
  if (sel.kind === 'month') {
    const m = sel.id, ws = WORKS.filter(w => covers(w, m)), ripe = PLANTS.filter(p => p[2] && inSeg(m, p[2].match(/\d+/g).map(Number)));
    h += `<h2>${m}月<small>${seasonOf(m)}${m === now.getMonth() + 1 ? '・今月' : ''}</small></h2>
      <p class="when">この月に置いたしごと（推定）。押すと、手がかりになった道具の説明が出ます。</p>
      <ul class="ky-month-works">${ws.map(w => `<li data-work="${w.id}"><i style="background:${w.col}"></i><div>${w.name}<small>${w.tools.map(id => T[id].name).join('・')}</small></div></li>`).join('')}</ul>`;
    if (ripe.length) h += `<p>この月に実る（目安）：${ripe.map(p => p[0]).join('・')}。曽利の土器の中から、炭化した実が見つかっています（曽利 2025）。</p>`;
  } else if (sel.kind === 'work') {
    const w = Wk[sel.id], clues = w.tools.flatMap(id => T[id].clue.map(c => [`<b>${T[id].name}</b>：${c[0]}`, c[1]]));
    h += `<h2><i style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${w.col}"></i>${w.name}</h2>
      <p class="when">季節：${monthText(w)}（推定）</p>`;
    const facts = w.fact || clues;
    if (facts.length) h += `<div class="ky-sec fact"><h4>調査結果</h4>${list(facts)}</div>`;
    h += `<div class="ky-sec guess"><h4>推定</h4><p>${w.guess}</p></div>
      <p class="when">関わる道具</p><div class="ky-chipline">${w.tools.map(toolChip).join('')}</div>`;
  } else {
    const tl = T[sel.id];
    h += `<h2>${svgIcon(tl.id)}${tl.name}<small>${tl.alias}</small></h2>
      <div class="ky-sec fact"><h4>調査結果・出土</h4>${list(tl.found)}</div>`;
    if (tl.clue.length) h += `<div class="ky-sec fact"><h4>調査結果・使い方の手がかり</h4>${list(tl.clue)}</div>`;
    h += `<div class="ky-sec guess"><h4>推定</h4><p>${tl.guess}</p></div>
      <p class="when">円の上のしごと</p><div class="ky-chipline">${tl.works.map(workChip).join('')}</div>`;
  }
  el('detail').innerHTML = h;
  document.querySelectorAll('#tools button').forEach(b => b.setAttribute('aria-pressed', String(sel.kind === 'tool' && sel.id === b.dataset.tool)));
  document.querySelectorAll('#works button').forEach(b => b.setAttribute('aria-pressed', String(sel.kind === 'work' && sel.id === b.dataset.work)));
}
function select(kind, id) {
  sel = {kind, id: kind === 'month' ? Number(id) : id};
  draw(); detail();
  el('panel').scrollTop = 0;   // the explanation is at the top of the panel
}
function onPick(e) {
  const t = e.target.closest('[data-tool],[data-work],[data-month]');
  if (!t) return;
  if (t.dataset.tool) select('tool', t.dataset.tool);
  else if (t.dataset.work) select('work', t.dataset.work);
  else select('month', t.dataset.month);
}

el('tools').innerHTML = TOOLS.map(t => `<button type="button" data-tool="${t.id}">${svgIcon(t.id)}${t.name}</button>`).join('');
el('works').innerHTML = WORKS.map(w => workChip(w.id)).join('');
el('plants').innerHTML = '<tr><th>植物</th><th>見つかったもの</th><th>実る時期</th></tr>' + PLANTS.map(p => `<tr><th>${p[0]}</th><td>${p[1]}</td><td class="m">${p[2] || '—'}</td></tr>`).join('');
for (const id of ['ring', 'panel']) el(id).addEventListener('click', onPick);
document.querySelector('.s3-grip').addEventListener('click', e => { e.stopPropagation(); el('panel').classList.toggle('open'); fit(); });

// Keep the ring inside the part of the stage the sheet does not cover (phones).
function fit() {
  const st = el('stage').getBoundingClientRect(), ring = el('ring');
  let h = st.height;
  if (narrow.matches) h = Math.max(200, el('panel').getBoundingClientRect().top - st.top - 10);
  const size = Math.max(200, Math.min(st.width - 12, h - 12));
  ring.style.width = ring.style.height = size + 'px';
}
addEventListener('resize', fit);
el('panel').addEventListener('transitionend', fit);
narrow.addEventListener('change', fit);
fit(); select('month', sel.id);
})();

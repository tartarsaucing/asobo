(() => {
const credit = `<p class="credit">書き順データ：<a href="https://kanjivg.tagaini.net">KanjiVG</a> © Ulrich Apel（<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>）</p>`;
addGame({
  icon: 'あ', label: 'ひらがな',
  css: `
  #kana.on { justify-content: flex-start; }
  #num.on { justify-content: flex-start; }
  #grid, #numgrid { display: grid; grid-template-columns: repeat(5, 1fr); align-content: start; gap: 2.5vmin; width: min(94vw, 640px); flex: 1; min-height: 0; margin-top: 15vmin; padding: 4px 4px 24px; overflow-y: auto; touch-action: pan-y; }
  #grid button, #numgrid button { aspect-ratio: 1; font-size: 9vmin; border-radius: 3vmin; }
  #grid button.done, #numgrid button.done { background: #d9f5c8; }
  #pad { position: relative; width: min(92vw, 68vh); aspect-ratio: 1; background: #fff; border-radius: 6vmin; touch-action: none; }
  #pad canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .tools { display: flex; gap: 5vmin; }
  .tools button { padding: 2.5vmin 6vmin; font-size: 6vmin; }
  .credit { font-size: 11px; color: #9b8b70; text-align: center; }
  .credit a { color: inherit; }
  `,
  screens: `
<div class="screen" id="kana">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <div id="grid"></div>
  ${credit}
</div>

<div class="screen" id="write">
  <button class="back" id="w-back" data-go="kana" aria-label="もどる">↩️</button>
  <div id="pad"><canvas id="guide"></canvas><canvas id="ink"></canvas></div>
  <div class="tools"><button id="erase">けす</button><button id="next">つぎ ▶</button></div>
</div>
  `,
  onEnter: { kana: () => say('どれを かく？'), write: () => say(kana) },
});
// すうじ。書く画面は、ひらがなと同じものを使う
addGame({
  icon: '123', label: 'すうじ', css: '',
  screens: `
<div class="screen" id="num">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <div id="numgrid"></div>
  ${credit}
</div>
  `,
  onEnter: { num: () => say('どれを かく？') },
});

// ひらがなと数字（書き順どおりに1画ずつなぞる）
// 書き順データ: KanjiVG (http://kanjivg.tagaini.net) © Ulrich Apel, CC BY-SA 3.0
const KANA = [...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや ゆ よらりるれろわ を ん'];
const SIZE = 600, SCALE = SIZE / 109;
const NEAR = 70;   // 次の場所に進めるきょり
const START = 90;  // 書き始めの丸から、これ以内で始める
const OFF = 110;   // 線からこれ以上はなれたら、その画をやり直し
const guide = $('guide'), ink = $('ink');
guide.width = guide.height = ink.width = ink.height = SIZE;
let kana = 'あ', strokes = [], cur = 0, at = 0, pen = null, demo = 0;
const DIGITS = [...'1234567890'];
[[$('grid'), KANA], [$('numgrid'), DIGITS]].forEach(([grid, list]) => list.forEach(ch => {
  if (ch === ' ') { grid.appendChild(document.createElement('div')); return; }
  const btn = document.createElement('button');
  btn.textContent = ch; btn.id = 'k' + ch;
  btn.onclick = () => { openKana(ch); go('write'); };
  grid.appendChild(btn);
}));
// 1画を、ほぼ等間隔の点の並びにする
function sample(d) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const len = path.getTotalLength(), n = Math.max(2, Math.ceil(len * SCALE / 15));
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = path.getPointAtLength(len * i / n);
    return [p.x * SCALE, p.y * SCALE];
  });
}
function openKana(ch) {
  kana = ch;
  $('w-back').dataset.go = DIGITS.includes(ch) ? 'num' : 'kana';
  const { d, n } = STROKES[ch];
  strokes = d.map((s, i) => ({ path: new Path2D(s), pts: sample(s), num: n[i] }));
  erase();
}
function drawPath(c, path, color, width) {
  c.save(); c.scale(SCALE, SCALE);
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.stroke(path); c.restore();
}
function dot(c, [x, y], r, color) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}
function drawGuide() {
  const g = guide.getContext('2d');
  g.clearRect(0, 0, SIZE, SIZE);
  strokes.forEach((s, i) => drawPath(g, s.path, i === cur ? '#cbb98f' : '#eee6d4', 9));
  g.font = 'bold 40px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  strokes.forEach((s, i) => {
    if (i < cur) return;
    g.fillStyle = i === cur ? '#2e9e44' : '#b9ad92';
    g.fillText(i + 1, s.num[0] * SCALE, s.num[1] * SCALE);
  });
  if (cur < strokes.length) dot(g, strokes[cur].pts[0], 24, '#4cc763');
}
// 書き終わった画はきれいな線にする
function drawInk() {
  const c = ink.getContext('2d');
  c.clearRect(0, 0, SIZE, SIZE);
  strokes.slice(0, cur).forEach(s => drawPath(c, s.path, '#ff7f50', 9));
}
// これから書く画を、丸が動いて見せる
function showOrder() {
  cancelAnimationFrame(demo);
  const pts = strokes[cur]?.pts;
  if (!pts) return;
  const begin = performance.now(), time = Math.max(700, pts.length * 35);
  const frame = now => {
    const i = Math.min(pts.length - 1, Math.floor(Math.max(0, now - begin) / time * pts.length));
    drawGuide();
    dot(guide.getContext('2d'), pts[i], 30, '#3b9cff');
    if (i < pts.length - 1) demo = requestAnimationFrame(frame);
    else drawGuide();
  };
  demo = requestAnimationFrame(frame);
}
function erase() {
  cur = 0; at = 0; pen = null;
  drawInk(); drawGuide(); showOrder();
}
function point(e) {
  const r = ink.getBoundingClientRect();
  return [(e.clientX - r.left) * SIZE / r.width, (e.clientY - r.top) * SIZE / r.height];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function line(from, to) {
  const c = ink.getContext('2d');
  c.strokeStyle = '#ff7f50'; c.lineWidth = 40; c.lineCap = 'round';
  c.beginPath(); c.moveTo(...from); c.lineTo(...to); c.stroke();
}
function retry() {
  pen = null; at = 0;
  drawInk(); showStart();
}
// 緑の丸をピカピカさせてから、書き方をもう一度見せる
function showStart() {
  cancelAnimationFrame(demo);
  beep([260]); say('ここから書いてね');
  const begin = performance.now();
  const frame = now => {
    const t = now - begin;
    if (t > 1600) return showOrder();
    drawGuide();
    const g = guide.getContext('2d'), start = strokes[cur].pts[0];
    const wave = Math.abs(Math.sin(t / 400 * Math.PI));
    dot(g, start, 24 + 30 * wave, 'rgba(76, 199, 99, .35)');
    dot(g, start, 24 + 8 * wave, '#4cc763');
    demo = requestAnimationFrame(frame);
  };
  demo = requestAnimationFrame(frame);
}
// 指の場所が、線の先の点に近ければ順番に進む
function follow(p) {
  const pts = strokes[cur].pts;
  if (Math.min(...pts.map(q => dist(p, q))) > OFF) return retry();
  // 先の4点まで見る（交差するところで飛びこえないように）
  for (let i = Math.min(at + 4, pts.length - 1); i > at; i--)
    if (dist(p, pts[i]) < NEAR) { at = i; break; }
  if (at >= pts.length - 2) finishStroke();
}
function finishStroke() {
  cur++; at = 0; pen = null;
  drawInk();
  pinpon();
  if (cur === strokes.length) {
    cancelAnimationFrame(demo); drawGuide();
    $('k' + kana).classList.add('done');
    // ほめてから、次の文字へ自動で進む（戻る・けす・つぎを押したら取り消し）
    later(() => { celebrate('じょうず！'); later(openNext, 2200); }, 500);
  } else {
    showOrder();
  }
}
ink.addEventListener('pointerdown', e => {
  if (pen || cur >= strokes.length) return;
  const p = point(e), pts = strokes[cur].pts;
  // とちゅうで指をはなしたら、そのつづきからでもOK
  // 短い画を反対から書けないように、書き始めは終わりより丸の近く
  // （0や8のように始めと終わりがくっついている画は、この確認をしない）
  const end = pts[pts.length - 1];
  const backward = at === 0 && dist(pts[0], end) > 25 && dist(p, pts[0]) > dist(p, end);
  if (dist(p, pts[at]) > START || backward) { showStart(); return; }
  cancelAnimationFrame(demo); drawGuide();
  pen = { id: e.pointerId, last: p };
  line(p, p);
});
window.addEventListener('pointermove', e => {
  if (!pen || e.pointerId !== pen.id) return;
  const to = point(e), from = pen.last;
  const steps = Math.max(1, Math.ceil(dist(from, to) / 15));
  for (let i = 1; i <= steps && pen; i++) {
    const p = [from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps];
    line(pen.last, p);
    follow(p);
    if (pen) pen.last = p;
  }
});
function penUp(e) { if (pen && e.pointerId === pen.id) pen = null; }
window.addEventListener('pointerup', penUp);
window.addEventListener('pointercancel', penUp);
$('erase').onclick = () => { clearTimers(); $('msg').textContent = ''; beep([440]); erase(); };
function openNext() {
  const list = DIGITS.includes(kana) ? DIGITS : KANA.filter(c => c !== ' ');
  clearTimers(); $('msg').textContent = '';
  openKana(list[(list.indexOf(kana) + 1) % list.length]);
  beep([660]); say(kana);
}
$('next').onclick = openNext;
})();

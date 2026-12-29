(() => {
addGame({
  icon: '🕒', label: 'とけい',
  css: `
  .modes { display: flex; flex-wrap: wrap; justify-content: center; gap: 5vmin; }
  .modes button { width: 40vmin; height: 40vmin; font-size: 13vmin; }
  .modes span { display: block; font-size: 6vmin; }
  .clock { width: min(88vw, 56vh); aspect-ratio: 1; touch-action: none; }
  .clock text { font-size: 11px; font-weight: bold; text-anchor: middle; dominant-baseline: central; fill: #4a3b2a; }
  #t-time { font-size: 9vmin; font-weight: bold; min-height: 1.4em; }
  #t-choices { display: flex; gap: 4vmin; }
  #t-choices button { width: 28vmin; height: 20vmin; font-size: 7vmin; font-weight: bold; }
  `,
  screens: `
<div class="screen" id="tokei">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <div class="modes">
    <button data-go="t-play">👆<span>さわる</span></button>
    <button data-go="t-quiz">❓<span>クイズ</span></button>
  </div>
</div>
<div class="screen" id="t-play">
  <button class="back" data-go="tokei" aria-label="もどる">↩️</button>
  <svg class="clock" id="t-clock1" viewBox="0 0 120 120"></svg>
  <div id="t-time"></div>
</div>
<div class="screen" id="t-quiz">
  <button class="back" data-go="tokei" aria-label="もどる">↩️</button>
  <h1>これは なんじ？</h1>
  <svg class="clock" id="t-clock2" viewBox="0 0 120 120"></svg>
  <div id="t-choices"></div>
</div>
  `,
  onEnter: { tokei: () => say('とけい'), 't-play': () => play(), 't-quiz': () => question() },
});

const HOURS = ['じゅうにじ', 'いちじ', 'にじ', 'さんじ', 'よじ', 'ごじ', 'ろくじ', 'しちじ', 'はちじ', 'くじ', 'じゅうじ', 'じゅういちじ'];
const MINUTES = ['', 'ごふん', 'じゅっぷん', 'じゅうごふん', 'にじゅっぷん', 'にじゅうごふん', 'はん', 'さんじゅうごふん', 'よんじゅっぷん', 'よんじゅうごふん', 'ごじゅっぷん', 'ごじゅうごふん'];
// 時刻は「0時からの分」(0〜719)で持つ
const read = t => HOURS[Math.floor(t / 60)] + MINUTES[(t % 60) / 5];
const written = t => `${Math.floor(t / 60) || 12}じ${t % 60 === 0 ? '' : t % 60 === 30 ? 'はん' : (t % 60) + 'ふん'}`;

const at = (deg, r) => [60 + r * Math.sin(deg * Math.PI / 180), 60 - r * Math.cos(deg * Math.PI / 180)];
function draw(svg, t) {
  let h = '<circle cx="60" cy="60" r="57" fill="#fff" stroke="#e3c99a" stroke-width="4"/>';
  for (let i = 1; i <= 12; i++) {
    const [x, y] = at(i * 30, 44);
    h += `<text x="${x}" y="${y}">${i}</text>`;
  }
  const [hx, hy] = at(t * 0.5, 28), [mx, my] = at((t % 60) * 6, 50);
  h += `<line x1="60" y1="60" x2="${hx}" y2="${hy}" stroke="#ff7f50" stroke-width="6" stroke-linecap="round"/>`;
  h += `<line x1="60" y1="60" x2="${mx}" y2="${my}" stroke="#3b9cff" stroke-width="3.5" stroke-linecap="round"/>`;
  h += `<circle cx="${mx}" cy="${my}" r="4" fill="#3b9cff"/><circle cx="60" cy="60" r="3.5" fill="#4a3b2a"/>`;
  svg.innerHTML = h;
}

// さわって遊ぶ
const face = $('t-clock1');
let time = 180, drag = null;
function show() { draw(face, time); $('t-time').textContent = written(time); }
function play() { drag = null; show(); say('はりを ぐるぐる まわしてね'); }
function pointerAngle(e) {
  const r = face.getBoundingClientRect();
  const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
  return { deg: (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360, dist: Math.hypot(x, y) / (r.width / 2) };
}
const diff = (a, b) => ((a - b + 540) % 360) - 180;
function move(deg) {
  if (drag.hour) {
    // 短い針をつかんだら、時間だけ変える
    time = (Math.round((deg - (time % 60) * 0.5) / 30) * 60 + time % 60 + 720) % 720;
  } else {
    // 長い針は回した分だけ進む。12をこえると短い針も進む
    drag.total += diff(deg, drag.last) / 6;
    const next = (Math.round(drag.total / 5) * 5 % 720 + 720) % 720;
    if (next !== time && next % 60 === 0) beep([880]);
    time = next;
  }
  drag.last = deg;
  show();
}
face.addEventListener('pointerdown', e => {
  if (drag) return;
  window.speechSynthesis?.cancel();
  const { deg, dist } = pointerAngle(e);
  const hour = dist < 0.55 && Math.abs(diff(deg, time * 0.5)) < 25;
  const total = time + diff(deg, (time % 60) * 6) / 6;
  drag = { id: e.pointerId, hour, total, last: deg };
  move(deg);
});
window.addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) move(pointerAngle(e).deg);
});
function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  drag = null;
  say(read(time));
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

// クイズは「ちょうど」と「はん」だけ
let last = -1;
function question() {
  let answer;
  do { answer = rand(24) * 30; } while (answer === last);
  last = answer;
  // まちがいの候補は、となりの「ちょうど・はん」にならないように時間をずらす
  const others = shuffle([60, 120, 180, 240, 300, 360, 420]).slice(0, 2).map(d => (answer + d) % 720);
  draw($('t-clock2'), answer);
  quiz({ box: $('t-choices'), question: ['これは何時？'], answer, options: shuffle([answer, ...others]),
    label: written, read, next: question });
}
})();

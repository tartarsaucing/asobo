(() => {
addGame({
  icon: '📅', label: 'カレンダー',
  css: `
  .cal { width: min(94vw, 64vh); }
  .cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 2vmin; }
  .cal-head button { font-size: 6vmin; font-weight: bold; padding: 1.5vmin 4vmin; }
  .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1vmin; }
  .cal-grid button { aspect-ratio: 1; font-size: 4.5vmin; font-weight: bold; border-radius: 2vmin; box-shadow: 0 .5vmin 0 #e3c99a; padding: 0; }
  .cal-grid .sun { color: #e5533c; } .cal-grid .sat { color: #2f7fd6; }
  .cal-grid .today { background: #d9f5c8; }
  .cal-grid .mark { background: #ffd54a; outline: 1vmin solid #ff7f50; }
  #c-choices { display: flex; gap: 4vmin; }
  #c-choices button { width: 24vmin; height: 16vmin; font-size: 7vmin; font-weight: bold; }
  `,
  screens: `
<div class="screen" id="calendar">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <div class="modes">
    <button data-go="c-play">👆<span>さわる</span></button>
    <button data-go="c-quiz">❓<span>クイズ</span></button>
  </div>
</div>
<div class="screen" id="c-play">
  <button class="back" data-go="calendar" aria-label="もどる">↩️</button>
  <div class="cal">
    <div class="cal-head"><button id="c-prev" aria-label="まえのつき">◀</button><button id="c-month"></button><button id="c-next" aria-label="つぎのつき">▶</button></div>
    <div class="cal-grid" id="c-grid1"></div>
  </div>
</div>
<div class="screen" id="c-quiz">
  <button class="back" data-go="calendar" aria-label="もどる">↩️</button>
  <h1>これは なんにち？</h1>
  <div class="cal"><div class="cal-grid" id="c-grid2"></div></div>
  <div id="c-choices"></div>
</div>
  `,
  onEnter: { calendar: () => say('カレンダー'), 'c-play': () => play(), 'c-quiz': () => question() },
});

const MONTHS = ['いちがつ', 'にがつ', 'さんがつ', 'しがつ', 'ごがつ', 'ろくがつ', 'しちがつ', 'はちがつ', 'くがつ', 'じゅうがつ', 'じゅういちがつ', 'じゅうにがつ'];
const DAYS = ['ついたち', 'ふつか', 'みっか', 'よっか', 'いつか', 'むいか', 'なのか', 'ようか', 'ここのか', 'とおか',
  'じゅういちにち', 'じゅうににち', 'じゅうさんにち', 'じゅうよっか', 'じゅうごにち', 'じゅうろくにち', 'じゅうしちにち', 'じゅうはちにち', 'じゅうくにち', 'はつか',
  'にじゅういちにち', 'にじゅうににち', 'にじゅうさんにち', 'にじゅうよっか', 'にじゅうごにち', 'にじゅうろくにち', 'にじゅうしちにち', 'にじゅうはちにち', 'にじゅうくにち', 'さんじゅうにち', 'さんじゅういちにち'];
const WEEK = ['にち', 'げつ', 'か', 'すい', 'もく', 'きん', 'ど'];
let year, month;

function draw(grid, onDay, mark) {
  grid.innerHTML = '';
  const add = (text, cls, onclick) => {
    const b = document.createElement('button');
    b.textContent = text; b.className = cls; b.onclick = onclick;
    grid.appendChild(b);
    return b;
  };
  const color = i => i === 0 ? 'sun' : i === 6 ? 'sat' : '';
  WEEK.forEach((w, i) => add('日月火水木金土'[i], color(i), () => onDay && say(w + 'ようび')));
  const first = new Date(year, month, 1).getDay(), length = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < first; i++) grid.appendChild(document.createElement('div'));
  const now = new Date();
  for (let d = 1; d <= length; d++) {
    const week = (first + d - 1) % 7;
    const today = onDay && d === now.getDate() && month === now.getMonth() && year === now.getFullYear();
    add(d === mark ? '？' : d, `${color(week)} ${today ? 'today' : ''} ${d === mark ? 'mark' : ''}`, () => onDay?.(d, week));
  }
}

function showMonth() {
  $('c-month').textContent = `${month + 1}がつ`;
  draw($('c-grid1'), (d, week) => say(MONTHS[month], DAYS[d - 1], WEEK[week] + 'ようび'));
}
function play() {
  const now = new Date();
  year = now.getFullYear(); month = now.getMonth();
  showMonth();
  say('すきな ところを さわってね');
}
function turn(step) {
  const d = new Date(year, month + step, 1);
  year = d.getFullYear(); month = d.getMonth();
  showMonth(); beep([660]); say(MONTHS[month]);
}
$('c-prev').onclick = () => turn(-1);
$('c-next').onclick = () => turn(1);
$('c-month').onclick = () => say(MONTHS[month]);

// クイズは、読み方が特別な1日〜10日
let last = 0;
function question() {
  const now = new Date();
  year = now.getFullYear(); month = now.getMonth();
  let answer;
  do { answer = 1 + rand(10); } while (answer === last);
  last = answer;
  const others = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(n => n !== answer)).slice(0, 2);
  draw($('c-grid2'), null, answer);
  quiz({ box: $('c-choices'), question: ['これは何日？'], answer, options: [answer, ...others].sort((a, b) => a - b),
    label: d => `${d}日`, read: d => DAYS[d - 1], next: question });
}
})();

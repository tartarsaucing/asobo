(() => {
addGame({
  icon: '🍎', label: 'かぞえる',
  css: `
  .apples { display: flex; align-items: center; justify-content: center; gap: 3vmin; font-size: 11vmin; width: 100%; }
  .group { display: flex; flex-wrap: wrap; justify-content: center; align-content: center; width: 38vw; min-height: 30vmin; background: #fff; border-radius: 6vmin; padding: 2vmin; }
  .apple { padding: 0 0.5vmin; cursor: pointer; transition: transform .15s; }
  .apple.pop { transform: scale(1.4); }
  .plus { font-size: 12vmin; }
  .choices { display: flex; gap: 5vmin; }
  .choices button { width: 24vmin; height: 24vmin; font-size: 13vmin; line-height: 1; font-weight: bold; }
  .choices small { display: block; font-size: 5vmin; }
  .shake { animation: shake .4s; }
  @keyframes shake { 25% { transform: translateX(-3vmin); } 75% { transform: translateX(3vmin); } }
  `,
  screens: `
<div class="screen" id="add">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <h1>ぜんぶで いくつ？</h1>
  <div class="apples"><div class="group" id="g1"></div><div class="plus">＋</div><div class="group" id="g2"></div></div>
  <div class="choices" id="choices"></div>
</div>
  `,
  onEnter: { add: () => newSum() },
});

// かぞえる（合計は5まで）
// 数え方（単位）。読み方は数で変わるので、1〜5を全部書く
const UNITS = {
  ko: ['いっこ', 'にこ', 'さんこ', 'よんこ', 'ごこ'],
  hon: ['いっぽん', 'にほん', 'さんぼん', 'よんほん', 'ごほん'],
  hiki: ['いっぴき', 'にひき', 'さんびき', 'よんひき', 'ごひき'],
  dai: ['いちだい', 'にだい', 'さんだい', 'よんだい', 'ごだい'],
};
const ITEMS = [
  ['🍊', 'みかん', 'ko'], ['🍎', 'りんご', 'ko'],
  ['✏️', 'えんぴつ', 'hon'], ['🥕', 'にんじん', 'hon'],
  ['🐶', 'いぬ', 'hiki'], ['🐱', 'ねこ', 'hiki'],
  ['🚗', 'くるま', 'dai'], ['🚌', 'バス', 'dai'],
];
let counted = 0, locked = false, lastQ = '';
function newSum() {
  let a, b;
  do { a = 1 + rand(3); b = 1 + rand(Math.min(3, 5 - a)); } while (`${a}+${b}` === lastQ);
  lastQ = `${a}+${b}`;
  const sum = a + b, [icon, name, unit] = ITEMS[rand(ITEMS.length)];
  const read = n => UNITS[unit][n - 1];
  counted = 0; locked = false;
  [[$('g1'), a], [$('g2'), b]].forEach(([g, n]) => {
    g.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'apple'; s.textContent = icon;
      s.onpointerdown = () => {
        if (s.dataset.done) return;
        s.dataset.done = 1; s.classList.add('pop');
        say(read(++counted)); beep([440 + counted * 80]);
      };
      g.appendChild(s);
    }
  });
  const others = shuffle([1, 2, 3, 4, 5].filter(n => n !== sum)).slice(0, 2);
  $('choices').innerHTML = '';
  [sum, ...others].sort((x, y) => x - y).forEach(n => {
    const btn = document.createElement('button');
    // 数字の下に「ほん」「びき」などを小さく出す
    btn.innerHTML = `${n}<small>${read(n).replace(/^(いっ|いち|に|さん|よん|ご)/, '')}</small>`;
    btn.dataset.n = n;
    btn.onclick = () => {
      if (locked) return;
      if (n === sum) {
        locked = true;
        celebrate('せいかい！', read(n));
        later(newSum, 2600); // 読み終わるまで待つ
      } else {
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        beep([260]); say(read(n), 'もういっかい');
      }
    };
    $('choices').appendChild(btn);
  });
  say(name, `${a}たす${read(b)}`, '全部でいくつ？',
    ...[...$('choices').children].map(el => ({ text: read(+el.dataset.n), el })));
}
})();

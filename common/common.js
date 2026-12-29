// どのゲームでも使う部品。ここを直すと全部のゲームに影響する
const $ = id => document.getElementById(id);
const rand = n => Math.floor(Math.random() * n);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

// 画面を切り替えたら、前の画面の予約は捨てる
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

let actx;
function beep(freqs) {
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  actx.resume();
  freqs.forEach((f, i) => {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + i * 0.12;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(actx.destination);
    o.start(t); o.stop(t + 0.25);
  });
}
let queue = []; // 読み上げ中に消えないように持っておく
function say(...items) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  queue = items.map(item => {
    const { text, el } = typeof item === 'string' ? { text: item } : item;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP'; u.rate = 0.9; u.pitch = 1.3;
    // 読んでいるボタンを少し大きくする
    if (el) u.onstart = () => el.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], 600);
    speechSynthesis.speak(u);
    return u;
  });
}
function pinpon() {
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  actx.resume();
  [[1319, 0], [1047, 0.18]].forEach(([f, d]) => {
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + d;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(actx.destination);
    o.start(t); o.stop(t + 0.45);
  });
}

function celebrate(text, ...before) { // before: ほめる前に読むことば
  $('msg').textContent = text;
  beep([523, 659, 784, 1047]);
  say(...before, text);
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('div');
    s.className = 'star'; s.textContent = '⭐';
    s.style.left = '50%'; s.style.top = '45%';
    s.style.setProperty('--x', Math.cos(i / 14 * 6.283) * 40 + 'vmin');
    s.style.setProperty('--y', Math.sin(i / 14 * 6.283) * 40 + 'vmin');
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1300);
  }
  later(() => $('msg').textContent = '', 1600);
}

// ゲームの登録。games/ の各ファイルがこれを1回呼ぶ
const enter = {};
function addGame({ icon, label, css, screens, onEnter }) {
  document.head.insertAdjacentHTML('beforeend', `<style>\n${css}\n</style>`);
  $('msg').insertAdjacentHTML('beforebegin', screens);
  const id = Object.keys(onEnter)[0]; // 最初の画面
  $('menu').insertAdjacentHTML('beforeend', `<button data-go="${id}">${icon}<span>${label}</span></button>`);
  Object.assign(enter, onEnter);
}

function go(name) {
  clearTimers();
  $('msg').textContent = '';
  window.speechSynthesis?.cancel();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === name));
  beep([660]);
  enter[name]?.();
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-go]');
  if (btn) go(btn.dataset.go);
});
document.addEventListener('contextmenu', e => e.preventDefault());

// 3択クイズ。問題を読み、選択肢を順に読みながら少し大きくする
function quiz({ box, question, answer, options, label, read, next }) {
  let locked = false;
  box.innerHTML = '';
  const buttons = options.map(value => {
    const btn = document.createElement('button');
    btn.innerHTML = label(value);
    btn.dataset.v = value;
    btn.onclick = () => {
      if (locked) return;
      if (value === answer) {
        locked = true;
        celebrate('せいかい！', read(value));
        later(next, 2800);
      } else {
        btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
        beep([260]); say(read(value), 'もういっかい');
      }
    };
    box.appendChild(btn);
    return btn;
  });
  say(...question, ...buttons.map((el, i) => ({ text: read(options[i]), el })));
}

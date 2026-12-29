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
// 読み上げ。音声ファイル（ずんだもん）があればそれを鳴らし、無いセリフは端末の声で読む
let voiceRun = 0, sources = [], queue = []; // queue は読み上げ中に消えないように持っておく
const buffers = {};
const pulse = el => el?.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], 600);
function hush() { // 読み上げを止める
  voiceRun++;
  sources.forEach(s => s.stop());
  sources = [];
  window.speechSynthesis?.cancel();
}
function load(file) {
  return buffers[file] ||= fetch(window.VOICE_DATA?.[file] || 'voice/' + file)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(data => new Promise((ok, ng) => actx.decodeAudioData(data, ok, ng)))
    .catch(e => { delete buffers[file]; throw e; });
}
function robot(list) {
  if (!('speechSynthesis' in window)) return;
  queue = list.map(({ text, el }) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP'; u.rate = 0.9; u.pitch = 1.3;
    if (el) u.onstart = () => pulse(el); // 読んでいるボタンを少し大きくする
    speechSynthesis.speak(u);
    return u;
  });
}
function say(...items) {
  hush();
  const run = voiceRun;
  const list = items.map(item => typeof item === 'string' ? { text: item } : item);
  if (!list.every(i => window.VOICE?.[i.text])) return robot(list);
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  actx.resume();
  Promise.all(list.map(i => load(VOICE[i.text]))).then(all => {
    if (run !== voiceRun) return;
    let t = actx.currentTime + 0.02;
    all.forEach((buffer, i) => {
      const s = actx.createBufferSource();
      s.buffer = buffer; s.connect(actx.destination); s.start(t);
      sources.push(s);
      if (list[i].el) setTimeout(() => run === voiceRun && pulse(list[i].el), (t - actx.currentTime) * 1000);
      t += buffer.duration + 0.1;
    });
  }).catch(() => { if (run === voiceRun) robot(list); });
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
  hush();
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

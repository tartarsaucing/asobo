(() => {
addGame({
  icon: '✏️', label: 'せんつなぎ',
  css: `
  #board { position: relative; width: min(96vw, 900px); height: 82vh; display: flex; justify-content: space-between; margin-top: 8vmin; touch-action: none; }
  #lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .col { display: flex; flex-direction: column; justify-content: space-around; }
  .card { width: 24vmin; height: 24vmin; max-height: 24vh; display: flex; align-items: center; justify-content: center; font-size: 15vmin; background: #fff; border-radius: 6vmin; box-shadow: 0 1.2vmin 0 #e3c99a; }
  .card.done { background: #d9f5c8; }
  `,
  screens: `
<div class="screen" id="match">
  <button class="back" data-go="home" aria-label="もどる">🏠</button>
  <div id="board">
    <svg id="lines"></svg>
    <div class="col" id="left"></div>
    <div class="col" id="right"></div>
  </div>
</div>
  `,
  onEnter: { match: () => { newMatch(); say('おなじ どうぶつを つなごう'); } },
});

// せんつなぎ
const ANIMALS = [['🐶', 'いぬ'], ['🐱', 'ねこ'], ['🐰', 'うさぎ'], ['🐘', 'ぞう'], ['🦁', 'らいおん'], ['🐼', 'ぱんだ'], ['🐸', 'かえる'], ['🐧', 'ぺんぎん']];
let drag = null, matched = 0;
function newMatch() {
  drag = null; matched = 0;
  $('lines').innerHTML = '';
  const picks = shuffle(ANIMALS).slice(0, 3);
  let order = shuffle(picks);
  while (order.every((p, i) => p === picks[i])) order = shuffle(picks);
  [['left', picks], ['right', order]].forEach(([side, list]) => {
    $(side).innerHTML = '';
    list.forEach(([icon, name]) => {
      const c = document.createElement('div');
      c.className = 'card'; c.textContent = icon;
      c.dataset.name = name; c.dataset.side = side;
      $(side).appendChild(c);
    });
  });
}
function center(el) {
  const r = el.getBoundingClientRect(), b = $('board').getBoundingClientRect();
  return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top];
}
function makeLine(x, y) {
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  Object.entries({ x1: x, y1: y, x2: x, y2: y, stroke: '#ff9f43', 'stroke-width': 14, 'stroke-linecap': 'round' })
    .forEach(([k, v]) => l.setAttribute(k, v));
  $('lines').appendChild(l);
  return l;
}
const cardAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.card');
$('board').addEventListener('pointerdown', e => {
  const c = e.target.closest('.card');
  if (!c || c.classList.contains('done') || drag) return;
  drag = { id: e.pointerId, from: c, line: makeLine(...center(c)) };
  say(c.dataset.name);
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const b = $('board').getBoundingClientRect();
  drag.line.setAttribute('x2', e.clientX - b.left);
  drag.line.setAttribute('y2', e.clientY - b.top);
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { from, line } = drag, to = e.type === 'pointerup' ? cardAt(e) : null;
  drag = null;
  if (to && to.dataset.side !== from.dataset.side && to.dataset.name === from.dataset.name && !to.classList.contains('done')) {
    const [x, y] = center(to);
    line.setAttribute('x2', x); line.setAttribute('y2', y);
    from.classList.add('done'); to.classList.add('done');
    if (++matched === 3) { celebrate('やったね！'); later(newMatch, 2000); }
    else { beep([659, 880]); say(from.dataset.name); }
  } else {
    line.remove();
    if (to && to !== from) { beep([260]); say('もういっかい'); }
  }
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', () => { if ($('match').classList.contains('on')) newMatch(); });
})();

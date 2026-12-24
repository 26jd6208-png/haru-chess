// chessground 판 + chess.js 규칙. 수를 두면 onMove(수)를 부르고, false 를 돌려주면 되돌린다.
import { Chessground } from '../vendor/chessground/chessground.js';
import { Chess, SQUARES } from '../vendor/chess.js';
import { h, fill, sound } from './ui.js';

const ROLE = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const colorOf = (t) => (t === 'w' ? 'white' : 'black');
export const uciOf = (m) => m.from + m.to + (m.promotion ?? '');
export const moveUci = (c, uci) => c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
export const parseArrows = (text = '', brush = 'green') => text.split(' ').filter(Boolean).map((a) => ({ orig: a.slice(0, 2), dest: a.slice(2, 4), brush }));
export const parseMarks = (text = '', brush = 'yellow') => text.split(' ').filter(Boolean).map((orig) => ({ orig, brush }));

export function dests(c) {
  const map = new Map();
  for (const s of SQUARES) { const ms = c.moves({ square: s, verbose: true }); if (ms.length) map.set(s, ms.map((m) => m.to)); }
  return map;
}

export function makeBoard(host, { fen, orientation = 'white', input = true } = {}) {
  const box = h('div', { class: 'board' }), wrap = h('div', { class: 'cg-wrap' }), promo = h('div', { class: 'promo', hidden: true });
  box.append(wrap, promo); host.append(box);
  const c = new Chess(fen);
  let mover = null, handler = null, side = orientation;
  const cg = Chessground(wrap, { fen: c.fen(), orientation, coordinates: true, animation: { duration: 180 }, highlight: { check: true, lastMove: true }, premovable: { enabled: false }, drawable: { enabled: true }, movable: { free: false, color: undefined, events: { after: onDrop } } });

  function sync(last) {
    const turn = colorOf(c.turn()), mine = mover === 'both' || mover === turn;
    cg.set({ fen: c.fen(), orientation: side, turnColor: turn, check: c.isCheck() ? turn : false, lastMove: last ?? undefined, movable: { free: false, color: mine ? turn : undefined, dests: mine ? dests(c) : new Map(), showDests: true } });
  }
  async function onDrop(from, to) {
    const need = c.moves({ square: from, verbose: true }).some((m) => m.to === to && m.promotion);
    const promotion = need ? await pickPromotion(to) : undefined;
    if (need && !promotion) return sync();
    tryMove({ from, to, promotion });
  }
  function pickPromotion(to) {
    return new Promise((res) => {
      const color = colorOf(c.turn()), done = (v) => { promo.hidden = true; promo.replaceChildren(); res(v); };
      fill(promo, ...['q', 'r', 'b', 'n'].map((p) => h('button', { type: 'button', 'aria-label': { q: '퀸', r: '룩', b: '비숍', n: '나이트' }[p], onclick: () => done(p) }, h('piece', { class: `${ROLE[p]} ${color}` }))), h('button', { type: 'button', class: 'x', onclick: () => done(null) }, '취소'));
      promo.hidden = false; promo.querySelector('button').focus();
    });
  }
  function tryMove(mv) {
    const before = c.fen(); let m;
    try { m = c.move(mv); } catch { sync(); return false; }
    const ok = handler?.(m);
    if (ok === false) { c.load(before); sync(); return false; }
    sound(m.captured ? 'take' : 'move'); cg.setAutoShapes([]);
    if (c.fen() === m.after) sync([m.from, m.to]);   // handler 가 이미 다음 국면으로 갔으면 건드리지 않는다
    return true;
  }
  if (input) {
    const field = h('input', { type: 'text', placeholder: '수 적기: Nf3', 'aria-label': '기보로 수 적기', autocomplete: 'off', spellcheck: 'false', maxlength: '8' });
    box.append(h('form', { class: 'san-input', onsubmit: (e) => {
      e.preventDefault(); const v = field.value.trim();
      const mine = mover === 'both' || mover === colorOf(c.turn());
      if (!v || !mine) return;
      const ok = tryMove(v); field.classList.toggle('wrong', !ok); if (ok) field.value = '';
    } }, field, h('button', { class: 'btn', type: 'submit' }, '두기')));
  }
  sync();
  return {
    el: box, cg, chess: c,
    // who: 'white' | 'black' | 'both' | null (못 움직임)
    allow(who, fn) { mover = who; handler = fn ?? handler; sync(cg.state.lastMove); },
    set(f, { last, flip } = {}) { c.load(f); if (flip) side = flip; sync(last); },
    push(uci) { const m = moveUci(c, uci); sound(m.captured ? 'take' : 'move'); sync([m.from, m.to]); return m; },
    flip() { side = side === 'white' ? 'black' : 'white'; sync(cg.state.lastMove); },
    get side() { return side; },
    draw(shapes) { cg.setAutoShapes(shapes); },
    hide(on) { wrap.classList.toggle('no-pieces', on); },
    destroy() { cg.destroy(); box.remove(); },
  };
}

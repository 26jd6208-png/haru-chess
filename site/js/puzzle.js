// 퍼즐 고르기와 퍼즐 한 문제를 푸는 화면 부품
import { Chess } from '../vendor/chess.js';
import { S } from './store.js';
import { THEMES } from '../data/themes.js';
import { makeBoard, moveUci, uciOf } from './board.js';
import { h, fill, btn, say, sound } from './ui.js';
import { describe, winPct } from './review.js';
import { search } from './engine.js';
import { question, NAMES } from './tactics.js';

const cache = {};
export async function loadTheme(key) {
  return cache[key] ??= fetch(new URL(`../data/p/${key}.json`, import.meta.url))
    .then((r) => { if (!r.ok) throw new Error('퍼즐 자료를 받지 못했습니다.'); return r.json(); })
    .then((rows) => rows.map(([id, fen, moves, rating]) => ({ id, fen, moves, rating, theme: key })))
    .catch((e) => { delete cache[key]; throw e; });
}
// 점수에 가까운 안 푼 문제 가운데서 고른다. 다 풀었으면 푼 문제도 다시 낸다.
export function pick(all, target, n, seen = S.seen, random = Math.random) {
  const freshOnes = all.filter((p) => !seen[p.id]), pool = freshOnes.length >= n ? freshOnes : all;
  const near = [...pool].sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, n * 3);
  const out = [];
  while (out.length < n && near.length) out.push(near.splice(Math.floor(random() * near.length), 1)[0]);
  return out.sort((a, b) => a.rating - b.rating);
}

const solverOf = (p) => { const t = p.fen.split(' ')[1]; return (p.kind === 'mistake' ? t : t === 'w' ? 'b' : 'w') === 'w' ? 'white' : 'black'; };

// p: {fen, moves} 첫 수는 상대 수. kind 'mistake' 면 상대 수 없이 바로 시작하고 엔진으로 채점한다.
// → { won: 처음부터 끝까지 한 번에 맞혔나 }
export function playPuzzle(host, p, { tip = true, quick = false, ask = false, title = '' } = {}) {
  return new Promise((resolve) => {
    const side = solverOf(p), ms = p.moves.split(' '), ko = side === 'white' ? '백' : '흑';
    const msg = h('p', { class: 'say', 'aria-live': 'polite' }), notes = h('div', { class: 'notes' }), row = h('div', { class: 'row' });
    const left = h('div', { class: 'board-col' }), panel = h('section', { class: 'panel' },
      h('p', { class: 'label' }, title), h('h2', { class: 'turn ' + side }, `${ko}이 둘 차례`), msg, notes, row);
    fill(host, h('div', { class: 'two' }, left, panel));
    const b = makeBoard(left, { fen: p.fen, orientation: side });
    let i = p.kind === 'mistake' ? 0 : 1, failed = false, hints = 0, over = false, dead = false;
    const start = () => { b.allow(side, onMove); say(msg, p.kind === 'mistake' ? '내 판에서 놓친 장면입니다. 이번에는 더 좋은 수를 두세요.' : '가장 좋은 수를 찾으세요.'); };

    function end() {
      over = true; b.allow(null);
      const key = p.kind === 'mistake' ? 0 : 1, c = new Chess(p.fen); if (key) moveUci(c, ms[0]);
      const q = ask && question(p, p.theme), from = c.fen(), san = moveUci(new Chess(from), ms[key]).san, sans = [];
      for (const u of ms.slice(key)) sans.push(moveUci(c, u).san);
      const told = (first) => fill(notes, first, h('p', {}, h('b', {}, san), ' ', describe(from, san).slice(0, 3).join('. ') + (describe(from, san).length ? '.' : '')),
        sans.length > 1 && h('p', { class: 'san' }, '수순: ' + sans.join(' ')), p.note && h('p', {}, p.note),
        tip && THEMES[p.theme]?.tip && h('p', { class: 'sub' }, `${THEMES[p.theme].name}: ${THEMES[p.theme].tip}`));
      // 이름을 모르고 풀었으면 무엇이었는지 스스로 고른 다음에 풀이를 보여 준다
      if (q) fill(notes, h('p', { class: 'label' }, '어떤 전술이었나요?'), h('div', { class: 'row', role: 'group', 'aria-label': '전술 이름' }, q.options.map((k) => btn(NAMES[k], () => told(h('p', { class: 'say ' + (k === q.right ? 'good' : 'bad') }, k === q.right ? `네, ${NAMES[k]}입니다.` : `${NAMES[q.right]}입니다. 이 국면에는 ${NAMES[k]}의 조건이 없습니다.`)))))); else told(null);
      fill(row, btn('다음', () => finish(), 'primary'), h('a', { class: 'btn', href: '#/analysis?fen=' + encodeURIComponent(from) }, '분석판에서 보기'));
      if (quick) finish(); else (q ? notes.querySelector('button') : row.firstChild).focus();
    }
    function finish() { if (dead) return; dead = true; b.destroy(); resolve({ won: !failed }); }
    function wrong(text) {
      if (!failed) sound('bad');
      failed = true;
      if (quick) return setTimeout(finish, 350);
      say(msg, text, 'bad');
    }
    function onMove(m) {
      if (over) return false;
      const good = uciOf(m) === ms[i], mate = new Chess(m.after).isCheckmate();
      if (p.kind === 'mistake' && !good && !mate) { judge(m); return true; }
      if (!good && !mate) { wrong(`${m.san}은 답이 아닙니다. 상대의 가장 센 대답을 생각하고 다시 두세요.`.replace('은 답', ' 수는 답')); return false; }
      i++;
      if (mate || i >= ms.length) { sound('good'); say(msg, failed ? '이제 맞혔습니다. 며칠 뒤에 다시 나옵니다.' : '정답입니다.', 'good'); setTimeout(end, 0); return true; }
      say(msg, '맞습니다. 이어서 두세요.', 'good');
      setTimeout(() => { if (dead) return; b.push(ms[i++]); b.allow(side); }, quick ? 180 : 420);
      return true;
    }
    async function judge(m) {
      b.allow(null); say(msg, '엔진이 확인하고 있습니다.');
      try {
        const [was, now] = [await search(m.before, { limit: 'depth 12' }), await search(m.after, { limit: 'depth 12' })];
        if (dead) return;
        const c = new Chess(m.after), after = c.isGameOver() ? 0 : -(now.lines[0]?.cp ?? 0);
        if (winPct(was.lines[0].cp) - winPct(after) < 5) { sound('good'); say(msg, `${m.san}도 좋은 수입니다.`, 'good'); return end(); }
        wrong(`${m.san} 수로는 부족합니다. 다시 찾아보세요.`);
      } catch (e) { say(msg, e.message, 'bad'); }
      if (!dead && !over) { b.set(m.before); b.allow(side); }
    }
    row.append(
      btn('힌트', () => { failed = true; hints++; const u = ms[i]; b.draw(hints > 1 ? [{ orig: u.slice(0, 2), dest: u.slice(2, 4), brush: 'green' }] : [{ orig: u.slice(0, 2), brush: 'green' }]); say(msg, hints > 1 ? '이 수입니다. 왜 좋은지 생각하며 두세요.' : '이 말이 움직입니다. 힌트를 쓰면 복습에 들어갑니다.'); }),
      btn('해답 보기', () => { failed = true; if (over) return; over = true; b.allow(null); b.draw([]); const step = () => { if (dead) return; if (i < ms.length) { b.push(ms[i++]); setTimeout(step, 550); } else { say(msg, '수순을 보고 이유를 읽어 보세요.'); end(); } }; step(); }));
    if (quick) row.replaceChildren();
    b.stop = () => { dead = true; };
    host.stop = () => { if (!dead) { dead = true; b.destroy(); } };
    if (p.kind === 'mistake') start();
    else { say(msg, '상대의 수를 보세요.'); setTimeout(() => { if (dead) return; b.push(ms[0]); start(); }, quick ? 250 : 600); }
  });
}

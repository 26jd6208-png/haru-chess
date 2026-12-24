// 상대와 한 판: 봇 대국, 이점 살리기, 버티기, 엔드게임 연습이 모두 쓴다
import { Chess } from '../vendor/chess.js';
import { makeBoard } from './board.js';
import { h, fill, btn, say, confirmBox } from './ui.js';
import { search } from './engine.js';

// reply(fen, signal) → uci. goal: null | 'win' | 'draw', hold: 이만큼 버티면 성공(draw 일 때)
// onEnd({result:'win'|'loss'|'draw'|'held', sans, startFen, side, reason})
export function playGame(host, { fen, side, reply, title, sub, goal = null, hold = 0, blind = false, tools = true, onEnd }) {
  const start = new Chess(fen).fen(), sans = [];
  const msg = h('p', { class: 'say', 'aria-live': 'polite' }), list = h('ol', { class: 'moves', 'aria-label': '기보' }), row = h('div', { class: 'row' });
  const left = h('div', { class: 'board-col' });
  const panel = h('section', { class: 'panel' }, h('h2', {}, title), sub && h('p', { class: 'sub' }, sub), msg, list, row);
  fill(host, h('div', { class: 'two' }, left, panel));
  const b = makeBoard(left, { fen: start, orientation: side }), mine = side[0];
  const abort = new AbortController(); let over = false, busy = false, hidden = blind, peeks = 0;
  b.hide(hidden);

  // 판 전체를 다시 두어 본 chess.js. 세 번 반복은 기록이 있어야 알 수 있다.
  const replay = () => { const c = new Chess(start); for (const s of sans) c.move(s); return c; };
  function show() {
    list.replaceChildren(); const first = start.split(' ')[1] === 'b';
    const cells = first ? ['…', ...sans] : sans;
    for (let i = 0; i < cells.length; i += 2) list.append(h('li', {}, h('span', { class: 'san' }, cells[i]), h('span', { class: 'san' }, cells[i + 1] ?? '')));
    list.scrollTop = list.scrollHeight;
  }
  function finish(result, reason) {
    if (over) return; over = true; abort.abort(); b.allow(null); b.hide(false); row.replaceChildren();
    say(msg, reason, result === 'loss' || (goal === 'win' && result !== 'win') ? 'bad' : 'good');
    onEnd({ result, reason, sans: [...sans], startFen: start, side, peeks });
  }
  function ended() {
    const c = replay(); if (!c.isGameOver()) return false;
    if (c.isCheckmate()) finish(c.turn() === mine ? 'loss' : 'win', c.turn() === mine ? '체크메이트를 당했습니다.' : '체크메이트! 이겼습니다.');
    else finish('draw', c.isStalemate() ? '스테일메이트로 비겼습니다.' : c.isInsufficientMaterial() ? '메이트할 말이 모자라 비겼습니다.' : c.isThreefoldRepetition() ? '같은 국면이 세 번 나와 비겼습니다.' : '50수 동안 잡거나 폰을 밀지 않아 비겼습니다.');
    return true;
  }
  async function other() {
    if (over || ended()) return;
    busy = true; b.allow(null); say(msg, '상대가 생각하고 있습니다.');
    try {
      const fenNow = b.chess.fen(), t = Date.now(), uci = await reply(fenNow, abort.signal);
      if (over || !uci) return;
      await new Promise((r) => setTimeout(r, Math.max(0, 350 - (Date.now() - t))));
      if (over) return;
      sans.push(b.push(uci).san); show(); busy = false;
      if (ended()) return;
      const myMoves = sans.length >> 1;
      if (hold && myMoves >= hold) {
        const { lines } = await search(b.chess.fen(), { limit: 'depth 14' });
        if (over) return;
        if ((lines[0]?.cp ?? 0) > (goal === 'draw' ? -150 : -350)) return finish('held', `${hold}수를 버텼습니다. 아직 무너지지 않았습니다.`);
        return finish('loss', `${hold}수까지 왔지만 이미 진 국면이 됐습니다.`);
      }
      turn();
    } catch (e) { busy = false; say(msg, e.message + ' 새로 고침한 뒤 다시 시도하세요.', 'bad'); }
  }
  function turn() {
    b.allow(side, (m) => { sans.push(m.san); show(); setTimeout(other, 0); return true; });
    const last = sans.at(-1);
    say(msg, (last && start.split(' ')[1] !== undefined && sans.length ? `상대: ${last}. ` : '') + '내 차례입니다.' + (hold ? ` (${sans.length >> 1}/${hold}수)` : ''));
  }
  if (tools) row.append(
    btn('한 수 무르기', () => { if (busy || over || sans.length < 2) return; sans.splice(-2); const c = replay(); b.set(c.fen()); show(); turn(); }),
    btn('힌트', async () => { if (busy || over) return; const f = b.chess.fen(); say(msg, '좋은 수를 찾고 있습니다.'); const r = await search(f, { limit: 'depth 14', signal: abort.signal }); if (over || b.chess.fen() !== f || !r.best) return; b.draw([{ orig: r.best.slice(0, 2), dest: r.best.slice(2, 4), brush: 'green' }]); say(msg, '초록 화살표를 보세요. 왜 좋은지 생각한 뒤 두세요.'); setTimeout(() => !over && b.draw([]), 3500); }));
  if (blind) row.append(btn('3초만 보기', () => { peeks++; b.hide(false); setTimeout(() => !over && b.hide(true), 3000); }));
  row.append(btn('판 뒤집기', () => b.flip()), btn('기권', () => confirmBox('이 판을 기권할까요? 진 판으로 기록됩니다.', '기권하기', () => finish('loss', '기권했습니다.'))));
  if (start.split(' ')[1] === mine) turn(); else other();
  return { stop() { over = true; abort.abort(); b.destroy(); } };
}

// 두기 전 안전 확인: 두려는 수를 보고 안전한지 고른다. 위험하면 상대가 되어 벌주는 수까지 찾는다.
import { S, save, addReview } from '../store.js';
import { Chess } from '../../vendor/chess.js';
import { makeBoard, moveUci, uciOf } from '../board.js';
import { describe, exchange, follow, josa, ro } from '../review.js';
import { pick } from '../puzzle.js';
import { h, fill, btn, head, say, sound, finishTask, finishCard } from '../ui.js';

let rows;
const load = () => rows ??= fetch(new URL('../../data/safe.json', import.meta.url)).then((r) => { if (!r.ok) throw 0; return r.json(); })
  .then((all) => all.map(([id, fen, bad, line, good, calm, rating, risky]) => ({ id, fen, bad, line: line.split(' '), hit: line.split(' ')[0], good, calm, rating, risky: !!risky })))
  .catch(() => { rows = null; throw new Error('안전 확인 문제를 받지 못했습니다. 인터넷 연결을 확인하고 새로 고침하세요.'); });
const after = (fen, uci) => { const c = new Chess(fen), m = moveUci(c, uci); return { san: m.san, fen: c.fen() }; };

export default function safe(el, [count]) {
  const n = Math.max(1, Math.min(20, +count || 5)), host = h('div'), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }); let live = true;
  el.append(head('두기 전 안전 확인', '화살표대로 두어도 괜찮을까요? 상대의 체크, 잡기, 위협을 차례로 살펴보고 고르세요.'), dots, host);
  (async () => {
    try {
      const all = await load(), level = S.memory.safe ?? Math.max(600, Math.min(1500, S.rating - 100)), list = pick(all, level, n), res = [];
      if (!live) return;
      for (const [i, p] of list.entries()) {
        fill(dots, ...list.map((_, k) => h('i', { class: k < i ? (res[k] ? 'ok' : 'no') : k === i ? 'cur' : '' })));
        const ok = await one(host, p, `${i + 1} / ${list.length}`); if (!live) return;
        res.push(ok); S.seen[p.id] = 1;
        S.memory.safe = Math.max(600, Math.min(1800, (S.memory.safe ?? level) + (ok ? 30 : -30)));
        if (!ok && p.risky) addReview({ id: p.id, kind: 'puzzle', fen: p.fen, moves: [p.bad, ...p.line].join(' '), rating: p.rating });
        save();
      }
      fill(dots, ...res.map((ok) => h('i', { class: ok ? 'ok' : 'no' }))); finishTask(`safe/${n}`);
      const ok = res.filter(Boolean).length;
      fill(host, finishCard(`${res.length}번 가운데 ${ok}번을 바르게 확인했습니다`, ['대국에서도 수를 놓기 전에 똑같이 하세요. 상대의 체크, 잡기, 위협을 보고 나서 둡니다.', res.some((x, i) => !x && list[i].risky) && '놓친 위험은 내일부터 복습에 나옵니다.'].filter(Boolean)));
    } catch (e) { fill(host, h('p', { class: 'say bad' }, e.message)); }
  })();
  return () => { live = false; host.stop?.(); };
}

// → 안전한지 바르게 고르고, 위험하면 벌주는 수도 한 번에 찾았나
function one(host, p, title) {
  return new Promise((resolve) => {
    const side = p.fen.split(' ')[1] === 'w' ? 'white' : 'black', foe = side === 'white' ? 'black' : 'white', uci = p.risky ? p.bad : p.good, mv = after(p.fen, uci), bad = after(p.fen, p.bad), hit = after(bad.fen, p.hit).san;
    const msg = h('p', { class: 'say', 'aria-live': 'polite' }, `${mv.san}${mv.san.endsWith('+') ? '' : ','} 두어도 안전할까요?`), notes = h('div', { class: 'notes' }), row = h('div', { class: 'row' }), left = h('div', { class: 'board-col' });
    fill(host, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'label' }, `${title} · 난이도 ${p.rating}`), h('h2', { class: 'turn ' + side }, `나는 ${side === 'white' ? '백' : '흑'}, 두려는 수는 ${mv.san}`), msg, notes, row)));
    const b = makeBoard(left, { fen: p.fen, orientation: side, input: false }); let dead = false, ok = true;
    const stop = () => { if (!dead) { dead = true; b.destroy(); } }; host.stop = stop;
    b.draw([{ orig: uci.slice(0, 2), dest: uci.slice(2, 4), brush: 'blue' }]);
    const next = () => { fill(row, btn('다음', () => { stop(); resolve(ok); }, 'primary'), h('a', { class: 'btn', href: '#/analysis?fen=' + encodeURIComponent(p.fen) }, '분석판에서 보기')); row.firstChild.focus(); };
    // 벌이 되는 까닭: 첫 수가 하는 일과, 수순 끝에 무엇을 얻는지
    const why = () => {
      const all = [p.bad, ...p.line], r = follow(p.fen, all, foe[0], all.length), won = r.gain - exchange(r.end.fen(), all.at(-1).slice(2, 4)), did = describe(bad.fen, hit).filter((t) => !t.includes('내줍니다')).slice(0, 2);
      if (p.line.length > 1) did.push(`${ro(r.sans.slice(1).join(' '))} 이어져 ${r.mate ? '메이트입니다' : won > 0 ? `상대가 말 ${won}점을 법니다` : '형세가 뒤집힙니다'}`);
      return did.length ? did.join('. ') + '.' : '';
    };

    function answer(saysSafe) {
      row.replaceChildren(); ok = saysSafe !== p.risky; sound(ok ? 'good' : 'bad'); b.push(uci);
      if (p.risky) {
        say(msg, `${ok ? '맞습니다, 위험합니다.' : '위험한 수입니다.'} 이제 상대가 되어 벌주는 수를 두세요.`, ok ? 'good' : 'bad');
        b.allow(foe, (m) => {
          const right = uciOf(m) === p.hit || new Chess(m.after).isCheckmate();
          if (!right) { ok = false; sound('bad'); say(msg, `${josa(m.san, '은', '는')} 가장 센 벌이 아닙니다. 다시 찾아보세요.`, 'bad'); return false; }
          setTimeout(told, 0); return true;
        });
        fill(row, btn('벌주는 수 보기', () => { ok = false; b.allow(null); b.push(p.hit); told(); }));
        return;
      }
      b.allow(null);
      say(msg, ok ? '맞습니다, 안전합니다.' : '안전한 수였습니다. 막을 수 있는 위협까지 겁낼 필요는 없습니다.', ok ? 'good' : 'bad');
      const calm = after(mv.fen, p.calm).san;
      fill(notes, h('p', {}, `상대의 가장 센 대답은 ${calm}입니다. 그래도 형세가 나빠지지 않습니다.`), h('p', {}, `실전에서는 여기서 ${josa(bad.san, '을', '를')} 두었다가 ${hit}에 당했습니다. ${why()}`));
      next();
    }
    function told() { if (dead) return; b.allow(null); say(msg, ok ? '위험을 보고 벌까지 찾았습니다.' : '이 응수를 기억해 두세요.', ok ? 'good' : ''); const s = after(p.fen, p.good).san; fill(notes, h('p', {}, h('b', {}, hit), ' ', why()), h('p', {}, `여기서는 ${josa(s, '이', '가')} 안전했습니다.`)); next(); }
    fill(row, btn('안전합니다', () => answer(true), 'big'), btn('위험합니다', () => answer(false), 'big'));
  });
}

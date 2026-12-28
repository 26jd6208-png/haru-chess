// 분석판과 경기 분석. 본 수순(main)은 그대로 두고, 다른 수를 두면 곁가지(side)로 들어간다.
import { S, save, addReview } from '../store.js';
import { Chess } from '../../vendor/chess.js';
import { makeBoard, moveUci } from '../board.js';
import { search, evalText } from '../engine.js';
import { reviewGame, takeaways, slips, myBad, MARKS, BAD, winPct, follow } from '../review.js';
import { h, fill, btn, head, link, pct, copyText, sound, finishTask, finishCard } from '../ui.js';
import { playTabs } from './play.js';

const START = new Chess().fen();
let book; const loadBook = () => book ??= fetch(new URL('../../data/book.json', import.meta.url)).then((r) => r.json()).catch(() => { book = null; return {}; });
export const signBadge = (mark, big) => h('span', { class: `sign ${mark}${big ? ' big' : ''}`, title: `${MARKS[mark].name}: ${MARKS[mark].about}` }, MARKS[mark].sign);

export function games(el) {
  const word = { win: '이김', loss: '짐', draw: '비김', held: '버팀' };
  el.append(playTabs('games'), head('지난 판', '최근 30판이 이 기기에 남습니다.'), S.games.length ? h('ul', { class: 'list tall' }, S.games.map((g) => h('li', {}, h('div', {}, link(`${g.bot} (약 ${g.elo}) · ${word[g.result]}`, 'game/' + g.id), h('p', { class: 'sub' }, `${g.date} · ${g.side === 'white' ? '백' : '흑'} · ${Math.ceil(g.sans.length / 2)}수 · ${g.reason}`)), h('span', { class: 'sub' }, g.acc ? `정확도 ${pct(g.acc[g.side[0]])}` : '분석 전'))))
    : h('p', { class: 'empty' }, '아직 둔 판이 없습니다. 봇과 한 판 두면 여기에 남고 언제든 분석할 수 있습니다.'), !S.games.length && link('봇과 두기', 'play', 'btn primary'));
}

export default function analysis(el, _args, query) {
  let start = START, sans = [], bad = '';
  if (query.get('fen')) { try { start = new Chess(query.get('fen')).fen(); } catch { bad = '국면(FEN)을 읽지 못해 처음 국면을 보여 줍니다.'; } }
  el.append(playTabs('analysis'));
  return bench(el, { start, sans, note: bad });
}
export function game(el, [id]) {
  const g = S.games.find((x) => x.id === id);
  if (!g) { el.append(playTabs('games'), h('p', { class: 'empty' }, '이 판을 찾지 못했습니다. 최근 30판만 남습니다.'), link('지난 판 보기', 'games', 'btn')); return; }
  return bench(el, { start: g.start, sans: g.sans, game: g });
}

// 과제 '내 실수 찾기': 아직 스스로 찾아보지 않은 가장 최근 판을 연다
export function mine(el) {
  const g = S.games.find((x) => x.found === undefined && (!x.acc || x.slip));
  if (g) return game(el, [g.id]);
  el.append(playTabs('games'), head('내 실수 찾기', '한 판 둔 뒤에, 엔진 답을 보기 전에 어디서 놓쳤는지 먼저 짚어 봅니다.'), h('p', { class: 'empty' }, '아직 살펴볼 새 판이 없습니다. 먼저 한 판 두세요.'), link('봇과 두기', 'play', 'btn primary'));
}

function bench(el, { start, sans, game: g, note }) {
  let main = [], at = 0, side = [], rv = null, ctl = new AbortController(), engineOn = !g, dead = false, scan = null, quiz = null, closing = false;
  const left = h('div', { class: 'board-col with-eval' }), bar = h('div', { class: 'evalbar', role: 'img' }, h('i')), title = h('div', { class: 'gtitle' });
  const lines = h('div', { class: 'lines' }), list = h('div', { class: 'moves big', role: 'list' }), why = h('div', { class: 'why', 'aria-live': 'polite' }), nav = h('div', { class: 'row nav' }), tools = h('div', { class: 'tools' }), report = h('div', { class: 'report' });
  el.append(title, h('div', { class: 'two wide' }, left, h('section', { class: 'panel' }, why, lines, list, nav, tools)), report);
  const b = makeBoard(left, { fen: start, orientation: g?.side ?? 'white' }); left.prepend(bar);

  function load(fen, ss) {
    const c = new Chess(fen); start = c.fen(); main = ss.map((san) => { const before = c.fen(), m = c.move(san); return { san: m.san, uci: m.lan, before, fen: m.after }; }); at = 0; side = []; rv = null; report.replaceChildren(); paintMoves(); buttons(); go(0);
  }
  const fenNow = () => (side.length ? side.at(-1).fen : at ? main[at - 1].fen : start);
  const lastNow = () => (side.length ? side.at(-1) : at ? main[at - 1] : null);

  function go(n) { side = []; at = Math.max(0, Math.min(main.length, n)); show(); }
  function show() {
    const l = lastNow(); b.set(fenNow(), { last: l && [l.uci.slice(0, 2), l.uci.slice(2, 4)] });
    b.allow('both', (m) => {
      if (!side.length && main[at]?.uci === m.lan) { setTimeout(() => go(at + 1), 0); return true; }
      const mv = { san: m.san, uci: m.lan, fen: m.after };
      if (!g && !rv && !side.length && at === main.length) { main.push({ ...mv, before: m.before }); at++; paintMoves(); if (at === 1) buttons(); } else side.push(mv);
      setTimeout(show, 0); return true;
    });
    bar.style.visibility = quiz ? 'hidden' : '';
    explainNow(); markMoves(); think();
  }
  function explainNow() {
    if (quiz) return paintQuiz();
    const r = !side.length && rv && at ? rv.moves[at - 1] : null; graphCursor();
    if (side.length) { fill(why, h('p', { class: 'label' }, '곁가지로 두어 보는 중'), h('p', { class: 'san' }, side.map((m) => m.san).join(' ')), h('div', { class: 'row' }, btn('한 수 뒤로', () => { side.pop(); show(); }), btn('본 수순으로', () => { side = []; show(); }))); return; }
    if (r) {
      const col = r.side === 'w' ? '백' : '흑', shapes = [{ orig: r.to, customSvg: { html: badgeSvg(r.mark) } }];
      if (r.bestUci !== r.uci && r.mark !== 'book' && r.mark !== 'forced') shapes.push({ orig: r.bestUci.slice(0, 2), dest: r.bestUci.slice(2, 4), brush: 'green' });
      b.draw(shapes);
      fill(why, h('div', { class: 'verdict' }, signBadge(r.mark, true), h('div', {}, h('h2', {}, `${Math.ceil(moveNo(r.ply) / 2)}${r.side === 'w' ? '.' : '...'} ${r.san}`), h('p', { class: 'sub' }, `${col} · ${MARKS[r.mark].name} · 평가 ${cpText(r.cp)}`))),
        h('p', { class: 'text' }, r.text),
        BAD.includes(r.mark) && h('div', { class: 'row' }, btn(`${r.bestSan} 수순 보기`, () => { at = r.ply - 1; side = []; const c = new Chess(r.fen); for (const s of r.bestLine) { const m = c.move(s); side.push({ san: m.san, uci: m.lan, fen: m.after }); } show(); }), r.reply.length > 0 && btn('왜 나쁜지 보기', () => { at = r.ply; side = []; const c = new Chess(r.after); for (const s of r.reply) { const m = c.move(s); side.push({ san: m.san, uci: m.lan, fen: m.after }); } show(); })));
      return;
    }
    if (rv) fill(why, h('p', { class: 'text' }, '수를 누르거나 ← → 키로 한 수씩 넘기며 해설을 보세요.'));
    else fill(why, h('p', { class: 'text' }, note || (g ? '' : '자유롭게 두어 보세요. 엔진이 좋은 수를 보여 줍니다.')));
  }
  const moveNo = (ply) => ply + (start.split(' ')[1] === 'b' ? 1 : 0);
  function paintMoves() {
    const cells = [], off = start.split(' ')[1] === 'b' ? 1 : 0;
    main.forEach((m, i) => { if ((i + off) % 2 === 0 || !i) cells.push(h('span', { class: 'n' }, `${Math.floor((i + off) / 2) + 1}.`)); if (!i && off) cells.push(h('span', { class: 'mv' }, '…')); const r = rv?.moves[i]; cells.push(h('button', { type: 'button', class: 'mv', 'data-i': i + 1, onclick: () => go(i + 1) }, h('span', { class: 'san' }, m.san), r && signBadge(r.mark))); });
    fill(list, ...cells);
  }
  function markMoves() { list.querySelector('.cur')?.classList.remove('cur'); const x = list.querySelector(`[data-i="${at}"]`); if (x) { x.classList.add('cur'); list.scrollTop = x.offsetTop - list.clientHeight / 2; } }

  async function think() {
    ctl.abort(); ctl = new AbortController(); const f = fenNow(), turn = f.split(' ')[1], c = new Chess(f), signal = ctl.signal;
    if (c.isGameOver()) { fill(lines, h('p', { class: 'sub' }, c.isCheckmate() ? '체크메이트입니다.' : '무승부입니다.')); setBar(c.isCheckmate() ? (turn === 'w' ? -10000 : 10000) : 0); return; }
    const known = rv && !side.length ? (at ? rv.moves[at - 1].cp : 25) : null; if (known !== null) setBar(known);
    if (!engineOn || scan) { lines.replaceChildren(); return; }
    const paint = ({ lines: ls, depth }) => {
      if (signal.aborted || dead) return; const s = turn === 'w' ? 1 : -1; setBar(ls[0].cp * s);
      fill(lines, h('p', { class: 'sub' }, `엔진 깊이 ${depth}`), ...ls.map((l) => { const { sans: ss } = follow(f, l.pv, turn, 8); return h('button', { type: 'button', class: 'pv', onclick: () => { try { const m = moveUci(new Chess(f), l.pv[0]); if (!side.length && main[at]?.uci === m.lan) return go(at + 1); side.push({ san: m.san, uci: m.lan, fen: m.after }); show(); } catch { /* 이미 넘어간 국면 */ } } }, h('b', { class: 'num' }, evalText(l, turn)), h('span', { class: 'san' }, ss.join(' '))); }));
      if (!rv || side.length) b.draw([{ orig: ls[0].pv[0].slice(0, 2), dest: ls[0].pv[0].slice(2, 4), brush: 'green' }]);
    };
    let last = 0;
    try { const r = await search(f, { limit: 'depth 20', multipv: 3, signal, onInfo: (i) => { if (Date.now() - last > 200 && i.lines.length) { last = Date.now(); paint(i); } } }); if (r.lines.length) paint(r); }
    catch (e) { if (!signal.aborted) fill(lines, h('p', { class: 'say bad' }, e.message)); }
  }
  function setBar(cpWhite) { const w = winPct(cpWhite); bar.firstChild.style.height = w + '%'; bar.classList.toggle('flip', b.side === 'black'); bar.setAttribute('aria-label', `백 쪽 승률 약 ${Math.round(w)}%`); }

  // ── 전체 분석
  async function analyse() {
    if (!main.length || scan) return; ctl.abort(); scan = new AbortController(); const sig = scan.signal, ss = main.map((m) => m.san), fens = [start, ...main.map((m) => m.fen)];
    const prog = h('progress', { max: fens.length, value: 0 }), msg = h('p', { class: 'sub' }, '한 수씩 살펴보고 있습니다.'); lines.replaceChildren(); report.replaceChildren();
    fill(why, h('p', { class: 'label' }, '경기 분석 중'), prog, msg); buttons();
    try {
      const bk = await loadBook(), ev = [];
      for (const f of fens) { if (new Chess(f).isGameOver()) { ev.push(null); break; } const r = await search(f, { limit: 'depth 14 movetime 900', multipv: 2, signal: sig }); if (sig.aborted || dead) return; ev.push(r.lines.map((l) => ({ cp: l.cp, mate: l.mate, pv: l.pv.slice(0, 8) }))); prog.value = ev.length; msg.textContent = `${ev.length} / ${fens.length} 국면`; }
      if (g) g.evals = ev; finishReview(ss, ev, bk);
    } catch (e) { fill(why, h('p', { class: 'say bad' }, e.message), btn('다시 분석', () => { scan = null; analyse(); })); }
    finally { scan = null; if (!dead) buttons(); }
  }
  function finishReview(ss, ev, bk) {
    scan = null; rv = reviewGame(start, ss, ev, bk); const first = g && g.found === undefined && (!g.acc || g.slip);
    if (g) g.slip ??= slips(rv, g.side[0]);
    if (g && !g.acc) {
      g.acc = { w: rv.summary.w.accuracy, b: rv.summary.b.accuracy };
      // 크게 놓친 내 장면 셋까지 복습 문제로
      const mine = g.side[0]; let n = 0;
      for (const m of rv.moves.filter((x) => x.side === mine && ['mistake', 'miss', 'blunder'].includes(x.mark)).sort((a, z) => z.loss - a.loss).slice(0, 3)) {
        addReview({ id: `${g.id}-${m.ply}`, kind: 'mistake', fen: m.fen, moves: m.bestUci, rating: S.rating, note: `실제로는 ${m.san} 수를 두었습니다. ${m.text}` }); n++;
      }
      g.added = n;
    }
    save(); if (dead) return;
    const big = first ? myBad(rv, g.side[0]).sort((a, z) => z.loss - a.loss) : [];
    if (big.length) { const n = Math.min(3, big.length); quiz = { rv, big: big.slice(0, n), rest: big.slice(n), found: [], left: n + 2, note: '' }; rv = null; buttons(); go(0); return; }
    if (first) { g.found = 0; closing = finishTask('mine'); save(); }
    reveal();
  }
  function reveal() { paintMoves(); paintReport(); buttons(); go(rv.summary.turning[0] ?? 1); }   // 승부를 가른 장면부터 보여 준다

  // 답을 보기 전에 스스로 찾기. 크게 놓친 수(최대 셋)를 기보에서 고른다.
  function paintQuiz() {
    const q = quiz, me = g.side[0], mv = at && !side.length ? main[at - 1] : null, isMine = !!mv && mv.before.split(' ')[1] === me;
    const pick = () => {
      if (q.found.includes(at)) q.note = '이미 찾은 수입니다.';
      else if (q.big.some((m) => m.ply === at)) { q.found.push(at); q.note = `맞습니다. ${mv.san} 수에서 크게 놓쳤습니다.`; sound('good'); }
      else if (q.rest.some((m) => m.ply === at)) q.note = '그 수도 실수지만, 더 크게 놓친 수가 있습니다.';
      else { q.left--; q.note = `${mv.san} 수는 괜찮았습니다.`; sound('bad'); }
      if (q.found.length === q.big.length || q.left <= 0) done(); else paintQuiz();
    };
    fill(why, h('p', { class: 'label' }, '엔진이 분석을 마쳤습니다. 답을 보기 전에'), h('h2', {}, `크게 놓친 내 수 ${q.big.length}개를 찾아보세요`),
      h('p', {}, '수를 넘기면서 "둔 뒤에 상대가 무엇을 할 수 있었나"를 보세요.'), h('p', { class: 'sub' }, `찾은 수 ${q.found.length}/${q.big.length} · 남은 기회 ${q.left}번`),
      h('p', { class: 'say', 'aria-live': 'polite' }, q.note), side.length > 0 && h('p', { class: 'sub' }, '곁가지로 두어 보는 중입니다. ◀ 로 돌아오세요.'),
      h('div', { class: 'row' }, btn(isMine ? `${mv.san}, 이 수가 실수` : '내가 둔 수를 고르세요', pick, 'primary', { disabled: !isMine }), btn('답 보기', done)));
  }
  function done() { const q = quiz; quiz = null; rv = q.rv; g.found = q.found.length; closing = finishTask('mine'); save(); reveal(); }

  function paintReport() {
    const card = closing; closing = false;
    const s = rv.summary, me = g?.side[0], name = (c) => (g ? (c === me ? '나' : g.bot) : c === 'w' ? '백' : '흑');
    const row = (k) => h('tr', {}, h('td', { class: 'num' }, s.w.counts[k] || '·'), h('th', { scope: 'row' }, signBadge(k), ' ', MARKS[k].name), h('td', { class: 'num' }, s.b.counts[k] || '·'));
    const phase = (k, t) => h('tr', {}, h('td', { class: 'num' }, pct(s.w.phases[k])), h('th', { scope: 'row' }, t), h('td', { class: 'num' }, pct(s.b.phases[k])));
    const tips = me ? takeaways(rv, me) : [];
    fill(report, card && finishCard(rv.moves.length && myBad(rv, me).length ? `스스로 찾은 큰 실수 ${g.found}개` : '크게 놓친 수가 없습니다', ['위 기보에서 왜 나빴는지 해설을 읽어 보세요.']), h('h2', {}, '분석 결과'), g?.found !== undefined && myBad(rv, me).length > 0 && h('p', {}, `크게 놓친 수 ${Math.min(3, myBad(rv, me).length)}개 가운데 ${g.found}개를 스스로 찾았습니다.`), h('p', { class: 'sub' }, [rv.opening && `오프닝: ${rv.opening}`, g?.reason ?? rv.end].filter(Boolean).join(' · ')), graph(),
      h('div', { class: 'cols' },
        h('table', { class: 'marks' }, h('thead', {}, h('tr', {}, h('th', {}, name('w')), h('th', {}, '정확도'), h('th', {}, name('b'))), h('tr', { class: 'acc' }, h('td', {}, pct(s.w.accuracy)), h('td'), h('td', {}, pct(s.b.accuracy)))),
          h('tbody', {}, Object.keys(MARKS).map(row)), h('tbody', { class: 'phase' }, phase('open', '초반'), phase('middle', '중반'), phase('end', '끝내기'))),
        h('div', {}, h('h3', {}, '승부를 가른 장면'), s.turning.length ? h('ol', { class: 'turns' }, s.turning.map((p) => { const m = rv.moves[p - 1]; return h('li', {}, btn(`${Math.ceil(moveNo(p) / 2)}${m.side === 'w' ? '.' : '...'} ${m.san}`, () => { go(p); left.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 'textual san'), signBadge(m.mark), h('p', { class: 'sub' }, m.text)); })) : h('p', {}, '큰 실수 없이 끝난 판입니다.'),
          me && [h('h3', {}, '이번 판에서 배울 점'), tips.length ? h('ul', { class: 'tips' }, tips.map((t) => h('li', {}, h('p', {}, t.text), link('연습하러 가기', t.go, 'btn')))) : h('p', {}, '크게 놓친 장면이 없습니다. 한 단계 높은 봇에 도전해 보세요.'), g.added ? h('p', { class: 'sub' }, `놓친 장면 ${g.added}개를 복습 문제에 넣었습니다. 내일부터 나옵니다.`) : null])));
  }

  // 형세 그래프: 백 쪽 승률. 누르면 그 수로 간다.
  let cursor, gx;
  function graph() {
    const W = 800, H = 150, n = rv.moves.length, x = (i) => (n ? (i / n) * W : 0), y = (cp) => H - (winPct(cp) / 100) * H; gx = x;
    const pts = [[0, H / 2], ...rv.moves.map((m, i) => [x(i + 1), y(m.cp)])], path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const box = h('figure', { class: 'graph' }), tip = h('div', { class: 'tip', hidden: true });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="수마다의 형세. 위로 갈수록 백이 유리합니다."><path class="area" d="${path}L${W} ${H}L0 ${H}Z"/><line class="mid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/><path class="ln" d="${path}"/><line class="cursor" y1="0" y2="${H}" x1="0" x2="0"/></svg>`;
    const dots = rv.moves.filter((m) => ['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(m.mark)).map((m) => h('i', { class: 'dot ' + m.mark, style: `left:${(m.ply / n) * 100}%;top:${100 - winPct(m.cp)}%` }));
    cursor = box.querySelector('.cursor'); box.append(...dots, tip, h('span', { class: 'cap hi' }, '백 유리'), h('span', { class: 'cap lo' }, '흑 유리'));
    const at_ = (e) => { const r = box.getBoundingClientRect(); return Math.max(1, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))); };
    box.addEventListener('pointermove', (e) => { const p = at_(e), m = rv.moves[p - 1]; tip.hidden = false; tip.style.left = `${Math.min(88, Math.max(8, (p / n) * 100))}%`; tip.textContent = `${Math.ceil(moveNo(p) / 2)}${m.side === 'w' ? '.' : '...'} ${m.san} ${MARKS[m.mark].sign} ${cpText(m.cp)}`; });
    box.addEventListener('pointerleave', () => { tip.hidden = true; }); box.addEventListener('click', (e) => go(at_(e)));
    return box;
  }
  function graphCursor() { if (cursor && rv) { cursor.setAttribute('x1', gx(at)); cursor.setAttribute('x2', gx(at)); } }

  function buttons() {
    fill(nav, btn('⏮', () => go(0), '', { 'aria-label': '처음' }), btn('◀', back, '', { 'aria-label': '한 수 뒤로' }), btn('▶', fwd, '', { 'aria-label': '한 수 앞으로' }), btn('⏭', () => go(main.length), '', { 'aria-label': '끝' }), btn('뒤집기', () => { b.flip(); show(); }),
      btn(engineOn ? '엔진 끄기' : '엔진 켜기', () => { engineOn = !engineOn; buttons(); show(); }, engineOn ? 'on' : '', { 'aria-pressed': String(engineOn) }));
    if (quiz) { nav.lastChild.remove(); tools.replaceChildren(); return; }   // 찾는 동안에는 엔진을 켤 수 없다
    if (scan) { fill(tools, btn('분석 멈추기', () => { scan.abort(); scan = null; buttons(); show(); })); return; }
    const field = h('textarea', { rows: 3, 'aria-label': '기보(PGN)나 국면(FEN)', placeholder: '기보(PGN)나 국면(FEN)을 붙여 넣으세요' }), msg = h('p', { class: 'say bad' });
    const imp = !g && h('details', {}, h('summary', {}, '기보 불러오기'), field, h('div', { class: 'row' }, btn('불러오기', () => {
      const t = field.value.trim(); if (!t) return;
      try { const f = new Chess(t).fen(); load(f, []); return; } catch { /* FEN 이 아니면 기보로 읽는다 */ }
      try { const c = new Chess(); c.loadPgn(t); const hist = c.history({ verbose: true }); if (!hist.length) throw 0; load(hist[0].before, hist.map((m) => m.san)); } catch { msg.textContent = '읽지 못했습니다. 기보 전체를 붙여 넣었는지 확인하세요.'; }
    })), msg);
    fill(tools, h('div', { class: 'row' }, main.length > 0 && btn(rv ? '다시 분석' : '경기 전체 분석', analyse, rv ? '' : 'primary'),
      h('a', { class: 'btn', href: '#', onclick: (e) => { e.preventDefault(); location.hash = `#/play?fen=${encodeURIComponent(fenNow())}&side=${fenNow().split(' ')[1] === 'w' ? 'white' : 'black'}`; } }, '여기부터 봇과 두기'),
      btn('기보 복사', async (e) => { const c = new Chess(start); main.forEach((m) => c.move(m.san)); if (await copyText(c.pgn())) e.target.textContent = '복사했습니다'; })), imp);
  }
  const back = () => { if (side.length) { side.pop(); show(); } else go(at - 1); }, fwd = () => { if (!side.length) go(at + 1); };
  const key = (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') { e.preventDefault(); back(); } if (e.key === 'ArrowRight') { e.preventDefault(); fwd(); } };
  document.addEventListener('keydown', key);

  if (g) fill(title, playTabs('games'), head(`${g.bot}과의 대국`.replace(/([가-힣])과의/, (_, c) => c + ((c.charCodeAt(0) - 0xac00) % 28 ? '과의' : '와의')), `${g.date} · 내가 ${g.side === 'white' ? '백' : '흑'} · ${g.reason}`)); else fill(title, head('분석판', '엔진 Stockfish가 이 기기 안에서 계산합니다.'));
  load(start, sans);
  if (g) { if (g.evals) loadBook().then((bk) => !dead && finishReview(g.sans, g.evals, bk)); else analyse(); }
  return () => { dead = true; ctl.abort(); scan?.abort(); document.removeEventListener('keydown', key); b.destroy(); };
}

const cpText = (cp) => (Math.abs(cp) > 9000 ? (cp > 0 ? '백 메이트' : '흑 메이트') : `${cp > 0 ? '+' : cp < 0 ? '−' : ''}${Math.abs(cp / 100).toFixed(1)}`);
const COLORS = { brilliant: '#0f8a8a', great: '#2f6fb3', best: '#2f7d4f', excellent: '#4c8a4a', good: '#6b8a5a', book: '#8a6a45', forced: '#6b7280', inaccuracy: '#b58a10', mistake: '#cf6a1c', miss: '#c2426a', blunder: '#c0322b' };
const badgeSvg = (mark) => `<g transform="translate(74 2)"><circle cx="13" cy="13" r="16" fill="${COLORS[mark]}" stroke="#fff" stroke-width="2.5"/><text x="13" y="19" text-anchor="middle" font-size="${MARKS[mark].sign.length > 1 ? 16 : 18}" font-weight="700" fill="#fff" font-family="IBM Plex Sans KR, sans-serif">${MARKS[mark].sign}</text></g>`;

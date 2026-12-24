// 머리 훈련: 칸 이름과 색, 나이트 길, 머릿속 수읽기, 국면 외우기, 명국 외우기
import { S, save } from '../store.js';
import { Chess } from '../../vendor/chess.js';
import { GAMES } from '../../data/games.js';
import { h, fill, btn, head, say, sound, finishTask, finishCard } from '../ui.js';
import { makeBoard, moveUci } from '../board.js';
import { loadTheme, pick } from '../puzzle.js';
import { Chessground } from '../../vendor/chessground/chessground.js';
import { trainTabs } from './puzzles.js';

const FILES = 'abcdefgh', rnd = (n) => Math.floor(Math.random() * n), sq = () => FILES[rnd(8)] + (rnd(8) + 1);
export const isLight = (s) => (FILES.indexOf(s[0]) + +s[1]) % 2 === 0;
const M = (k, v) => S.memory[k] ?? v;
const bestOf = (k, v) => { const old = S.best[k] ?? 0; if (v > old) S.best[k] = v; save(); return v > old ? '새 최고 기록입니다.' : `최고 기록은 ${old}입니다.`; };

export default function train(el, [kind]) {
  const v = { squares, knight, visual, recall, replay }[kind]; if (v) return v(el);
  const card = (to, name, sub) => h('a', { class: 'card', href: '#/' + to }, h('strong', {}, name), h('span', { class: 'sub' }, sub));
  el.append(trainTabs('train'), head('머리 훈련', '판을 보지 않고도 판이 보이게 만드는 연습입니다.'), h('div', { class: 'cards' },
    card('train/visual', '머릿속으로 수읽기', `판은 멈춰 있고 수만 글로 나옵니다. 지금 ${M('visual', 1)}단계`),
    card('train/recall', '국면 외우기', `잠깐 보고 그대로 다시 놓습니다. 지금 말 ${M('recall', 5)}개`),
    card('train/squares', '칸 이름과 색', `60초 도전. 색 ${S.best.color ?? 0}개, 칸 찾기 ${S.best.find ?? 0}개`),
    card('train/knight', '나이트 길 찾기', '빈 판을 떠올려 몇 수 만에 가는지 맞히기'),
    card('train/replay', '명국 외우기', '유명한 판을 처음부터 기억으로 두기'),
    card('play?blind=1', '말 숨기고 두기', '말이 안 보이는 판에서 봇과 대결'),
    card('puzzles/quietMove/5', '조용한 수 찾기', '체크도 잡기도 아닌 답을 찾는 집중 훈련'),
    card('rush', '3분 도전', '빠르게 무늬를 알아보기')));
}

function squares(el) {
  const host = h('div'); let timer, b;
  el.append(head('칸 이름과 색', '좌표가 바로 떠오르면 기보도 머릿속 수읽기도 빨라집니다.'), host);
  const menu = () => fill(host, h('div', { class: 'row' }, btn('색 맞히기 60초', () => run('color'), 'primary'), btn('칸 찾기 60초', () => run('find'), 'primary')));
  function run(mode) {
    let ok = 0, bad = 0, q; const end = Date.now() + 60000, big = h('p', { class: 'bigsq', 'aria-live': 'polite' }), info = h('p', { class: 'sub' });
    const next = () => { let n; do n = sq(); while (n === q); q = n; big.textContent = q; };
    const answer = (right) => { if (Date.now() > end) return; right ? ok++ : bad++; sound(right ? 'move' : 'bad'); big.classList.toggle('miss', !right); next(); };
    timer = setInterval(() => { const s = Math.ceil((end - Date.now()) / 1000); info.textContent = `남은 시간 ${Math.max(0, s)}초 · 맞힘 ${ok} · 틀림 ${bad}`; if (s <= 0) { stop(); finishTask('train/squares'); fill(host, finishCard(`${ok}개 맞혔습니다`, [`틀린 것 ${bad}개. ${bestOf(mode, Math.max(0, ok - bad))}`], [btn('다시', () => run(mode)), btn('다른 방식', menu)])); } }, 200);
    if (mode === 'color') {
      const key = (e) => { if (e.key === 'ArrowLeft') answer(isLight(q)); if (e.key === 'ArrowRight') answer(!isLight(q)); };
      document.addEventListener('keydown', key); b = { destroy: () => document.removeEventListener('keydown', key) };
      fill(host, big, h('div', { class: 'row center' }, btn('흰 칸 ←', () => answer(isLight(q)), 'big sq-light'), btn('검은 칸 →', () => answer(!isLight(q)), 'big sq-dark')), info);
    } else {
      const wrap = h('div', { class: 'cg-wrap no-coords' }), side = rnd(2) ? 'white' : 'black';
      fill(host, h('div', { class: 'two' }, h('div', { class: 'board-col' }, h('div', { class: 'board' }, wrap)), h('section', { class: 'panel' }, h('p', { class: 'label' }, side === 'white' ? '백 쪽에서 봅니다' : '흑 쪽에서 봅니다'), big, info)));
      const cg = Chessground(wrap, { fen: '8/8/8/8/8/8/8/8', orientation: side, coordinates: false, movable: { free: false }, drawable: { enabled: false }, events: { select: (k) => { answer(k === q); cg.selectSquare(null); } } }); b = cg;
    }
    next();
  }
  const stop = () => { clearInterval(timer); b?.destroy(); b = null; };
  menu();
  return stop;
}

// 나이트가 a 에서 b 까지 가는 가장 짧은 길
export function knightPath(a, b) {
  const from = { [a]: null }, q = [a];
  while (q.length) {
    const s = q.shift(); if (s === b) break;
    const x = FILES.indexOf(s[0]), y = +s[1];
    for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || nx > 7 || ny < 1 || ny > 8) continue;
      const n = FILES[nx] + ny; if (!(n in from)) { from[n] = s; q.push(n); }
    }
  }
  const path = [b]; while (from[path[0]]) path.unshift(from[path[0]]);
  return path;
}
function knight(el) {
  const host = h('div'); let b, ok = 0, i = 0; const N = 5;
  el.append(head('나이트 길 찾기', '판을 보지 말고 떠올리세요. 가장 적은 수는 몇 번일까요?'), host);
  function ask() {
    b?.destroy(); b = null;
    if (i >= N) { finishTask('train/knight'); fill(host, finishCard(`${N}문제 가운데 ${ok}문제 맞혔습니다`, ['같은 색 칸으로는 짝수 번, 다른 색 칸으로는 홀수 번에만 갈 수 있습니다.'], [btn('다시', () => { i = ok = 0; ask(); })])); return; }
    let a, z; do { a = sq(); z = sq(); } while (a === z);
    const path = knightPath(a, z), msg = h('p', { class: 'say', 'aria-live': 'polite' }), left = h('div', { class: 'small-board' });
    const answers = h('div', { class: 'row center' }, [1, 2, 3, 4, 5, 6].map((n) => btn(String(n), () => {
      const good = n === path.length - 1; ok += good; i++; sound(good ? 'good' : 'bad'); say(msg, `${good ? '맞습니다' : `아닙니다. ${path.length - 1}번입니다`}. 길: ${path.join(' → ')}`, good ? 'good' : 'bad');
      b = makeBoard(left, { fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', input: false }); b.cg.set({ fen: '8/8/8/8/8/8/8/8' }); b.cg.setPieces(new Map([[a, { role: 'knight', color: 'white' }]]));
      b.draw(path.slice(1).map((p, k) => ({ orig: path[k], dest: p, brush: 'green' }))); const nx = btn(i >= N ? '결과 보기' : '다음', ask, 'primary'); fill(answers, nx); nx.focus();
    }, 'big')));
    fill(host, h('p', { class: 'label' }, `${i + 1} / ${N}`), h('p', { class: 'bigsq' }, `${a} → ${z}`), answers, msg, left);
  }
  ask(); return () => b?.destroy();
}

// 판은 처음 국면에 멈춰 있고 수순만 글로 준다. 마지막 수를 칸 두 번 눌러 답한다.
function visual(el) {
  const host = h('div'), N = 3; let b, live = true, ok = 0, i = 0, list;
  el.append(head('머릿속으로 수읽기', '판의 말은 움직이지 않습니다. 글로 적힌 수를 머릿속에서 두고, 그다음 내 수를 찾으세요.'), host);
  const level = M('visual', 1), plies = level === 1 ? 2 : level === 2 ? 4 : 6;
  function ask() {
    b?.destroy(); b = null;
    if (i >= N) {
      const up = ok === N && level < 3, down = ok === 0 && level > 1; S.memory.visual = level + (up ? 1 : down ? -1 : 0); save(); finishTask('train/visual');
      fill(host, finishCard(`${N}문제 가운데 ${ok}문제 맞혔습니다`, [up ? `다음에는 ${level + 1}단계입니다. 읽어야 할 수가 늘어납니다.` : down ? '한 단계 쉽게 다시 갑니다.' : `${level}단계를 이어 갑니다.`], [btn('다시', () => { el.replaceChildren(); el.stop = visual(el); })])); return;
    }
    const p = list[i], ms = p.moves.split(' '), c = new Chess(p.fen), sans = ms.slice(0, plies - 1).map((u) => moveUci(c, u).san), side = c.turn() === 'w' ? 'white' : 'black';
    const target = ms[plies - 1], left = h('div', { class: 'board-col' }), msg = h('p', { class: 'say', 'aria-live': 'polite' }, '움직일 말이 있을 칸과 갈 칸을 차례로 누르세요.'), row = h('div', { class: 'row' });
    fill(host, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'label' }, `${i + 1} / ${N} · ${level}단계`), h('h2', {}, `${side === 'white' ? '백' : '흑'}의 다음 수는?`),
      h('ol', { class: 'read' }, sans.map((s, k) => h('li', {}, h('span', { class: 'sub' }, k % 2 ? '나' : '상대'), ' ', h('b', { class: 'san' }, s)))), msg, row)));
    b = makeBoard(left, { fen: p.fen, orientation: side, input: false }); let from = null, tries = 0, over = false;
    const end = (good) => { if (over) return; over = true; ok += good; i++; S.seen[p.id] = 1; save(); sound(good ? 'good' : 'bad'); const c2 = new Chess(p.fen); ms.slice(0, plies - 1).forEach((u) => moveUci(c2, u)); const before = c2.fen(), san = moveUci(c2, target).san; b.set(before); b.draw([{ orig: target.slice(0, 2), dest: target.slice(2, 4), brush: 'green' }]); say(msg, `${good ? '맞습니다' : '답을 보세요'}. ${san}입니다. 판에 실제 국면을 보여 줍니다.`, good ? 'good' : 'bad'); const nx = btn('다음', ask, 'primary'); fill(row, nx); nx.focus(); };
    b.cg.set({ selectable: { enabled: false }, events: { select: (k) => {
      if (over) return; b.cg.selectSquare(null);
      if (!from) { from = k; b.draw([{ orig: k, brush: 'blue' }]); say(msg, `${k}에서 어디로?`); return; }
      const got = from + k, f = from; from = null; if (f === k) { b.draw([]); say(msg, '다시 고르세요.'); return; }
      const c3 = new Chess(c.fen()); let mate = false; try { c3.move({ from: f, to: k, promotion: 'q' }); mate = c3.isCheckmate(); } catch { /* 둘 수 없는 수 */ }
      if (got === target.slice(0, 4) || mate) return end(tries === 0);
      tries++; b.draw([]); if (tries >= 2) return end(false); sound('bad'); say(msg, `${f}에서 ${k}: 답이 아닙니다. 수순을 한 번 더 천천히 따라가 보세요.`, 'bad');
    } } });
    row.append(btn('모르겠어요', () => end(false)));
  }
  Promise.all((plies === 2 ? ['fork', 'hangingPiece', 'mateIn1'] : plies === 4 ? ['mateIn2', 'fork', 'skewer'] : ['mateIn3', 'sacrifice', 'attraction']).map(loadTheme)).then((all) => {
    if (!live) return; const pool = all.flat().filter((p) => p.moves.split(' ').length >= plies); list = pick(pool, Math.max(650, S.rating - 250), N); ask();
  }).catch((e) => fill(host, h('p', { class: 'say bad' }, e.message)));
  return () => { live = false; b?.destroy(); };
}

function recall(el) {
  const host = h('div'), N = 3; let b, live = true, timer, i = 0, sum = 0, list;
  el.append(head('국면 외우기', '하나씩 외우지 말고 덩어리로 보세요. 캐슬링한 킹과 폰 셋은 한 덩어리입니다.'), host);
  let count = M('recall', 5);
  const read = (fen) => new Map(new Chess(fen).board().flat().filter(Boolean).map((p) => [p.square, p.color + p.type]));
  const ROLE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  function look() {
    b?.destroy?.();
    if (i >= N) { finishTask('train/recall'); const avg = sum / N; const next = avg >= 0.9 ? count + 2 : avg < 0.6 ? Math.max(4, count - 1) : count; S.memory.recall = Math.min(32, next); save(); fill(host, finishCard(`평균 ${Math.round(avg * 100)}% 기억했습니다`, [next > count ? `다음에는 말 ${next}개짜리가 나옵니다.` : next < count ? '다음에는 조금 적게 나옵니다.' : '같은 크기로 한 번 더 갑니다.', bestOf('recall', avg >= 0.9 ? count : 0)], [btn('다시', () => { el.replaceChildren(); el.stop = recall(el); })])); return; }
    const p = list[i], truth = read(p.fen), secs = Math.round(5 + truth.size * 0.9), left = h('div', { class: 'board-col' }), msg = h('p', { class: 'say' }), row = h('div', { class: 'row' });
    fill(host, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'label' }, `${i + 1} / ${N} · 말 ${truth.size}개`), h('h2', {}, '외우세요'), msg, row)));
    b = makeBoard(left, { fen: p.fen, input: false }); let s = secs; say(msg, `${s}초`);
    timer = setInterval(() => { if (--s <= 0) { clearInterval(timer); put(p, truth); } else say(msg, `${s}초`); }, 1000);
    row.append(btn('다 외웠어요', () => { clearInterval(timer); put(p, truth); }, 'primary'));
  }
  function put(p, truth) {
    b.destroy(); const mine = new Map(); let hand = 'wp', done = false;
    const wrap = h('div', { class: 'cg-wrap' }), left = h('div', { class: 'board-col' }, h('div', { class: 'board' }, wrap)), msg = h('p', { class: 'say' }, '말을 고르고 칸을 누르세요. 같은 말을 다시 누르면 지워집니다.'), row = h('div', { class: 'row' });
    const tray = h('div', { class: 'tray', role: 'group', 'aria-label': '놓을 말' });
    const paintTray = () => fill(tray, ...['w', 'b'].flatMap((c) => [...'kqrbnp'].map((t) => h('button', { type: 'button', class: hand === c + t ? 'on' : '', 'aria-pressed': String(hand === c + t), 'aria-label': `${c === 'w' ? '백' : '흑'} ${{ k: '킹', q: '퀸', r: '룩', b: '비숍', n: '나이트', p: '폰' }[t]}`, onclick: () => { hand = c + t; paintTray(); } }, h('piece', { class: `${ROLE[t]} ${c === 'w' ? 'white' : 'black'}` })))));
    fill(host, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'label' }, `${i + 1} / ${N} · 말 ${truth.size}개`), h('h2', {}, '그대로 놓으세요'), tray, msg, row)));
    const cg = Chessground(wrap, { fen: '8/8/8/8/8/8/8/8', movable: { free: false }, drawable: { enabled: false }, animation: { enabled: false }, events: { select: (k) => { cg.selectSquare(null); if (done) return; if (mine.get(k) === hand) mine.delete(k); else mine.set(k, hand); sound('move'); paint(); } } }); b = cg;
    const paint = () => cg.set({ fen: fenOf(mine) });
    paintTray();
    row.append(btn('채점하기', () => {
      done = true; const hit = [...truth].filter(([k, v]) => mine.get(k) === v).length, extra = [...mine].filter(([k, v]) => truth.get(k) !== v).length, score = Math.max(0, hit - extra * 0.5) / truth.size; sum += score; i++;
      cg.set({ fen: p.fen.split(' ')[0] }); cg.setAutoShapes([...truth].map(([k, v]) => ({ orig: k, brush: mine.get(k) === v ? 'green' : 'red' })));
      sound(score > 0.8 ? 'good' : 'bad'); say(msg, `${truth.size}개 가운데 ${hit}개 맞음${extra ? `, 잘못 놓은 말 ${extra}개` : ''}. 빨간 칸이 놓친 말입니다.`, score > 0.8 ? 'good' : 'bad'); const nx = btn('다음', look, 'primary'); fill(row, nx); nx.focus();
    }, 'primary'), btn('모두 지우기', () => { mine.clear(); paint(); }));
  }
  Promise.all(['pawnEndgame', 'rookEndgame', 'minorEndgame', 'mix'].map(loadTheme)).then((all) => {
    if (!live) return; const near = all.flat().map((p) => [Math.abs(p.fen.split(' ')[0].replace(/[^a-z]/gi, '').length - count), p]).sort((a, b2) => a[0] - b2[0]).slice(0, 40).map((x) => x[1]);
    list = pick(near, 1200, N, {}); look();
  }).catch((e) => fill(host, h('p', { class: 'say bad' }, e.message)));
  return () => { live = false; clearInterval(timer); b?.destroy?.(); };
}
export function fenOf(map) {
  const rows = [];
  for (let r = 8; r >= 1; r--) { let s = '', e = 0; for (const f of FILES) { const v = map.get(f + r); if (!v) { e++; continue; } s += (e || '') + (v[0] === 'w' ? v[1].toUpperCase() : v[1]); e = 0; } rows.push(s + (e || '')); }
  return rows.join('/');
}

function replay(el) {
  const host = h('div'); let b;
  el.append(head('명국 외우기', '한 번에 조금씩 늘려 가며 외웁니다. 이유를 함께 외우면 오래 남습니다.'), host);
  const menu = () => { b?.destroy(); b = null; fill(host, h('ul', { class: 'list tall' }, GAMES.map((g) => { const n = g.moves.split(' ').length, k = Math.min(n, S.memory['g_' + g.id] ?? 0); return h('li', { class: k >= n ? 'done' : '' }, h('div', {}, btn(g.name, () => run(g), 'textual'), h('p', { class: 'sub' }, `${g.who}, ${g.year}. ${g.why}`)), h('span', { class: 'sub' }, `${Math.ceil(k / 2)} / ${Math.ceil(n / 2)}수`)); }))); };
  function run(g, quiz = false) {
    b?.destroy(); const sans = g.moves.split(' '), known = S.memory['g_' + g.id] ?? 0, goal = Math.min(sans.length, Math.max(8, known + 6)), left = h('div', { class: 'board-col' });
    const msg = h('p', { class: 'say', 'aria-live': 'polite' }), line = h('p', { class: 'san line' }), row = h('div', { class: 'row' }); let i = 0, miss = 0;
    fill(host, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'label' }, quiz ? '기억으로 두기' : '보며 외우기'), h('h2', {}, g.name), h('p', { class: 'sub' }, `이번 목표: ${Math.ceil(goal / 2)}수까지`), msg, line, row)));
    b = makeBoard(left, { input: quiz });
    const paint = () => fill(line, ...sans.slice(0, quiz ? i : goal).map((s, k) => h('span', { class: k === i - 1 ? 'cur' : k < i ? '' : 'later' }, (k % 2 ? '' : `${k / 2 + 1}.`) + s + ' ')));
    if (!quiz) {
      const goto = (n) => { i = Math.max(0, Math.min(goal, n)); const c = new Chess(); let m; for (const s of sans.slice(0, i)) m = c.move(s); b.set(c.fen(), { last: m && [m.from, m.to] }); if (m) sound(m.captured ? 'take' : 'move'); say(msg, g.notes[i] ?? (i ? '이 수의 뜻을 한마디로 말해 보세요.' : '한 수씩 넘기며 이유와 함께 외우세요.')); paint(); };
      goto(0); row.append(btn('◀ 뒤로', () => goto(i - 1)), btn('앞으로 ▶', () => goto(i + 1), 'on'), btn('외웠어요', () => run(g, true), 'primary'), btn('다른 판', menu)); return;
    }
    const ask = () => { paint(); if (i >= goal) return end(); say(msg, `${Math.floor(i / 2) + 1}수째, ${i % 2 ? '흑' : '백'}의 수를 두세요.`); };
    b.allow('both', (m) => { if (m.san !== sans[i]) { miss++; sound('bad'); say(msg, '다른 수입니다. 화살표를 보고 두세요.', 'bad'); setTimeout(() => { const x = b.chess.move(sans[i]); b.chess.undo(); b.draw([{ orig: x.from, dest: x.to, brush: 'green' }]); }, 0); return false; } i++; setTimeout(ask, 0); return true; });
    row.append(btn('다시 보며 외우기', () => run(g)), btn('다른 판', menu)); ask();
    function end() {
      const ok = miss <= 1; if (ok) S.memory['g_' + g.id] = Math.max(known, goal); save(); finishTask('train/replay'); b.destroy(); b = null;
      fill(host, finishCard(ok ? `${Math.ceil(goal / 2)}수까지 외웠습니다` : `${miss}번 막혔습니다`, [ok ? (goal >= sans.length ? '이 판을 끝까지 외웠습니다.' : '다음에는 세 수를 더 외웁니다.') : '같은 길이로 한 번 더 외워 봅시다.'], [btn(ok ? '이어서 외우기' : '다시', () => run(g)), btn('다른 판', menu)]));
    }
  }
  menu(); return () => b?.destroy();
}

import { S, save, gradeLine, dayKey } from '../store.js';
import { UNITS, LESSONS } from '../../data/lessons.js';
import { OPENINGS, parseLine } from '../../data/openings.js';
import { ENDGAMES } from '../../data/endgames.js';
import { THEMES } from '../../data/themes.js';
import { nextLesson } from '../plan.js';
import { makeBoard, parseArrows, parseMarks } from '../board.js';
import { h, fill, btn, head, link, say, sound, finishTask, finishCard } from '../ui.js';
import { loadTheme, pick, playPuzzle } from '../puzzle.js';
import { playGame } from '../game.js';
import { search } from '../engine.js';

const tabs = (now) => h('nav', { class: 'tabs', 'aria-label': '배우기' }, [['lessons', '수업'], ['openings', '오프닝'], ['endgames', '엔드게임']].map(([k, t]) => h('a', { href: '#/' + k, 'aria-current': k === now ? 'page' : null }, t)));

export function lessons(el) {
  const next = nextLesson(S);
  el.append(tabs('lessons'), head('수업', `${LESSONS.length}개 가운데 ${Object.keys(S.lessons).length}개를 끝냈습니다.`, next && link(`이어서: ${next.title}`, 'lesson/' + next.id, 'btn primary')),
    ...UNITS.map((u, i) => h('section', { class: 'unit' }, h('h2', {}, `${i + 1}단계. ${u.name}`), h('p', { class: 'sub' }, u.goal),
      h('ol', { class: 'list' }, u.lessons.map((l) => h('li', { class: S.lessons[l.id] ? 'done' : l.id === next?.id ? 'now' : '' }, link(l.title, 'lesson/' + l.id), h('span', { class: 'mark' }, S.lessons[l.id] ? '✓' : '')))))));
}

export function lesson(el, [id]) {
  const l = LESSONS.find((x) => x.id === id); if (!l) { location.hash = '#/lessons'; return; }
  let at = 0, board, stop;
  const bar = h('div', { class: 'steps', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': l.steps.length }), body = h('div');
  el.append(head(l.title, l.unitName), bar, body);
  const clean = () => { board?.destroy(); board = null; stop?.stop?.(); stop = null; };
  async function show() {
    clean(); const s = l.steps[at];
    fill(bar, ...l.steps.map((_, i) => h('i', { class: i < at ? 'past' : i === at ? 'cur' : '' }))); bar.setAttribute('aria-valuenow', at + 1);
    const next = btn(at === l.steps.length - 1 ? '수업 끝내기' : '다음', () => { at++; at < l.steps.length ? show() : done(); }, 'primary');
    const prev = at > 0 && btn('이전', () => { at--; show(); });
    if (s.example) {
      const host = h('div'); fill(body, h('p', { class: 'lead' }, s.text), host);
      try {
        const all = await loadTheme(s.example); if (!host.isConnected) return;
        const p = pick(all, Math.max(700, S.rating - 250), 1, S.seen)[0];
        stop = host; await playPuzzle(host, p, { title: `실전 예제: ${THEMES[s.example].name}` });
        S.seen[p.id] = 1; save(); fill(host, h('div', { class: 'row' }, prev, next)); next.focus();
      } catch (e) { fill(host, h('p', { class: 'say bad' }, e.message), h('div', { class: 'row' }, prev, next)); }
      return;
    }
    if (!s.fen) { fill(body, h('p', { class: 'lead reading' }, s.text), h('div', { class: 'row' }, prev, next)); return; }
    const left = h('div', { class: 'board-col' }), msg = h('p', { class: 'say', 'aria-live': 'polite' }), row = h('div', { class: 'row' });
    const side = s.fen.split(' ')[1] === 'w' ? 'white' : 'black';
    fill(body, h('div', { class: 'two' }, left, h('section', { class: 'panel' }, h('p', { class: 'lead' }, s.text), msg, row)));
    board = makeBoard(left, { fen: s.fen, orientation: s.ask ? side : 'white', input: !!s.ask });
    const shapes = [...parseArrows(s.arrows, s.ask ? 'red' : 'green'), ...parseMarks(s.marks)]; board.draw(shapes);
    if (s.ask) {
      row.append(...[prev, btn('힌트', () => say(msg, s.hint))].filter(Boolean));
      say(msg, side === 'white' ? '백이 둘 차례입니다.' : '흑이 둘 차례입니다.');
      board.allow(side, (m) => {
        if (m.san === s.ask || s.ok?.includes(m.san)) { sound('good'); say(msg, s.why, 'good'); setTimeout(() => board?.allow(null), 0); fill(row, ...[prev, next].filter(Boolean)); next.focus(); return true; }
        if (s.near?.includes(m.san)) { say(msg, `${m.san}도 나쁘지 않습니다. 이 수업에서 찾는 수가 하나 더 있습니다.`); setTimeout(() => board?.draw(shapes), 0); return false; }
        sound('bad'); say(msg, `${m.san}은 여기서 찾는 수가 아닙니다. ${s.hint}`.replace(/(\S+)은 여기서/, '$1 수는 여기서'), 'bad'); setTimeout(() => board?.draw(shapes), 0); return false;
      });
    } else if (s.line) {
      const sans = s.line.split(' '); let i = 0; const line = h('p', { class: 'san line' });
      const paint = () => fill(line, ...sans.map((x, k) => h('span', { class: k === i - 1 ? 'cur' : k < i ? '' : 'later' }, x + ' ')));
      const goto = (n) => { i = Math.max(0, Math.min(sans.length, n)); const c = board.chess; c.load(s.fen); let m; for (const x of sans.slice(0, i)) m = c.move(x); board.set(c.fen(), { last: m && [m.from, m.to] }); if (m) sound(m.captured ? 'take' : 'move'); board.draw(i ? [] : shapes); paint(); };
      paint(); msg.replaceWith(line);
      row.append(...[btn('◀ 한 수 뒤로', () => goto(i - 1)), btn('한 수 앞으로 ▶', () => goto(i + 1), 'on'), prev, next].filter(Boolean));
    } else row.append(...[prev, next].filter(Boolean));
  }
  function done() {
    clean(); S.lessons[l.id] = 1; finishTask('lesson/' + l.id); save();
    const extra = [l.theme && l.theme !== 'mix' && link(`${THEMES[l.theme].name} 더 풀기`, `puzzles/${l.theme}/8`, 'btn'), l.drill && link('엔진 상대로 연습', 'endgame/' + l.drill, 'btn')].filter(Boolean);
    fill(body, finishCard(`"${l.title}" 수업을 끝냈습니다`, [l.steps[0].text.split('. ')[0] + '.'], extra));
  }
  show();
  return clean;
}

// ───────── 오프닝
export function openings(el) {
  const today = dayKey();
  el.append(tabs('openings'), head('오프닝', '처음에는 설명을 보며 두고, 그다음에는 기억으로 둡니다. 외운 수순은 며칠 뒤 다시 묻습니다.'),
    ...['white', 'black'].map((side) => h('section', { class: 'unit' }, h('h2', {}, side === 'white' ? '백으로 둘 때' : '흑으로 둘 때'),
      OPENINGS.filter((o) => o.side === side).map((o) => h('article', { class: 'opening' }, h('h3', {}, o.name, ' ', h('span', { class: 'san sub' }, o.first)), h('p', {}, o.idea),
        h('ul', { class: 'list' }, o.lines.map((l) => { const st = S.openings[`${o.id}/${l.id}`]; return h('li', { class: st ? 'done' : '' }, link(l.name, `opening/${o.id}/${l.id}`), h('span', { class: 'sub' }, !st ? '아직 안 배움' : st.due <= today ? '복습할 때' : `${st.due.slice(5).replace('-', '월 ')}일에 복습`)); })))))));
}

export function opening(el, [oid, lid]) {
  const o = OPENINGS.find((x) => x.id === oid), l = o?.lines.find((x) => x.id === lid); if (!l) { location.hash = '#/openings'; return; }
  const key = `${oid}/${lid}`, moves = parseLine(l.moves), left = h('div', { class: 'board-col' });
  const phase = h('p', { class: 'label' }), msg = h('p', { class: 'say', 'aria-live': 'polite' }), note = h('div', { class: 'notes' }), line = h('p', { class: 'san line' }), row = h('div', { class: 'row' });
  const wrap = h('div', { class: 'two' }, left, h('section', { class: 'panel' }, phase, h('p', { class: 'sub' }, o.idea), msg, note, line, row));
  el.append(head(o.name, l.name), wrap);
  const b = makeBoard(left, { orientation: o.side }), start = b.chess.fen();
  let i = 0, quiz = !!S.openings[key], miss = 0, timer, slipped = false;
  const mine = () => (i % 2 === 0) === (o.side === 'white');
  const paint = () => fill(line, ...moves.slice(0, quiz ? i : moves.length).map((m, k) => h('span', { class: k === i - 1 ? 'cur' : k < i ? '' : 'later' }, (k % 2 ? '' : `${k / 2 + 1}.`) + m.san + ' ')));
  function begin() { clearTimeout(timer); i = 0; miss = 0; b.set(start); b.draw([]); note.replaceChildren(); phase.textContent = quiz ? '기억으로 두기' : '설명 보며 두기'; fill(row, btn(quiz ? '설명 보며 다시 배우기' : '바로 외워 보기', () => { quiz = !quiz; begin(); })); step(); }
  function step() {
    paint(); slipped = false;
    if (i >= moves.length) return end();
    if (!mine()) { b.allow(null); say(msg, '상대가 둡니다.'); timer = setTimeout(() => { const m = b.chess.move(moves[i].san); const u = m.lan; b.chess.undo(); b.push(u); i++; step(); }, 550); return; }
    const want = b.chess.move(moves[i].san), shape = [{ orig: want.from, dest: want.to, brush: 'green' }]; b.chess.undo();
    say(msg, quiz ? '다음 수를 기억해서 두세요.' : `${want.san}: ${moves[i].note || '앞 수와 같은 생각으로 이어 갑니다.'}`);
    if (!quiz) b.draw(shape);
    b.allow(o.side, (m) => {
      if (m.san !== want.san) { if (!slipped) miss++; slipped = true; sound('bad'); say(msg, `${m.san}이 아니라 다른 수입니다. ${moves[i].note ? '생각: ' + moves[i].note : '초록 화살표를 보세요.'}`.replace('이 아니라', ' 말고'), 'bad'); setTimeout(() => b.draw(shape), 0); return false; }
      if (moves[i].note) fill(note, h('p', {}, h('b', {}, m.san), ' ', moves[i].note));
      i++; setTimeout(step, 0); return true;
    });
  }
  function end() {
    b.allow(null);
    if (!quiz) { say(msg, '한 번 봤습니다. 이제 화살표 없이 두어 보세요.', 'good'); fill(row, btn('기억으로 두기', () => { quiz = true; begin(); }, 'primary'), btn('한 번 더 보기', begin)); return; }
    const ok = miss <= 1; gradeLine(key, ok);
    if (!ok) { say(msg, `${miss}번 틀렸습니다. 내일 다시 묻겠습니다. 지금 한 번 더 두면 더 잘 남습니다.`, 'bad'); finishTask('opening/' + key); fill(row, btn('다시 두기', begin, 'primary'), btn('설명 보며 다시', () => { quiz = false; begin(); }), link('오늘로', '', 'btn')); return; }
    finishTask('opening/' + key); const end = b.chess.fen(); b.destroy();
    wrap.replaceWith(finishCard('수순을 외웠습니다', [miss ? '한 번 틀렸지만 통과입니다.' : '한 번도 틀리지 않았습니다.', `다음 복습: ${S.openings[key].due}`], [link('이 국면부터 봇과 두기', `play?fen=${encodeURIComponent(end)}&side=${o.side}`, 'btn'), link('다른 수순', 'openings', 'btn')]));
  }
  begin();
  return () => { clearTimeout(timer); b.destroy(); };
}

// ───────── 엔드게임
export function endgames(el) {
  const groups = [...new Set(ENDGAMES.map((e) => e.group))];
  el.append(tabs('endgames'), head('엔드게임', '가장 센 엔진을 상대로 이기거나 비겨 보세요.'),
    ...groups.map((g) => h('section', { class: 'unit' }, h('h2', {}, g), h('ul', { class: 'list' }, ENDGAMES.filter((e) => e.group === g).map((e) => h('li', { class: S.endgames[e.id]?.won ? 'done' : '' }, link(e.name, 'endgame/' + e.id), h('span', { class: 'sub' }, e.goal === 'win' ? '이기기' : '비기기'), h('span', { class: 'mark' }, S.endgames[e.id]?.won ? '✓' : '')))))));
}
export function endgame(el, [id]) {
  const e = ENDGAMES.find((x) => x.id === id); if (!e) { location.hash = '#/endgames'; return; }
  const host = h('div'); el.append(head(e.name, e.goal === 'win' ? `목표: ${e.side === 'white' ? '백' : '흑'}으로 메이트까지 이기기` : `목표: ${e.side === 'white' ? '백' : '흑'}으로 비기기 (25수를 버텨도 성공)`), host);
  let g;
  const run = () => { g?.stop(); g = playGame(host, { fen: e.fen, side: e.side, title: e.name, sub: e.tip, goal: e.goal, hold: e.goal === 'draw' ? 25 : 0,
    reply: async (fen, signal) => (await search(fen, { limit: 'depth 16', signal })).best,
    onEnd: (r) => {
      const ok = e.goal === 'win' ? r.result === 'win' : r.result !== 'loss';
      const st = S.endgames[e.id] ??= { won: 0, tries: 0 }; st.tries++; if (ok) st.won++; st.at = Date.now(); save();
      if (ok || st.tries >= 3) finishTask('endgame/' + e.id);
      host.append(ok ? finishCard('성공했습니다', [r.reason], [btn('한 번 더', run), link('다른 엔드게임', 'endgames', 'btn')])
        : h('section', { class: 'finish' }, h('h2', {}, '아직입니다'), h('p', {}, `${r.reason} ${e.tip}`), h('div', { class: 'row' }, btn('다시 하기', run, 'primary'), link('분석판에서 보기', 'analysis?fen=' + encodeURIComponent(e.fen), 'btn'), link('다음에 하기', '', 'btn'))));
      host.lastChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } }); };
  run();
  return () => g?.stop();
}

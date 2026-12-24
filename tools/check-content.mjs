// 수업·오프닝·엔드게임·명국의 모든 수를 규칙과 엔진으로 검사한다. 엔진 4개로 나눠 돌린다.
import { Chess } from 'chess.js';
import { LESSONS } from '../site/data/lessons.js';
import { OPENINGS, parseLine } from '../site/data/openings.js';
import { ENDGAMES } from '../site/data/endgames.js';
import { GAMES } from '../site/data/games.js';
import { THEMES } from '../site/data/themes.js';
import { startEngine } from './uci.mjs';

let bad = 0;
const fail = (...a) => { bad++; console.log('✗', ...a); };
const sanOf = (fen, uci) => new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
const play = (c, san, where) => { try { return c.move(san, { strict: true }); } catch { fail(where, '못 두는 수', san, c.fen()); return null; } };
const table = async (fen) => (await fetch('https://tablebase.lichess.ovh/standard?fen=' + fen.replaceAll(' ', '_'))).json();
const jobs = [];

for (const l of LESSONS) {
  if (l.theme && !THEMES[l.theme]) fail(l.id, '없는 주제', l.theme);
  if (l.drill && !ENDGAMES.some((e) => e.id === l.drill)) fail(l.id, '없는 연습', l.drill);
  l.steps.forEach((s, i) => {
    const at = `${l.id}#${i + 1}`;
    if (s.example && !THEMES[s.example]) fail(at, '없는 주제', s.example);
    if (!s.fen) return;
    if (s.line) { const c = new Chess(s.fen); for (const san of s.line.split(' ')) if (!play(c, san, at)) break; }
    if (!s.ask) return;
    const okset = [s.ask, ...(s.ok ?? []), ...(s.near ?? [])];
    for (const san of okset) play(new Chess(s.fen), san, at);
    jobs.push(async (eng) => {
      if (s.tb) {
        const best = (await table(s.fen)).category, c = new Chess(s.fen); c.move(s.ask);
        const after = (await table(c.fen())).category;
        if (best !== { win: 'loss', draw: 'draw', loss: 'win' }[after]) fail(at, '엔드게임 표', best, after);
        return;
      }
      const top = (await eng.go(s.fen, 'depth 17')).map((r) => ({ san: sanOf(s.fen, r.pv[0]), cp: r.cp }));
      const mine = top.find((t) => t.san === s.ask);
      if (!mine || top[0].cp - mine.cp > 60) return fail(at, '최선이 아님', s.ask, JSON.stringify(top));
      // 정답만큼 좋은 다른 수는 ok/near 에 적어야 억울한 오답이 없다
      const rivals = top.filter((t) => !okset.includes(t.san) && (mine.cp > 9000 ? t.cp >= mine.cp : mine.cp - t.cp < 25));
      if (rivals.length) fail(at, '같이 좋은 수', s.ask, mine.cp, JSON.stringify(rivals));
    });
  });
}
for (const o of OPENINGS) for (const l of o.lines) jobs.push(async (eng) => {
  const c = new Chess();
  for (const { san } of parseLine(l.moves)) {
    const fen = c.fen(), mover = c.turn() === 'w' ? 'white' : 'black';
    if (!play(c, san, `${o.id}/${l.id}`)) break;
    if (mover !== o.side) continue;
    const [best] = await eng.go(fen, 'depth 12'), [after] = await eng.go(c.fen(), 'depth 12');
    const loss = best.cp + after.cp;
    if (loss > 70 || -after.cp < -90) fail(`${o.id}/${l.id}`, san, '손해', loss, '평가', -after.cp, '최선', sanOf(fen, best.pv[0]));
  }
});
for (const e of ENDGAMES) jobs.push(async (eng) => {
  const c = new Chess(e.fen), pieces = c.board().flat().filter(Boolean).length, mine = c.turn() === e.side[0];
  if (!mine && e.id !== 'outside') fail(e.id, '차례');
  let verdict;
  if (pieces <= 7) {
    const { category, error } = await table(e.fen).catch(() => ({ error: '잘못된 국면' }));
    if (error) return fail(e.id, error);
    verdict = category === 'draw' ? 'draw' : (category === 'win') === mine ? 'win' : 'loss';
  } else {
    const cp = (await eng.go(e.fen, 'depth 20'))[0].cp * (mine ? 1 : -1);
    verdict = cp > 250 ? 'win' : `평가 ${cp}`;
  }
  if (verdict !== e.goal) fail(e.id, '목표', e.goal, '실제', verdict);
});
for (const g of GAMES) {
  const c = new Chess(), ms = g.moves.split(' ');
  for (const san of ms) if (!play(c, san, g.id)) break;
  if (!c.isCheckmate()) fail(g.id, '메이트로 안 끝남');
  console.log(g.id, ms.length, Object.keys(g.notes).map((n) => `${n}:${ms[n - 1]}`).join(' '));
}
await Promise.all(Array.from({ length: 4 }, async () => {
  const eng = startEngine({ multipv: 4 });
  while (jobs.length) await jobs.shift()(eng).catch((e) => fail('오류', e.message));
  eng.quit();
}));
console.log(bad ? `${bad}건 문제` : '내용 검사 통과');
process.exit(bad ? 1 : 0);

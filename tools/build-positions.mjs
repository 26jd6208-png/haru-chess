// 퍼즐이 끝난 국면을 엔진으로 재서 '이점 살리기'와 '불리한 국면 버티기' 시작 국면을 고른다
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { startEngine } from './uci.mjs';
const pool = ['advantage', 'fork', 'pin', 'hangingPiece', 'opening'].flatMap((k) => JSON.parse(readFileSync(`site/data/p/${k}.json`))).filter((p) => p[3] < 1500);
const jobs = [];
for (const [id, fen, moves] of pool) {
  const c = new Chess(fen), hero = c.turn() === 'w' ? 'b' : 'w';
  for (const m of moves.split(' ')) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
  const big = c.board().flat().filter((p) => p && !'pk'.includes(p.type)).length;
  if (c.isGameOver() || c.isCheck() || big < 7) continue;
  jobs.push({ id, fen: c.fen(), hero, turn: c.turn() });
}
jobs.sort((a, b) => (a.id < b.id ? -1 : 1)); jobs.length = Math.min(jobs.length, 260);
const convert = [], hold = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  const e = startEngine();
  while (jobs.length) {
    const j = jobs.shift(), r = (await e.go(j.fen, 'depth 14'))[0];
    if (r.mate !== null) continue;
    const cp = r.cp * (j.turn === j.hero ? 1 : -1);
    if (cp >= 280 && cp <= 550) convert.push({ id: j.id, fen: j.fen, side: j.hero, cp });
    if (cp >= 130 && cp <= 260) hold.push({ id: j.id, fen: j.fen, side: j.hero === 'w' ? 'b' : 'w', cp: -cp });
  }
  e.quit();
}));
const by = (a, b) => Math.abs(a.cp) - Math.abs(b.cp);
// 버티기는 덜 나쁜 것부터, 살리기는 많이 유리한 것부터 = 쉬운 순서
const out = { convert: convert.sort(by).reverse().slice(0, 30), hold: hold.sort(by).slice(0, 30) };
writeFileSync('site/data/positions.json', JSON.stringify(out, null, 0));
console.log(convert.length, hold.length);

// 안전 확인 문제: 실전에서 나온 나쁜 수(퍼즐의 첫 수)와 같은 국면의 안전한 수를 엔진으로 짝짓는다 → site/data/safe.json
// 한 줄: [번호, FEN, 위험한 수, 벌주는 수순, 안전한 수, 그 응수, 난이도, 물을 쪽(1 위험, 0 안전)]
// `--ask` 를 붙이면 엔진은 돌리지 않고 물을 쪽만 다시 정한다(약 1초). 전체는 약 2분.
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { startEngine } from './uci.mjs';
import { winPct } from '../site/js/review.js';
const KEEP = 80, LO = 600, STEP = 200, CELLS = 6, lines = {}, cells = Array.from({ length: CELLS }, () => []), out = cells.map(() => []);
for (const k of ['hangingPiece', 'fork', 'pin', 'skewer', 'mateIn1', 'mateIn2', 'discoveredAttack', 'backRankMate', 'trappedPiece', 'advantage', 'crushing']) for (const p of JSON.parse(readFileSync(`site/data/p/${k}.json`))) { cells[Math.floor((p[3] - LO) / STEP)]?.push(p); lines[p[0]] = p[2].split(' ').slice(1).join(' '); }
const mix = (id) => [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);   // 늘 같은 순서로 섞는다
cells.forEach((c) => c.sort((a, b) => mix(a[0]) - mix(b[0])));
const step = (fen, u) => { const c = new Chess(fen), m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return { fen: c.fen(), over: c.isGameOver(), m }; };
if (!process.argv.includes('--ask')) await Promise.all(Array.from({ length: 4 }, async () => {
  const many = startEngine({ multipv: 6 }), one = startEngine();
  for (;;) {
    const b = cells.findIndex((c, i) => c.length && out[i].length < KEEP); if (b < 0) break;
    const [id, fen, moves, rating] = cells[b].shift(), [bad, reply] = moves.split(' '), top = await many.go(fen, 'depth 11'), best = winPct(top[0].cp);
    if (top.length < 4 || best < 30 || best > 92) continue;                                // 이미 끝난 판은 배울 것이 없다
    const hurt = (await one.go(step(fen, bad).fen, 'depth 12'))[0]; if (best - winPct(-hurt.cp) < 18) continue;
    const good = top.filter((l) => l.pv[0] !== bad && best - winPct(l.cp) < 4), takes = step(fen, bad).m.captured;
    // 잡는 수냐 아니냐로 답이 드러나지 않게, 나쁜 수와 닮은 것을 먼저
    good.sort((x, y) => (!!step(fen, y.pv[0]).m.captured === !!takes) - (!!step(fen, x.pv[0]).m.captured === !!takes));
    for (const l of good.slice(0, 2)) {
      const s = step(fen, l.pv[0]); if (s.over) continue;
      const r = (await one.go(s.fen, 'depth 13'))[0]; if (best - winPct(-r.cp) > 6) continue;
      if (out[b].length < KEEP) out[b].push([id, fen, bad, reply, l.pv[0], r.pv[0], rating]); break;
    }
  }
  many.quit(); one.quit();
}));
if (process.argv.includes('--ask')) for (const x of JSON.parse(readFileSync('site/data/safe.json'))) out[Math.floor((x[6] - LO) / STEP)].push(x.slice(0, 7));
// 위험한 수에 잡는 수가 많아서 그대로 내면 "잡으면 위험"으로 찍어도 맞는다. 물은 수 가운데 잡는 수의 비율을 양쪽이 같게 고른다.
const takes = (x, i) => !!step(x[1], x[i]).m.captured;
for (const o of out) {
  o.sort((a, b) => mix(a[0]) - mix(b[0])); const half = o.length / 2, kind = (a, b) => o.filter((x) => takes(x, 2) === a && takes(x, 4) === b);
  const both = kind(true, true), risky = kind(true, false), calm = kind(false, true), none = kind(false, false), want = Math.round((both.length + calm.length) / 2);
  const caps = [...both.slice(0, Math.ceil(both.length / 2)), ...risky].slice(0, want), ask = new Set([...caps, ...none].slice(0, half));
  for (const x of o) { x[3] = lines[x[0]]; x[7] = ask.has(x) ? 1 : 0; }
}
const rows = out.flat().sort((a, b) => a[6] - b[6] || (a[0] < b[0] ? -1 : 1));
writeFileSync('site/data/safe.json', '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
const share = (v) => { const xs = rows.filter((x) => x[7] === v); return `${xs.length}개 가운데 잡는 수 ${xs.filter((x) => takes(x, v ? 2 : 4)).length}개`; };
console.log(out.map((o) => o.length).join(' '), '· 위험:', share(1), '· 안전:', share(0));

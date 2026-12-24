// raw/puzzles.csv.zst (Lichess 공개 퍼즐, CC0) → site/data/p/<주제>.json
// 한 줄: [번호, FEN, 수순(첫 수는 상대), 난이도]
import { mkdirSync, openSync, readSync, fstatSync, writeFileSync } from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';
import { THEMES } from '../site/data/themes.js';

const LO = 600, STEP = 200, BUCKETS = 8, KEEP = 400;
const PER = [40, 40, 40, 40, 40, 30, 20, 15];
const wanted = Object.entries(THEMES).map(([key, t]) => ({ key, tags: t.tags, not: t.not ?? [], min: t.minPlays ?? 800, keep: KEEP * (key === 'mix' ? 8 : 1), cells: Array.from({ length: BUCKETS }, () => []) }));
const top = (cell, keep) => cell.sort((a, b) => b.plays - a.plays).splice(keep);

// pzstd 형식: [12바이트 머리(뒤 4바이트가 토막 길이)][토막] 이 되풀이된다. 줄은 토막 경계에서 잘릴 수 있다.
function* readLines(file) {
  const fd = openSync(file), size = fstatSync(fd).size, head = Buffer.alloc(12);
  let rest = '';
  for (let pos = 0; pos < size;) {
    readSync(fd, head, 0, 12, pos);
    const len = head.readUInt32LE(8), chunk = Buffer.alloc(len);
    readSync(fd, chunk, 0, len, pos + 12); pos += 12 + len;
    const rows = (rest + zstdDecompressSync(chunk).toString('latin1')).split('\n');
    rest = rows.pop(); yield* rows;
  }
  if (rest) yield rest;
}
const lines = readLines('raw/puzzles.csv.zst');
let seen = 0;
for (const line of lines) {
  const [id, fen, moves, rating, dev, pop, plays, themes] = line.split(',');
  seen++;
  if (+dev > 85 || +pop < 92 || +plays < 60) continue;
  const b = Math.floor((+rating - LO) / STEP);
  if (!(b >= 0 && b < BUCKETS)) continue;
  const tags = new Set(themes.split(' '));
  for (const w of wanted) {
    if (+plays < w.min) continue;
    if (w.tags.length && !w.tags.some((t) => tags.has(t))) continue;
    if (w.not.some((t) => tags.has(t))) continue;
    const cell = w.cells[b];
    cell.push({ id, fen, moves, rating: +rating, plays: +plays });
    if (cell.length > w.keep * 3) top(cell, w.keep);
  }
}
mkdirSync('site/data/p', { recursive: true });
// 후보가 적은 주제부터 골라서 주제끼리 문제가 겹치지 않게 한다
const used = new Set();
const size = (w) => w.cells.reduce((n, c) => n + c.length, 0);
let total = 0;
for (const w of wanted.sort((a, b) => size(a) - size(b))) {
  const out = [];
  w.cells.forEach((cell, b) => {
    top(cell, w.keep);
    const pick = cell.filter((p) => !used.has(p.id)).slice(0, PER[b] * (THEMES[w.key].many ?? 1));
    for (const p of pick) { used.add(p.id); out.push([p.id, p.fen, p.moves, p.rating]); }
  });
  out.sort((a, b) => a[3] - b[3]);
  writeFileSync(`site/data/p/${w.key}.json`, '[\n' + out.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
  total += out.length;
  console.log(w.key.padEnd(18), out.length);
}
console.log({ seen, total });

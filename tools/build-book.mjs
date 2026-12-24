// raw/eco_*.tsv (lichess-org/chess-openings, CC0) → site/data/book.json  { "말 배치+차례": "이름" }
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { OPENINGS, parseLine } from '../site/data/openings.js';
const book = {}, key = (c) => c.fen().split(' ').slice(0, 2).join(' ');
const rows = 'abcde'.split('').flatMap((x) => readFileSync(`raw/eco_${x}.tsv`, 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t')));
for (const [, name, pgn] of rows) {
  const c = new Chess();
  for (const san of pgn.replace(/\d+\.+/g, ' ').trim().split(/\s+/)) { c.move(san); book[key(c)] ??= ''; }
  book[key(c)] = name;
}
for (const o of OPENINGS) for (const l of o.lines) { const c = new Chess(); for (const { san } of parseLine(l.moves)) { c.move(san); book[key(c)] ??= ''; } }
writeFileSync('site/data/book.json', JSON.stringify(book));
console.log(Object.keys(book).length, '국면');

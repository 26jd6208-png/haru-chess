import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { THEMES } from '../site/data/themes.js';
import { cannotBe, question, tacticOf } from '../site/js/tactics.js';
const read = (f) => JSON.parse(readFileSync(new URL(`../site/data/${f}.json`, import.meta.url)));

test('전술 이름 묻기: 자료에 적힌 전술을 아니라고 하지 않고, 보기에는 답이 하나뿐이다', () => {
  const bad = {}, asked = {};
  for (const k of Object.keys(THEMES).filter(tacticOf)) {
    const ps = read('p/' + k).map(([id, fen, moves]) => ({ id, fen, moves }));
    bad[k] = ps.filter((p) => cannotBe(p).includes(tacticOf(k))).length / ps.length;
    asked[k] = ps.filter((p) => question(p, k)).length / ps.length;
    const q = ps.map((p) => question(p, k)).find(Boolean); assert.equal(q.options.filter((o) => o === q.right).length, 1); assert.equal(new Set(q.options).size, q.options.length);
  }
  console.log('틀린 부정', JSON.stringify(bad), '물을 수 있음', JSON.stringify(asked));
  for (const [k, v] of Object.entries(bad)) assert.ok(v < 0.02, `${k} ${v}`);
  assert.equal(question({ fen: new Chess().fen(), moves: 'e2e4 e7e5' }, 'advantage'), null);
});

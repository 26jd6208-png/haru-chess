import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { THEMES } from '../site/data/themes.js';

const read = (k) => JSON.parse(readFileSync(new URL(`../site/data/p/${k}.json`, import.meta.url)));
test('모든 퍼즐의 수순이 규칙에 맞고, 1수 메이트는 메이트로 끝난다', () => {
  const ids = new Set();
  for (const k of Object.keys(THEMES)) {
    const ps = read(k);
    assert.ok(ps.length >= 150, `${k} ${ps.length}개뿐`);
    for (const [id, fen, moves, rating] of ps) {
      assert.ok(!ids.has(id), `${id} 겹침`); ids.add(id);
      assert.ok(rating >= 600 && rating < 2200);
      const c = new Chess(fen), ms = moves.split(' ');
      assert.equal(ms.length % 2, 0, id);
      for (const m of ms) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      if (k.startsWith('mateIn')) { assert.ok(c.isCheckmate(), id); assert.equal(ms.length, 2 * +k.at(-1), id); }
    }
  }
});

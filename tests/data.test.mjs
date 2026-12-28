import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../site/vendor/chess.js';
import { THEMES } from '../site/data/themes.js';

const read = (k) => JSON.parse(readFileSync(new URL(`../site/data/p/${k}.json`, import.meta.url)));
test('안전 확인: 수가 규칙에 맞고, 잡는 수인지 보고 찍어서는 못 맞힌다', () => {
  const rows = JSON.parse(readFileSync(new URL('../site/data/safe.json', import.meta.url))), ids = new Set(), n = { 0: [0, 0], 1: [0, 0] };
  assert.ok(rows.length >= 400);
  for (const [id, fen, bad, line, good, calm, rating, risky] of rows) {
    assert.ok(!ids.has(id)); ids.add(id); assert.notEqual(bad, good); assert.ok(rating >= 600 && rating < 1800);
    const go = (a, ...rest) => { const c = new Chess(fen), mv = (u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }), m = mv(a); rest.forEach(mv); return m; };
    const x = [go(good, calm), go(bad, ...line.split(' '))][risky]; n[risky][0]++; n[risky][1] += x.captured ? 1 : 0;
  }
  const rate = (v) => v[1] / v[0]; assert.ok(Math.abs(n[0][0] - n[1][0]) <= 6); assert.ok(Math.abs(rate(n[0]) - rate(n[1])) < 0.08, JSON.stringify(n));
});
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

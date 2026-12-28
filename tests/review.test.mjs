import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewGame, exchange, describe, hanging, josa, ro, moveAccuracy, winPct, MARKS, slips, takeaways, myBad } from '../site/js/review.js';
import { Chess } from '../site/vendor/chess.js';

const book = JSON.parse(readFileSync(new URL('../site/data/book.json', import.meta.url)));
const load = (n) => JSON.parse(readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url)));
const run = (n) => { const f = load(n); return reviewGame(new Chess().fen(), f.sans, f.evals, book); };

test('오페라 게임: 유명한 희생 두 번이 묘수로, 되잡기는 되잡기로 설명된다', () => {
  const r = run('opera'), at = (n) => r.moves[n - 1];
  assert.equal(at(25).san, 'Rxd7'); assert.equal(at(25).mark, 'brilliant');
  assert.equal(at(31).san, 'Qb8+'); assert.equal(at(31).mark, 'brilliant');
  assert.equal(at(32).mark, 'forced');
  assert.equal(at(33).mark, 'best'); assert.match(at(33).text, /체크메이트/);
  assert.equal(at(1).mark, 'book');
  assert.match(at(9).text, /되잡습니다/); assert.doesNotMatch(at(9).text, /지켜지지 않은 f3/);
  assert.ok(r.summary.w.accuracy > r.summary.b.accuracy);
  assert.match(r.end, /백이 이겼습니다/);
});
test('덫에 걸린 판: 큰 실수와 메이트 허용을 잡아낸다', () => {
  const r = run('club');
  assert.equal(r.moves[8].san, 'Nxf7'); assert.equal(r.moves[8].mark, 'blunder');
  assert.match(r.moves[6].text, /포크/);
  assert.match(r.moves[12].text, /Nf3# 한 수에 메이트/);
  for (const m of r.moves) { assert.ok(m.text.length > 5, m.san); assert.doesNotMatch(m.text, /undefined|NaN|null|\.\.|  /, m.text); assert.ok(MARKS[m.mark]); }
});
test('한 칸 교환 계산', () => {
  assert.equal(exchange('4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'd5'), 1);            // 공짜 폰
  assert.equal(exchange('4k3/8/4p3/3p4/8/8/8/3RK3 w - - 0 1', 'd5'), 0);          // 폰이 지킴
  assert.equal(exchange('4k3/8/4p3/3q4/8/8/8/3RK3 w - - 0 1', 'd5'), 4);          // 룩 주고 퀸
  assert.deepEqual(hanging('4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'b').map((p) => p.square), ['d5']);
});
test('포크와 디스커버드 체크를 말로 알아본다', () => {
  assert.match(describe('r3k3/pp3ppp/8/3N4/8/8/PPP2PPP/6K1 w q - 0 1', 'Nc7+').join(), /포크/);
  assert.match(describe('rnbqkb1r/pppp1ppp/5n2/4N3/8/8/PPPPQPPP/RNB1KB1R w KQkq - 3 5', 'Nc6+').join(), /디스커버드/);
});
test('조사와 정확도', () => {
  assert.equal(josa('룩', '을', '를'), '룩을'); assert.equal(josa('나이트', '을', '를'), '나이트를');
  assert.equal(josa('Qb3', '이', '가'), 'Qb3이'); assert.equal(josa('Nf5+', '이', '가'), 'Nf5+가');
  assert.equal(ro('Rd8'), 'Rd8로'); assert.equal(ro('Qb3+'), 'Qb3+으로');
  assert.ok(moveAccuracy(0) > 99); assert.equal(moveAccuracy(100), 0); assert.equal(winPct(0), 50);
});
test('내 실수 세기: 큰 실수 수와 종류, 배울 점이 서로 맞는다', () => {
  const r = run('club'), s = slips(r, 'w'); assert.equal(s.big, r.moves.filter((m) => m.side === 'w' && m.mark === 'blunder').length); assert.equal(s.big, 1);   // Nxf7
  assert.equal(s.bad, myBad(r, 'w').length); assert.equal(s.th.open, 2); assert.ok(s.th.safe >= 1);
  assert.equal(takeaways(r, 'w').length, Math.min(3, Object.keys(s.th).length)); assert.deepEqual(slips({ moves: [] }, 'w'), { big: 0, bad: 0, th: {} });
});

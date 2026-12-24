import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const store = await import('../site/js/store.js');
const { makePlan, previewPlan, todayPlan } = await import('../site/js/plan.js');
const { LESSONS } = await import('../site/data/lessons.js');
const { pickHuman, BOTS } = await import('../site/js/engine.js').catch(() => ({}));
const { pick } = await import('../site/js/puzzle.js').catch(() => ({}));

const at = (day, over = {}) => makePlan({ ...store.fresh(), ...over }, day);
test('하루 과제: 시간에 맞고, 중복이 없고, 같은 날은 늘 같다', () => {
  let day = '2026-12-24'; const kinds = new Set();
  for (let i = 0; i < 70; i++, day = store.addDays(day, 1)) for (const minutes of [15, 30, 60]) {
    const p = at(day, { minutes }), sum = p.tasks.reduce((a, t) => a + t.min, 0);
    assert.ok(sum >= minutes * 0.6 && sum <= minutes * 1.3, `${day} ${minutes}분인데 ${sum}분`);
    assert.equal(new Set(p.tasks.map((t) => t.go)).size, p.tasks.length, day);
    assert.deepEqual(p, at(day, { minutes })); p.tasks.forEach((t) => kinds.add(t.kind));
  }
  for (const k of ['lesson', 'puzzles', 'opening', 'endgame', 'bot', 'convert', 'hold', 'visual', 'recall', 'squares', 'replay', 'blind']) assert.ok(kinds.has(k), k + ' 이 한 번도 안 나옴');
});
test('수업을 다 끝내도 과제가 만들어지고, 내일 예고는 다음 수업을 보여 준다', () => {
  const lessons = Object.fromEntries(LESSONS.map((l) => [l.id, 1]));
  assert.ok(at('2026-12-24', { lessons }).tasks.length >= 3);
  const s = store.fresh(); todayPlan(s, '2026-12-24');
  assert.equal(previewPlan(s, '2026-12-25').tasks.find((t) => t.kind === 'lesson').id, LESSONS[1].id);
  s.plan.tasks[0].done = true; assert.equal(todayPlan(s, '2026-12-24').tasks[0].done, true); assert.equal(todayPlan(s, '2026-12-25').tasks[0].done, false);
});
test('틀린 문제: 1, 3, 7, 16, 35일 뒤에 나오고 끝까지 맞히면 빠진다', () => {
  store.replaceState(store.fresh()); let day = '2027-02-26';
  store.addReview({ id: 'x', kind: 'puzzle' }, day); const gaps = [];
  while (store.S.review.length) { const due = store.S.review[0].due; let n = 0; while (day < due) { day = store.addDays(day, 1); n++; } gaps.push(n); assert.equal(store.dueReviews(store.S, day).length, 1); store.gradeReview('x', true, day); }
  assert.deepEqual(gaps, [1, 3, 7, 16, 35]);
  store.addReview({ id: 'y' }, day); store.gradeReview('y', true, day); store.gradeReview('y', false, day);
  assert.equal(store.S.review[0].step, 0); assert.equal(store.S.review[0].due, store.addDays(day, 1));
});
test('실력 점수와 연속 일수, 백업 검사', () => {
  assert.ok(store.rate(1000, 1000, true, 0) > store.rate(1000, 1000, true, 100)); assert.ok(store.rate(1000, 1400, false, 100) >= 998); assert.equal(store.rate(400, 600, false, 0), 400);
  assert.equal(store.streak({ days: { '2026-12-31': 1, '2027-01-01': 2 } }, '2027-01-02'), 2); assert.equal(store.streak({ days: { '2026-12-30': 1 } }, '2027-01-01'), 0);
  assert.throws(() => store.parseState('{"a":1}')); assert.throws(() => store.parseState('null'));
  assert.equal(store.parseState(JSON.stringify({ ...store.fresh(), rating: 1234 })).rating, 1234);
});
test('봇: 약할수록 나쁜 수를 자주 둔다', () => {
  const lines = [100, 80, 20, -150, -400].map((cp, i) => ({ cp, pv: ['m' + i] })), avg = (b) => { let s = 0; for (let i = 0; i < 4000; i++) s += lines[+pickHuman(lines, b)[1]].cp; return s / 4000; };
  const v = BOTS.filter((b) => b.noise).map(avg); for (let i = 1; i < v.length; i++) assert.ok(v[i] > v[i - 1], v.join(' '));
});

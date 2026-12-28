import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const store = await import('../site/js/store.js');
const { makePlan, previewPlan, todayPlan, mixThemes, slipsOf, isGameDay } = await import('../site/js/plan.js');
const { LESSONS } = await import('../site/data/lessons.js');
const { pickHuman, BOTS } = await import('../site/js/engine.js').catch(() => ({}));
const { pick } = await import('../site/js/puzzle.js').catch(() => ({}));

const at = (day, over = {}) => makePlan({ ...store.fresh(), ...over }, day);
test('하루 과제: 시간에 맞고, 중복이 없고, 같은 날은 늘 같다', () => {
  let day = '2026-12-24'; const kinds = new Set();
  const lessons = { threat: 1 };
  for (let i = 0; i < 70; i++, day = store.addDays(day, 1)) for (const minutes of [15, 30, 60]) {
    const p = at(day, { minutes, lessons }), sum = p.tasks.reduce((a, t) => a + t.min, 0);
    assert.ok(sum >= minutes * 0.6 && sum <= minutes * 1.3, `${day} ${minutes}분인데 ${sum}분`);
    assert.equal(new Set(p.tasks.map((t) => t.go)).size, p.tasks.length, day);
    assert.deepEqual(p, at(day, { minutes, lessons })); p.tasks.forEach((t) => kinds.add(t.kind));
  }
  for (const k of ['lesson', 'puzzles', 'opening', 'endgame', 'bot', 'convert', 'hold', 'visual', 'recall', 'squares', 'replay', 'blind', 'safe', 'mine']) assert.ok(kinds.has(k), k + ' 이 한 번도 안 나옴');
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
test('일주일: 대국 3일, 공부 4일, 머리 훈련 2번, 복습이 쌓여도 30분을 크게 넘지 않는다', () => {
  const lessons = { threat: 1 }, review = Array.from({ length: 30 }, (_, i) => ({ id: 'r' + i, due: '2026-01-01' })); let day = '2026-12-28', bot = 0, head = 0, mix = 0;
  for (let i = 0; i < 7; i++, day = store.addDays(day, 1)) {
    const p = at(day, { lessons, review }), kinds = p.tasks.map((t) => t.kind), sum = p.tasks.reduce((a, t) => a + t.min, 0);
    assert.equal(kinds.includes('bot'), isGameDay({ lessons }, day)); assert.equal(kinds.includes('mine'), kinds.includes('bot')); assert.ok(kinds.includes('safe')); assert.ok(sum <= 39, `${day} ${sum}분`);
    bot += kinds.includes('bot'); head += kinds.some((k) => ['visual', 'recall', 'squares', 'replay', 'blind'].includes(k)); mix += p.tasks.some((t) => t.go.startsWith('puzzles/learned/'));
  }
  assert.deepEqual([bot, head, mix], [3, 2, 4]); assert.equal(isGameDay({ lessons: {} }, '2026-12-29'), false);
});
test('섞어 풀기: 새 주제만 이름을 알려 주고, 배운 주제만 나오고, 내 판의 실수를 더 낸다', () => {
  const s = { ...store.fresh(), lessons: { threat: 1, loose: 1, count: 1, mate1: 1, defend: 1, fork: 1, pin: 1 } }, ok = new Set(['defensiveMove', 'hangingPiece', 'mateIn1', 'fork', 'pin']);
  for (let i = 0; i < 200; i++) { const m = mixThemes(s, 8); assert.equal(m.length, 8); assert.deepEqual(m.slice(0, 2), [{ theme: 'pin', named: true }, { theme: 'pin', named: true }]); m.slice(2).forEach((x, k) => { assert.ok(ok.has(x.theme) && !x.named); assert.notEqual(x.theme, m[k + 1].theme); }); }
  assert.ok(mixThemes({ ...s, themes: { pin: [5, 3] } }, 8).every((x) => !x.named));
  assert.equal(new Set(Array.from({ length: 50 }, () => mixThemes(store.fresh(), 8)).flat().map((x) => x.theme)).size, 4);
  const count = (x) => Array.from({ length: 1500 }, () => mixThemes(x, 8)).flat().filter((m) => m.theme === 'fork').length, game = (n) => ({ slip: { big: 1, bad: n, th: { fork: n, safe: 1 } } });
  const slipped = { ...s, games: [game(2), game(1)] }; assert.deepEqual(slipsOf(slipped), [['fork', 3], ['safe', 2]]); assert.ok(count(slipped) > count(s) * 1.3);
  assert.match(at('2026-12-28', slipped).tasks.find((t) => t.kind === 'puzzles').sub, /포크/);
});

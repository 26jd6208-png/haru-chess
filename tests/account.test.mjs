import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../server/api.mjs';
import { openDb } from '../server/dev-db.mjs';
import { derive, lock, unlock, checkNick, checkPassword } from '../site/js/crypt.js';
import { merge } from '../site/js/merge.js';
globalThis.localStorage ??= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const { fresh } = await import('../site/js/store.js');

const O = 'https://site.test', T0 = 1_800_000_000_000;
const server = () => { const db = openDb(); return { db, go: async (path, body, { ip = '1.1.1.1', now = T0, origin = O } = {}) => { const r = await handle(new Request('https://api.test/' + path, { method: 'POST', headers: { origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }), db, { origins: [O], ip, now }); return { s: r.status, cors: r.headers.get('access-control-allow-origin'), ...await r.json() }; } }; };
const A = { id: 'a'.repeat(64), token: '1'.repeat(64) }, D = '1.QUJD', E = '1.REVG';

test('가입, 불러오기, 저장, 삭제', async () => {
  const { go } = server();
  assert.equal((await go('signup', { ...A, data: D })).rev, 1);
  assert.equal((await go('signup', { ...A, token: '2'.repeat(64), data: E })).error, 'taken');
  assert.deepEqual([(await go('load', A)).data, (await go('load', { ...A, rev: 1 })).data], [D, undefined]);
  assert.equal((await go('save', { ...A, rev: 1, data: E })).rev, 2);
  const late = await go('save', { ...A, rev: 1, data: D }); assert.equal(late.s, 409); assert.equal(late.rev, 2); assert.equal(late.data, E);
  assert.equal((await go('delete', { ...A, token: '2'.repeat(64) })).s, 401); assert.equal((await go('load', A)).data, E);
  assert.equal((await go('delete', A)).s, 200); assert.equal((await go('load', A)).s, 401);
});
test('비밀번호를 바꾸면 옛 증표로는 아무것도 못 한다', async () => {
  const { go } = server(), n = '9'.repeat(64); await go('signup', { ...A, data: D });
  assert.equal((await go('save', { ...A, rev: 1, data: E, newToken: n })).rev, 2);
  for (const p of ['load', 'save', 'delete']) assert.equal((await go(p, { ...A, rev: 2, data: D })).s, 401, p);
  assert.equal((await go('load', { ...A, token: n })).data, E);
});
test('틀린 비밀번호를 열 번 넣으면 막히고, 다른 곳의 주인은 들어갈 수 있고, 시간이 지나면 풀린다', async () => {
  const { go, db } = server(), bad = { ...A, token: '0'.repeat(64) }; await go('signup', { ...A, data: D });
  for (let i = 0; i < 10; i++) assert.equal((await go('load', bad)).s, 401);
  assert.equal((await go('load', bad)).s, 429); assert.equal((await go('load', A)).s, 429);
  assert.equal((await go('load', A, { ip: '2.2.2.2' })).s, 200);
  assert.equal((await go('load', A, { now: T0 + 16 * 60_000 })).s, 200);
  assert.doesNotMatch(JSON.stringify(db.raw.prepare('SELECT * FROM tries').all()), /1\.1\.1\.1/);
  assert.notEqual(db.raw.prepare('SELECT token FROM accounts').get().token, A.token);
});
test('이상한 요청은 거절한다', async () => {
  const { go } = server();
  assert.equal((await go('load', A, { origin: 'https://evil.test' })).s, 403); assert.equal((await go('load', A, { origin: 'https://evil.test' })).cors, null);
  for (const b of ['{', 'null', '[]', { ...A, id: "' OR 1=1" }, { ...A, token: 5 }]) assert.equal((await go('load', b)).s, 400);
  assert.equal((await go('signup', A)).s, 400); assert.equal((await go('signup', { ...A, data: '<script>' })).s, 400); assert.equal((await go('signup', { ...A, data: '1.' + 'A'.repeat(900_001) })).s, 413);
  assert.equal((await go('constructor', A)).s, 404); assert.equal((await go('signup', { ...A, data: D })).s, 200);
  for (let i = 0; i < 7; i++) await go('signup', { id: String(i).repeat(64), token: A.token, data: D });
  assert.equal((await go('signup', { id: 'f'.repeat(64), token: A.token, data: D })).s, 429);
});
test('잠근 기록은 맞는 비밀번호로만 열린다', async () => {
  const k = await derive(' 체스왕 ', 'green-horse-77', 1000), same = await derive('체스왕', 'green-horse-77', 1000), wrong = await derive('체스왕', 'green-horse-78', 1000);
  assert.deepEqual(k, same); assert.equal(k.id, wrong.id); assert.notEqual(k.token, wrong.token);
  const text = JSON.stringify({ 말: '나이트', n: [1, 2] }), box = await lock(text, k);
  assert.match(box, /^1\.[A-Za-z0-9+/=]+$/); assert.equal(await unlock(box, k), text); assert.notEqual(box, await lock(text, k));
  await assert.rejects(unlock(box, wrong)); await assert.rejects(unlock(box, { ...k, id: 'x' }));
});
test('닉네임과 비밀번호 규칙', () => {
  assert.equal(checkNick('체스왕7'), ''); for (const n of ['a', 'a b', '<b>', 'x'.repeat(17), '']) assert.ok(checkNick(n), n);
  assert.equal(checkPassword('green-horse', 'kim'), ''); for (const p of ['short', '12345678', 'aaaaaaaa', 'password1', 'chessking99']) assert.ok(checkPassword(p, 'chessking'), p);
});
test('합치기: 두 기기에서 한 일이 모두 남는다', () => {
  const pc = { ...fresh(), at: 200, placed: true, rating: 1200, solved: 40, seen: { a: 1 }, lessons: { x: 1 }, days: { d1: 2 }, best: { rush: 5 }, history: [['2026-12-24', 1200]], review: [{ id: 'r', step: 2 }], games: [{ id: '1' }], openings: { o: { step: 1, due: '2026-12-30' } }, endgames: { kqk: { won: 1, tries: 3 } }, plan: { day: '2026-12-25', tasks: [{ go: 'p', done: true }, { go: 'q', done: false }] } };
  const phone = { ...fresh(), at: 100, placed: true, rating: 1100, solved: 30, seen: { b: 1 }, lessons: { y: 1 }, days: { d1: 1, d2: 3 }, best: { rush: 9 }, history: [['2026-12-23', 1100], ['2026-12-24', 1150]], review: [{ id: 'r', step: 0 }, { id: 's', step: 0 }], games: [{ id: '2' }, { id: '1', acc: 1 }], openings: { o: { step: 2, due: '2027-01-05' } }, endgames: { kqk: { won: 0, tries: 5 } }, plan: { day: '2026-12-25', tasks: [{ go: 'q', done: true }] } };
  for (const m of [merge(pc, phone), merge(phone, pc)]) {
    assert.equal(m.rating, 1200); assert.equal(m.solved, 40); assert.deepEqual(m.seen, { a: 1, b: 1 }); assert.deepEqual(m.lessons, { x: 1, y: 1 }); assert.deepEqual(m.days, { d1: 2, d2: 3 }); assert.equal(m.best.rush, 9);
    assert.deepEqual(m.history, [['2026-12-23', 1100], ['2026-12-24', 1200]]); assert.deepEqual(m.review.map((r) => r.id + r.step).sort(), ['r2', 's0']); assert.deepEqual(m.games.map((g) => g.id + (g.acc ?? '')), ['2', '11']);
    assert.equal(m.openings.o.step, 2); assert.deepEqual(m.endgames.kqk, { won: 1, tries: 5 }); assert.deepEqual(m.plan.tasks.map((t) => t.done), [true, true]);
  }
  const newer = { ...fresh(), at: 500, placed: true, rating: 900, solved: 3 }; assert.equal(merge(newer, pc).rating, 1200);
  const blank = { ...fresh(), at: 999 }; assert.equal(merge(blank, pc).rating, 1200); assert.equal(merge(blank, pc).placed, true); assert.deepEqual(merge(pc, pc), { ...pc });
});

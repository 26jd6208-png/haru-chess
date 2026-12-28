import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage ??= { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const { fresh, addDays } = await import('../site/js/store.js'), { makePlan } = await import('../site/js/plan.js');
const { pack, unpack } = await import('../site/js/pack.js'), { cleanState } = await import('../site/js/clean.js');
const loadTheme = async (k) => JSON.parse(readFileSync(new URL(`../site/data/p/${k}.json`, import.meta.url))).map(([id, fen, moves, rating]) => ({ id, fen, moves, rating, theme: k }));
const opera = JSON.parse(readFileSync(new URL('./fixtures/opera.json', import.meta.url)));

// weeks 주 동안 매일 공부한 사람
async function student(weeks) {
  const s = { ...fresh(), placed: true, rating: 1130, at: 1_700_000_000_000, bot: 'b1000' }, ps = (await Promise.all(['fork', 'pin', 'skewer', 'hangingPiece'].map(loadTheme))).flat(); let day = '2026-12-24';
  for (let d = 0; d < weeks * 7; d++, day = addDays(day, 1)) {
    s.days[day] = 4; s.history.push([day, 1000 + d * 3]); for (let i = 0; i < 8; i++) s.seen[ps[(d * 8 + i) % ps.length].id] = 1; s.solved += 8;
    const p = ps[(d * 8) % ps.length]; if (!s.review.some((r) => r.id === p.id)) s.review.push({ id: p.id, kind: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, theme: p.theme, step: d % 4, due: addDays(day, 3) });
  }
  s.themes = { fork: [5.1, 2], pin: [3, 1.234] }; s.lessons = { threat: 1, loose: 1 }; s.openings = { 'italian/center': { step: 1, due: '2027-01-02' } }; s.endgames = { kqk: { won: 1, tries: 2, at: 1_700_000_000_000 } }; s.memory = { g_opera: 14, recall: 7 }; s.best = { rush: 12 };
  s.review.push({ id: 'g1-11', kind: 'mistake', fen: 'r1bqkb1r/pp1ppppp/2n2n2/2p5/2B5/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 1 6', moves: 'd3d4', rating: 1100, note: '실제로는 Bxf7+ 수를 두었습니다.', step: 0, due: '2026-12-25' });
  s.games = [{ id: 'g1', date: '2026-12-24', bot: '동아리원', elo: 1000, side: 'white', result: 'win', reason: '체크메이트! 이겼습니다.', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sans: opera.sans, kind: 'bot', acc: { w: 97.1, b: 80 }, added: 1 }];
  s.plan = makePlan(s, '2027-01-01'); s.plan.tasks[0].done = true; return s;
}
test('보낸 기록이 하나도 바뀌지 않고 도착한다 (링크, 줄바꿈이 끼어든 메시지도)', async () => {
  const s = await student(3), { code, left } = await pack({ ...s, games: s.games.map((g) => ({ ...g, evals: opera.evals })) });
  assert.deepEqual(left, []); assert.match(code, /^H1\.[\w-]+$/);
  assert.deepEqual(await unpack(code, loadTheme), s);
  assert.deepEqual(await unpack(`하루 체스 기록이야\nhttps://x.test/#/move?d=${code.replace(/(.{70})/g, '$1\n')}`, loadTheme), s);
});
test('QR 에 들어갈 만큼 줄고, 무엇을 뺐는지 알려 준다', async () => {
  for (const [weeks, limit] of [[1, 1700], [8, 1700], [30, 1700], [52, 1700], [30, 6000]]) {
    const s = await student(weeks), r = await pack(s, limit); assert.ok(r, `${weeks}주`); assert.ok(r.code.length <= limit);
    const got = await unpack(r.code, loadTheme); assert.equal(got.rating, s.rating); assert.deepEqual(got.lessons, s.lessons); assert.deepEqual(got.days, s.days); assert.deepEqual(got.plan, s.plan);
    if (!r.left.some((x) => x.includes('복습 문제'))) assert.equal(got.review.filter((x) => x.kind === 'puzzle').length, s.review.length - 1);
    console.log(`${weeks}주 ≤${limit}: ${r.code.length}자, 뺀 것: ${r.left.join(', ') || '없음'}`);
  }
});
test('꾸며 낸 기록은 해롭지 않은 부분만 남는다', async () => {
  const x = '<img src=x onerror=alert(1)>', bad = { ...fresh(), rating: 99999, solved: x, history: [[x, 1], ['2026-12-24', x]], themes: { fork: x, [x]: [1, 1] }, best: { rush: x }, days: { [x]: 1 }, memory: { recall: 1e99 }, bot: x, mute: x, at: 9e15,
    review: [{ id: 'a', kind: 'puzzle', fen: x, moves: 'e2e4', due: '2026-12-24' }, { id: 'b', kind: 'puzzle', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: 'e2e5', due: '2026-12-24' }, null, 5],
    games: [{ id: 'g', date: '2026-12-24', side: 'white', result: 'win', start: x, sans: [] }], plan: { day: '2026-12-24', tasks: [{ go: 'javascript:alert(1)', kind: 'x' }] }, openings: { a: { step: 1, due: x } }, lessons: JSON.parse('{"__proto__":1,"ok":5}') };
  const s = cleanState(bad); assert.doesNotMatch(JSON.stringify(s), /[<>]|javascript/);
  assert.equal(s.rating, 2600); assert.equal(s.solved, 0); assert.deepEqual(s.history, [['2026-12-24', 1000]]); assert.deepEqual([s.review, s.games, s.plan, s.themes, s.openings], [[], [], null, {}, {}]); assert.deepEqual(s.lessons, { ok: 1 }); assert.ok(s.at <= Date.now());
  for (const v of [null, 5, [], {}, { v: 2 }]) assert.throws(() => cleanState(v));
});
test('잘리거나 엉뚱한 코드는 이유를 알려 준다', async () => {
  const { code } = await pack(await student(1)); await assert.rejects(unpack('안녕', loadTheme), /찾지 못했습니다/); await assert.rejects(unpack(code.slice(0, -30), loadTheme), /잘렸거나/); await assert.rejects(unpack('H1.' + 'A'.repeat(40), loadTheme), /잘렸거나/);
  const bomb = await pack({ ...fresh(), games: [], review: [], x: 'a'.repeat(9_000_000) }); await assert.rejects(unpack(bomb.code, loadTheme));
});
test('화면에 그린 QR 을 읽으면 같은 주소가 나온다', async () => {
  const { default: qrcode } = await import('../site/vendor/qrcode.js'), { default: jsQR } = await import('jsqr');
  const { code } = await pack(await student(1), 1700), url = 'https://26jd6208-png.github.io/haru-chess/#/move?d=' + code, q = qrcode(0, 'L'); q.addData(url, 'Byte'); q.make();
  const n = q.getModuleCount(), k = 4, W = (n + 8) * k, px = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < n * k; y++) for (let x = 0; x < n * k; x++) if (q.isDark(Math.floor(y / k), Math.floor(x / k))) px.fill(0, ((y + 4 * k) * W + x + 4 * k) * 4, ((y + 4 * k) * W + x + 4 * k) * 4 + 3);
  assert.equal(jsQR(px, W, W)?.data, url); console.log('QR 한 변', n, '칸');
});
test('내 판의 실수 기록도 따라가고, 모르는 종류는 버린다', async () => {
  const base = await student(1), g = { ...base.games[0], found: 2, slip: { big: 3, bad: 5, th: { fork: 2, '<img>': 9, toString: 1 } } };
  const got = (await unpack((await pack({ ...base, games: [g] })).code, loadTheme)).games[0];
  assert.equal(got.found, 2); assert.deepEqual(got.slip, { big: 3, bad: 5, th: { fork: 2 } });
});

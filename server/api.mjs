// 계정 서버. Cloudflare Worker 와 개발용 서버가 같은 코드를 쓴다.
// db: { first(sql, ...값) → 줄|null, run(sql, ...값) → 바뀐 줄 수 }
const HEX = /^[0-9a-f]{64}$/, DATA = /^1\.[A-Za-z0-9+/=]+$/, MAX = 900_000;
const SLOT = 15 * 60_000;
const LIMIT = { pair: 10, account: 100, signup: 8 };   // 15분 동안: 한 곳에서 한 계정에 틀리기 / 한 계정 전체 / 한 곳에서 가입

const sha = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
class Stop extends Error { constructor(status, code, extra) { super(code); Object.assign(this, { status, code, extra }); } }

export async function handle(request, db, { origins, ip, now = Date.now() }) {
  const origin = request.headers.get('origin'), ok = origins.includes(origin);
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'Origin', ...(ok ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' } : {}) };
  const reply = (status, body) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
  if (request.method === 'OPTIONS') return reply(204);
  if (!ok) return reply(403, { error: 'origin' });
  if (request.method !== 'POST') return reply(405, { error: 'method' });
  try {
    const name = new URL(request.url).pathname.split('/').pop(), action = Object.hasOwn(ACTIONS, name) && ACTIONS[name];
    if (!action) throw new Stop(404, 'path');
    if (+request.headers.get('content-length') > MAX + 1000) throw new Stop(413, 'size');
    let b; try { b = JSON.parse(await request.text()); } catch { throw new Stop(400, 'body'); }
    if (!b || !HEX.test(b.id) || !HEX.test(b.token)) throw new Stop(400, 'body');
    if (b.data !== undefined && (typeof b.data !== 'string' || !DATA.test(b.data))) throw new Stop(400, 'body');
    if (b.data?.length > MAX) throw new Stop(413, 'size');
    const slot = Math.floor(now / SLOT);
    // 주소(IP)는 그대로 두지 않고 해시로, 15분 칸이 지나면 지운다
    const who = await sha(`${slot}|${ip}`);
    const count = async (key) => (await db.first('SELECT n FROM tries WHERE key = ? AND slot = ?', key, slot))?.n ?? 0;
    const bump = async (key) => { await db.run('DELETE FROM tries WHERE slot < ?', slot - 1); await db.run('INSERT INTO tries (key, slot, n) VALUES (?, ?, 1) ON CONFLICT (key, slot) DO UPDATE SET n = n + 1', key, slot); };
    return reply(200, await action({ b, db, now, who, count, bump }));
  } catch (e) {
    if (e instanceof Stop) return reply(e.status, { error: e.code, ...e.extra });
    console.error(e); return reply(500, { error: 'server' });
  }
}

// 닉네임이 없을 때와 비밀번호가 틀릴 때를 같은 답으로 돌려준다
async function login({ b, db, who, count, bump }) {
  const pair = `p|${who}|${b.id}`, all = `a|${b.id}`;
  if (await count(pair) >= LIMIT.pair || await count(all) >= LIMIT.account) throw new Stop(429, 'wait');
  const row = await db.first('SELECT token, rev, data FROM accounts WHERE id = ?', b.id);
  if (!row || row.token !== await sha(b.token)) { await bump(pair); await bump(all); throw new Stop(401, 'login'); }
  return row;
}
const needData = (b) => { if (!b.data) throw new Stop(400, 'body'); };

const ACTIONS = {
  async signup({ b, db, now, who, count, bump }) {
    needData(b);
    if (await count(`s|${who}`) >= LIMIT.signup) throw new Stop(429, 'wait');
    await bump(`s|${who}`);
    const n = await db.run('INSERT INTO accounts (id, token, rev, data, updated) VALUES (?, ?, 1, ?, ?) ON CONFLICT (id) DO NOTHING', b.id, await sha(b.token), b.data, now);
    if (!n) throw new Stop(409, 'taken');
    return { rev: 1 };
  },
  async load(x) {
    const row = await login(x);
    return row.rev === x.b.rev ? { rev: row.rev } : { rev: row.rev, data: row.data };
  },
  // rev 가 다르면 다른 기기가 먼저 저장한 것. 그 기록을 돌려주어 합치게 한다.
  async save(x) {
    const { b, db, now } = x; needData(b); await login(x);
    const next = b.newToken === undefined ? null : b.newToken; if (next !== null && !HEX.test(next)) throw new Stop(400, 'body');
    const n = await db.run('UPDATE accounts SET data = ?, token = ?, rev = rev + 1, updated = ? WHERE id = ? AND rev = ? AND token = ?', b.data, await sha(next ?? b.token), now, b.id, Number(b.rev) || 0, await sha(b.token));
    if (n) return { rev: b.rev + 1 };
    const row = await login(x); throw new Stop(409, 'rev', { rev: row.rev, data: row.data });
  },
  async delete(x) { await login(x); await x.db.run('DELETE FROM accounts WHERE id = ?', x.b.id); return {}; },
};

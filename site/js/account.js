// 로그인 상태와 기록 맞추기. 서버에는 잠긴 덩어리만 보낸다.
import { API } from './config.js';
import { S, save, replaceState, parseState, fresh, onSave } from './store.js';
import { derive, lock, unlock } from './crypt.js';
import { merge } from './merge.js';

const KEY = 'chess-study-account';
export const enabled = !!API;
export let me = null;                       // { nick, id, token, key, rev, dirty, at }
export const status = { text: '', bad: false };
const watchers = new Set();
export const watch = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const tell = (text, bad = false) => { Object.assign(status, { text, bad }); watchers.forEach((f) => f()); };
const keep = () => (me ? localStorage.setItem(KEY, JSON.stringify(me)) : localStorage.removeItem(KEY));

const WORDS = { taken: '이미 있는 닉네임입니다. 다른 닉네임을 써 보세요.', login: '닉네임이나 비밀번호가 맞지 않습니다.', wait: '너무 많이 시도했습니다. 15분 뒤에 다시 해 보세요.', size: '기록이 너무 커서 저장하지 못했습니다.' };
async function call(path, body) {
  let r; try { r = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw Object.assign(new Error('인터넷에 연결되지 않았습니다. 기록은 이 기기에 남아 있고, 연결되면 저장합니다.'), { code: 'offline' }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(WORDS[j.error] ?? '저장소에 문제가 있습니다. 잠시 뒤 다시 해 보세요.'), { code: j.error, reply: j });
  return j;
}
const auth = () => ({ id: me.id, token: me.token });
export const hasLocal = () => S.placed || S.solved > 0 || Object.keys(S.lessons).length > 0 || S.games.length > 0;

export async function signup(nick, password) {
  const k = await derive(nick, password), { rev } = await call('signup', { id: k.id, token: k.token, data: await lock(JSON.stringify(S), k) });
  me = { nick: nick.trim(), ...k, rev, dirty: false, at: Date.now() }; keep(); tell('저장했습니다.');
}
// 로그인 확인까지만 한다. 기기에 있던 기록을 어떻게 할지는 enter 에서 정한다.
export async function login(nick, password) {
  const k = await derive(nick, password), { rev, data } = await call('load', { id: k.id, token: k.token });
  return { who: { nick: nick.trim(), ...k, rev, dirty: false, at: Date.now() }, remote: parseState(await unlock(data, k)) };
}
export function enter({ who, remote }, mix) {
  const next = mix ? merge(S, remote) : remote;
  me = who; keep(); replaceState(next, { quiet: true }); if (mix) { me.dirty = true; keep(); sync(); } tell('기록을 불러왔습니다.');
}

let running = null, again = false;
export function sync() {
  if (!me) return Promise.resolve();
  if (running) { again = true; return running; }
  return running = run().finally(() => { running = null; if (again) { again = false; sync(); } });
}
async function run() {
  const who = me;
  try {
    for (let i = 0; i < 4; i++) {
      if (!who.dirty) {
        const r = await call('load', { ...auth(), rev: who.rev }); if (me !== who) return;
        if (r.data) {
          const remote = parseState(await unlock(r.data, who)); if (me !== who) return;
          // 받는 사이에 이 기기에서 뭔가 했으면 덮지 않고 합친다
          replaceState(who.dirty ? merge(S, remote) : remote, { quiet: true }); who.rev = r.rev;
        }
        if (who.dirty) continue;
        break;
      }
      who.dirty = false;                    // 저장하는 동안 생긴 변화는 다시 dirty 가 된다
      try { const r = await call('save', { ...auth(), rev: who.rev, data: await lock(JSON.stringify(S), who) }); who.rev = r.rev; if (!who.dirty) break; }
      catch (e) {
        who.dirty = true; if (e.code !== 'rev' || me !== who) throw e;
        const remote = parseState(await unlock(e.reply.data, who)); replaceState(merge(S, remote), { quiet: true }); who.rev = e.reply.rev;
      }
    }
    if (me !== who) return;
    who.at = Date.now(); keep(); tell('저장했습니다.');
  } catch (e) {
    if (me !== who) return;
    keep();
    if (e.code === 'login') { me = null; keep(); tell('다른 기기에서 비밀번호를 바꿨거나 계정을 지웠습니다. 다시 로그인하세요. 이 기기의 기록은 그대로 있습니다.', true); } else tell(e.message, true);
  }
}

export async function changePassword(password) {
  await sync(); if (!me || me.dirty) throw new Error('먼저 기록을 저장해야 합니다. 인터넷 연결을 확인하세요.');
  const k = await derive(me.nick, password), { rev } = await call('save', { ...auth(), rev: me.rev, newToken: k.token, data: await lock(JSON.stringify(S), k) });
  Object.assign(me, k, { rev, dirty: false }); keep(); tell('비밀번호를 바꿨습니다.');
}
export async function checkSame(password) { return (await derive(me.nick, password)).token === me.token; }
export async function remove() { await call('delete', auth()); me = null; keep(); tell(''); }
// 다른 사람이 이어 쓸 수 있으니 이 기기의 기록도 비운다
export function logout() { me = null; keep(); replaceState(fresh(), { quiet: true }); tell(''); }

let timer;
export function boot(refresh) {
  if (!enabled) return;
  try { me = JSON.parse(localStorage.getItem(KEY)); if (me && !(me.id && me.token && me.key)) me = null; } catch { me = null; }
  onSave(() => { if (!me) return; if (!me.dirty) { me.dirty = true; keep(); } clearTimeout(timer); timer = setTimeout(sync, 4000); });
  const pull = async () => { if (!me) return; const before = JSON.stringify(S); await sync(); if (JSON.stringify(S) !== before) refresh(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); else if (me?.dirty) { clearTimeout(timer); sync(); } });
  addEventListener('online', pull);
  pull();
}

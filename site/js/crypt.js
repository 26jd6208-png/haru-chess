// 닉네임과 비밀번호로 열쇠를 만들고 기록을 잠근다. 비밀번호와 열쇠는 기기 밖으로 나가지 않는다.
import { b64, un64, gzip, gunzip } from './bytes.js';

const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export const cleanNick = (n) => n.normalize('NFKC').trim().toLowerCase();
export function checkNick(n) { return /^[\p{L}\p{N}_]{2,16}$/u.test(cleanNick(n)) ? '' : '닉네임은 글자, 숫자, 밑줄로 2~16자입니다.'; }
export function checkPassword(p, nick = '') {
  if (p.length < 8) return '비밀번호는 8자 이상이어야 합니다.';
  if (new Set(p).size < 4 || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p) || /^(password|qwerty|asdf)/i.test(p)) return '너무 쉬운 비밀번호입니다. 단어 두세 개를 이어 붙이면 외우기 쉽고 안전합니다.';
  if (nick && p.toLowerCase().includes(cleanNick(nick))) return '비밀번호에 닉네임을 넣지 마세요.';
  return '';
}
// → { id: 닉네임 해시, token: 서버에 보일 증표, key: 기록을 잠그는 열쇠(서버에 안 보냄) }
export async function derive(nick, password, rounds = 600_000) {
  const name = cleanNick(nick), id = hex(await crypto.subtle.digest('SHA-256', enc.encode('haru-chess|id|' + name)));
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('haru-chess|key|' + name), iterations: rounds }, base, 512));
  return { id, token: hex(bits.slice(0, 32)), key: b64(bits.slice(32)) };
}
const open = (key) => crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function lock(text, { key, id }) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = await gzip(text);
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, await open(key), body)), all = new Uint8Array(12 + out.length);
  all.set(iv); all.set(out, 12); return '1.' + b64(all);
}
export async function unlock(data, { key, id }) {
  const all = un64(data.slice(2)), body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12), additionalData: enc.encode(id) }, await open(key), all.slice(12));
  return gunzip(new Uint8Array(body));
}

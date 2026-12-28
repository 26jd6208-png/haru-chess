// 기록 ↔ 짧은 코드. 서버를 거치지 않고 QR, 메시지, 링크로 옮긴다.
import { b64, un64, gzip, gunzip } from './bytes.js';
import { cleanState } from './clean.js';
import { addDays } from './store.js';

const MARK = /H1\.([\w-]{20,})/;
// 길이를 맞추려고 뒤로 갈수록 더 아까운 것을 뺀다
const TRIM = [['지난 판', (s) => { s.games = []; }], ['푼 문제 목록', (s) => { s.seen = {}; }], ['석 달보다 오래된 실력 그래프', (s) => { s.history = thin(thick(s.history).slice(-90)); }],
  ['내 판과 안전 확인에서 놓친 장면', (s) => { s.review = s.review.filter((r) => Array.isArray(r)); }], ['나중에 볼 복습 문제', (s) => { s.review = s.review.sort((a, b) => (a[3] < b[3] ? -1 : 1)).slice(0, 25); }], ['복습 문제', (s) => { s.review = []; }]];

// 날짜마다 적힌 값: {날짜: 값} → [첫 날짜, 값, 0, 0, 값, …]. 날짜 글자가 코드의 대부분을 차지해서 줄인다.
function thin(rows) {
  if (!rows.length) return [];
  const m = new Map(rows), out = [[...m.keys()].sort()[0]], end = [...m.keys()].sort().at(-1);
  for (let d = out[0]; d <= end; d = addDays(d, 1)) out.push(m.get(d) ?? 0);
  return out;
}
const thick = (a) => (Array.isArray(a) ? a.slice(1, 5000).map((v, i) => [addDays(String(a[0]), i), v]).filter((x) => x[1]) : []);

export async function pack(state, limit = Infinity) {
  const s = structuredClone(state), left = [];
  s.games.forEach((g) => { delete g.evals; });
  s.review = s.review.map((r) => (r.kind === 'puzzle' && r.theme ? [r.id, r.theme, r.step, r.due] : r));   // 퍼즐은 번호만. 받는 쪽도 같은 문제 자료를 갖고 있다
  s.days = thin(Object.entries(s.days)); s.history = thin(s.history);
  const make = async () => 'H1.' + b64(await gzip(JSON.stringify(s))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  let code = await make();
  for (const [name, cut] of TRIM) { if (code.length <= limit) break; const before = JSON.stringify(s); cut(s); if (JSON.stringify(s) !== before) left.push(name); code = await make(); }
  return code.length <= limit ? { code, left } : null;
}

// 코드, 링크, 링크가 든 메시지 가운데 무엇이든 받는다. 메신저가 끼워 넣은 줄바꿈은 무시한다.
export async function unpack(message, loadTheme) {
  const m = MARK.exec(String(message).replace(/\s+/g, ''));
  if (!m) throw new Error('기록 코드를 찾지 못했습니다. 보낸 글 전체를 붙여 넣었는지 확인하세요.');
  let raw; try { raw = JSON.parse(await gunzip(un64(m[1].replaceAll('-', '+').replaceAll('_', '/')))); } catch { throw new Error('코드가 중간에 잘렸거나 바뀌었습니다. 다시 복사해 주세요.'); }
  if (raw && typeof raw === 'object') { raw.days = Object.fromEntries(thick(raw.days)); raw.history = thick(raw.history); }
  if (Array.isArray(raw?.review)) {
    const short = raw.review.filter(Array.isArray), books = {};
    for (const t of new Set(short.map((r) => r[1]))) books[t] = new Map((await loadTheme(t).catch(() => [])).map((p) => [p.id, p]));
    raw.review = raw.review.map((r) => { if (!Array.isArray(r)) return r; const p = books[r[1]].get(r[0]); return p && { id: p.id, kind: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, theme: r[1], step: r[2], due: r[3] }; });
  }
  return cleanState(raw);
}

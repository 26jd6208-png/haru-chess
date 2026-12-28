// 밖에서 온 기록(파일, 코드, 링크)은 남이 꾸며 낼 수 있다. 아는 모양만 골라 새로 만든다.
import { Chess } from '../vendor/chess.js';
import { THEMES } from '../data/themes.js';
import { fresh } from './store.js';
import { SLIPS } from './review.js';

const KEY = /^[\w/-]{1,60}$/, DATE = /^\d{4}-\d\d-\d\d$/, UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const num = (v, lo, hi, d = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const key = (v) => typeof v === 'string' && KEY.test(v) && !(v in Object.prototype), date = (v) => typeof v === 'string' && DATE.test(v);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
const map = (v, ok, fn, n = 20000) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).slice(0, n).filter(([k]) => ok(k)).map(([k, x]) => [k, fn(x)]).filter(([, x]) => x !== null));
const drop = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function review(r) {
  if (!r || !key(r.id) || !date(r.due) || !['puzzle', 'mistake'].includes(r.kind) || typeof r.moves !== 'string' || r.moves.length > 200) return null;
  try { const c = new Chess(r.fen), ms = r.moves.split(' '); if (!ms.every((m) => UCI.test(m))) return null; for (const m of ms) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); } catch { return null; }
  return drop({ id: r.id, kind: r.kind, fen: r.fen, moves: r.moves, rating: num(r.rating, 400, 2600, 1000), theme: Object.hasOwn(THEMES, r.theme ?? '') ? r.theme : undefined, note: r.note ? text(r.note, 800) : undefined, step: Math.round(num(r.step, 0, 4)), due: r.due });
}
function game(g) {
  if (!g || !key(g.id) || !date(g.date) || !['white', 'black'].includes(g.side) || !['win', 'loss', 'draw', 'held'].includes(g.result)) return null;
  const sans = list(g.sans, 1000);
  try { const c = new Chess(g.start); for (const s of sans) c.move(s); } catch { return null; }
  // 엔진 기록(evals)은 받지 않는다. 다시 열면 그때 분석한다.
  return drop({ id: g.id, date: g.date, bot: text(g.bot, 20), elo: num(g.elo, 0, 4000), side: g.side, result: g.result, reason: text(g.reason, 80), start: g.start, sans, kind: key(g.kind) ? g.kind : 'bot', acc: g.acc ? { w: num(g.acc.w, 0, 100), b: num(g.acc.b, 0, 100) } : undefined, added: g.added ? num(g.added, 0, 3) : undefined,
    found: typeof g.found === 'number' ? Math.round(num(g.found, 0, 3)) : undefined, slip: g.slip ? { big: Math.round(num(g.slip.big, 0, 500)), bad: Math.round(num(g.slip.bad, 0, 500)), th: map(g.slip.th, (k) => Object.hasOwn(SLIPS, k), (v) => Math.round(num(v, 0, 500))) } : undefined });
}
function plan(p) {
  if (!p || !date(p.day)) return null;
  const tasks = list(p.tasks, 12).filter((t) => t && key(t.go) && key(t.kind)).map((t) => drop({ kind: t.kind, min: num(t.min, 1, 60), title: text(t.title, 60), sub: text(t.sub, 60), go: t.go, id: key(t.id) ? t.id : undefined, theme: Object.hasOwn(THEMES, t.theme ?? '') ? t.theme : undefined, count: t.count ? num(t.count, 1, 50) : undefined, done: t.done === true }));
  return tasks.length ? { day: p.day, minutes: num(p.minutes, 15, 60, 30), tasks } : null;
}

export function cleanState(raw) {
  if (!raw || raw.v !== 1 || typeof raw.rating !== 'number' || !Array.isArray(raw.review)) throw new Error('이 사이트의 기록이 아닙니다.');
  const n = (v) => num(v, 0, 1e6), one = () => 1;
  return drop({
    ...fresh(), minutes: [15, 30, 60].includes(raw.minutes) ? raw.minutes : 30, placed: raw.placed === true,
    rating: Math.round(num(raw.rating, 400, 2600, 1000)), solved: Math.round(n(raw.solved)), at: raw.at ? num(raw.at, 0, Date.now()) : undefined,
    history: list(raw.history, 5000).filter((h) => Array.isArray(h) && date(h[0])).map((h) => [h[0], Math.round(num(h[1], 400, 2600, 1000))]),
    themes: map(raw.themes, (k) => Object.hasOwn(THEMES, k), (t) => (Array.isArray(t) ? [n(t[0]), n(t[1])] : null)),
    seen: map(raw.seen, key, one), lessons: map(raw.lessons, key, one), days: map(raw.days, date, n), best: map(raw.best, key, n), memory: map(raw.memory, key, n),
    openings: map(raw.openings, key, (o) => (o && date(o.due) ? { step: Math.round(num(o.step, 0, 4)), due: o.due } : null)),
    endgames: map(raw.endgames, key, (e) => (e ? drop({ won: n(e.won), tries: n(e.tries), at: e.at ? num(e.at, 0, Date.now()) : undefined }) : null)),
    review: list(raw.review, 3000).map(review).filter(Boolean), games: list(raw.games, 30).map(game).filter(Boolean), plan: plan(raw.plan),
    bot: key(raw.bot) ? raw.bot : undefined, mute: raw.mute === true ? true : undefined,
  });
}

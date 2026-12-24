// 기록 저장과 계산. 화면을 모른다.
const KEY = 'chess-study-v1';
export const DAY = 86400000;
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n).getTime()); };

export const fresh = () => ({
  v: 1, minutes: 30, placed: false,
  rating: 1000, solved: 0, history: [],     // history: [날짜, 점수] 하루 하나
  themes: {},                               // 주제: [맞힘, 틀림] (최근 것이 더 무겁게)
  seen: {},                                 // 푼 퍼즐 번호: 1
  review: [],                               // {id, kind, due, step, ...문제}
  lessons: {}, openings: {}, endgames: {}, memory: {},
  plan: null, days: {},                     // days[날짜] = 끝낸 과제 수
  best: {}, games: [],
});

export function parseState(text) {
  const s = JSON.parse(text);
  if (!s || s.v !== 1 || typeof s.rating !== 'number' || !Array.isArray(s.review)) throw new Error('이 사이트의 백업 파일이 아닙니다.');
  return { ...fresh(), ...s };
}

export let S = fresh();
export let broken = false;   // 저장된 기록을 못 읽으면 덮어쓰지 않는다
export function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return;
  try { S = parseState(raw); } catch { broken = true; localStorage.setItem(KEY + '-broken', raw); }
}
let hook = () => {};
export const onSave = (fn) => { hook = fn; };   // 계정이 있으면 저장할 때마다 알려 준다
export function save({ quiet = false } = {}) {
  if (!quiet) { S.at = Date.now(); hook(); }
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { S.games = S.games.slice(0, 5); try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
}
export function replaceState(next, opt) { S = next; save(opt); }

// 실력 점수: 엘로 방식. 처음 30문제는 크게 움직인다.
export function rate(rating, puzzleRating, won, solved) {
  const expect = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  const k = solved < 30 ? 40 : 16;
  return Math.max(400, Math.min(2600, Math.round(rating + k * ((won ? 1 : 0) - expect))));
}

export function recordPuzzle(p, theme, won, { rated = true } = {}) {
  if (rated) {
    S.rating = rate(S.rating, p.rating, won, S.solved);
    S.solved++;
    const today = dayKey(), last = S.history.at(-1);
    if (last?.[0] === today) last[1] = S.rating; else S.history.push([today, S.rating]);
  }
  if (theme && theme !== 'mix') {
    const t = S.themes[theme] ??= [0, 0];
    t[0] = +(t[0] * 0.95 + (won ? 1 : 0)).toFixed(3); t[1] = +(t[1] * 0.95 + (won ? 0 : 1)).toFixed(3);
  }
  S.seen[p.id] = 1;
  if (!won) addReview({ id: p.id, kind: 'puzzle', fen: p.fen, moves: p.moves, rating: p.rating, theme });
  save();
}

// 틀린 문제: 1, 3, 7, 16, 35일 뒤에 다시. 틀리면 처음부터, 다섯 번 맞히면 졸업.
export const STEPS = [1, 3, 7, 16, 35];
export function addReview(item, today = dayKey()) {
  const old = S.review.find((r) => r.id === item.id);
  if (old) { old.step = 0; old.due = addDays(today, 1); }
  else S.review.push({ ...item, step: 0, due: addDays(today, 1) });
}
export function gradeReview(id, won, today = dayKey()) {
  const r = S.review.find((x) => x.id === id);
  if (!r) return;
  if (!won) { r.step = 0; r.due = addDays(today, 1); }
  else if (++r.step >= STEPS.length) S.review = S.review.filter((x) => x !== r);
  else r.due = addDays(today, STEPS[r.step]);
  save();
}
export const dueReviews = (s = S, today = dayKey()) => s.review.filter((r) => r.due <= today);

// 오프닝 수순도 같은 간격으로 다시 묻는다
export function gradeLine(key, won, today = dayKey()) {
  const o = S.openings[key] ??= { step: -1, due: today };
  o.step = won ? Math.min(o.step + 1, STEPS.length - 1) : 0;
  o.due = addDays(today, STEPS[Math.max(0, o.step)]);
  save();
}

export function streak(s = S, today = dayKey()) {
  let n = 0, d = s.days[today] ? today : addDays(today, -1);
  while (s.days[d]) { n++; d = addDays(d, -1); }
  return n;
}

export const themeScore = (s, key) => { const [w, l] = s.themes[key] ?? [0, 0]; return (w + 2) / (w + l + 4); };

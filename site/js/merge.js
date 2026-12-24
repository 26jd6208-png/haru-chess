// 두 기기에서 따로 쓴 기록을 합친다. 한 일은 어느 쪽 것도 버리지 않고, 하나만 고를 값은 나중에 쓴 쪽을 따른다.
const most = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(a[k] ?? 0, b[k] ?? 0)]));
const byKey = (a, b, key, choose) => { const m = new Map(b.map((x) => [key(x), x])); for (const x of a) m.set(key(x), m.has(key(x)) ? choose(x, m.get(key(x))) : x); return [...m.values()]; };

export function merge(mine, other) {
  const late = (mine.at ?? 0) >= (other.at ?? 0) ? mine : other, old = late === mine ? other : mine;
  const plan = !late.plan || !old.plan ? late.plan ?? old.plan : late.plan.day !== old.plan.day ? (late.plan.day > old.plan.day ? late.plan : old.plan)
    : { ...late.plan, tasks: late.plan.tasks.map((t) => ({ ...t, done: t.done || old.plan.tasks.some((o) => o.go === t.go && o.done) })) };
  const ends = Object.fromEntries([...new Set([...Object.keys(late.endgames), ...Object.keys(old.endgames)])].map((k) => [k, most(late.endgames[k], old.endgames[k])]));
  const opens = { ...old.openings }; for (const [k, v] of Object.entries(late.openings)) if (!opens[k] || v.due >= opens[k].due) opens[k] = v;
  return {
    ...old, ...late, plan, endgames: ends, openings: opens,
    placed: late.placed || old.placed, solved: Math.max(late.solved, old.solved), at: Math.max(late.at ?? 0, old.at ?? 0),
    // 실력 점수는 문제를 더 많이 푼 쪽이 정확하다. 같으면 실력을 잰 쪽, 그다음 나중에 쓴 쪽.
    rating: (old.solved - late.solved || old.placed - late.placed) > 0 ? old.rating : late.rating,
    seen: { ...old.seen, ...late.seen }, lessons: { ...old.lessons, ...late.lessons }, themes: { ...old.themes, ...late.themes },
    days: most(late.days, old.days), best: most(late.best, old.best), memory: most(late.memory, old.memory),
    history: byKey(late.history, old.history, (h) => h[0], (a) => a).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
    review: byKey(late.review, old.review, (r) => r.id, (a) => a),
    games: byKey(mine.games, other.games, (g) => g.id, (a, b) => (a.acc || !b.acc ? a : b)).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 30),
  };
}

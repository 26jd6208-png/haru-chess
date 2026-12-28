// 하루 과제를 만든다. 같은 기록과 날짜면 항상 같은 과제가 나온다(순수 함수).
import { LESSONS } from '../data/lessons.js';
import { OPENINGS } from '../data/openings.js';
import { ENDGAMES } from '../data/endgames.js';
import { THEMES } from '../data/themes.js';
import { dueReviews, themeScore } from './store.js';
import { SLIPS } from './review.js';

const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

export const nextLesson = (s, skip = 0) => LESSONS.filter((l) => !s.lessons[l.id])[skip] ?? null;

// 점수에 맞는 주제 가운데 가장 약한 것. 아직 안 푼 주제는 0.5 라서 자연히 먼저 나온다.
export function weakTheme(s, avoid = []) {
  const hard = new Set(['interference', 'xRayAttack', 'zugzwang', 'quietMove', 'mateIn3', 'doubleCheck', 'queenEndgame']);
  return Object.keys(THEMES)
    .filter((k) => k !== 'mix' && !avoid.includes(k) && (s.rating >= 1300 || !hard.has(k)))
    .map((k) => [themeScore(s, k), k]).sort((a, b) => a[0] - b[0])[0][1];
}

export function nextOpening(s, today) {
  const all = OPENINGS.flatMap((o) => o.lines.map((l) => ({ o, l, key: `${o.id}/${l.id}`, st: s.openings[`${o.id}/${l.id}`] })));
  const due = all.filter((x) => x.st && x.st.due <= today).sort((a, b) => a.st.due.localeCompare(b.st.due));
  // 새 수순은 이미 시작한 오프닝부터 이어서
  const started = new Set(all.filter((x) => x.st).map((x) => x.o.id));
  const news = all.filter((x) => !x.st).sort((a, b) => started.has(b.o.id) - started.has(a.o.id));
  return due[0] ?? news[0] ?? all.sort((a, b) => a.st.due.localeCompare(b.st.due))[0];
}
export const nextEndgame = (s) => ENDGAMES.find((e) => !s.endgames[e.id]?.won) ?? [...ENDGAMES].sort((a, b) => (s.endgames[a.id].at ?? 0) - (s.endgames[b.id].at ?? 0))[0];

// 최근에 분석한 다섯 판에서 되풀이된 내 실수: [[종류, 횟수]] 많은 것부터. 한 번뿐인 것은 우연일 수 있어 뺀다.
export function slipsOf(s) {
  const sum = {};
  for (const g of s.games.filter((x) => x.slip).slice(0, 5)) for (const [k, n] of Object.entries(g.slip.th)) sum[k] = (sum[k] ?? 0) + n;
  return Object.entries(sum).filter(([, n]) => n > 1).sort((x, y) => y[1] - x[1]);
}
// 섞어 풀 주제: 끝낸 수업의 주제와 풀어 본 주제. 처음이라 적으면 기본 전술로 채운다.
const BASIC = ['hangingPiece', 'mateIn1', 'fork', 'mateIn2'];
export function mixThemes(s, n, random = Math.random) {
  const done = LESSONS.filter((l) => s.lessons[l.id] && l.theme !== 'mix').map((l) => l.theme), all = new Set([...done, ...Object.keys(s.themes)].filter((k) => THEMES[k] && k !== 'mix'));
  for (const k of BASIC) if (all.size < 4) all.add(k);
  const often = Object.fromEntries(slipsOf(s)), newest = done.at(-1), tried = s.themes[newest] ?? [0, 0], out = [];
  // 막 배운 주제는 몇 번 풀어 볼 때까지만 이름을 알려 주고 앞에 둔다
  if (newest && tried[0] + tried[1] < 6) for (let i = 0; i < Math.floor(n / 4); i++) out.push({ theme: newest, named: true });
  while (out.length < n) {
    const pool = [...all].filter((k) => k !== out.at(-1)?.theme).map((k) => [k, (1.2 - themeScore(s, k)) * (1 + Math.min(3, often[k] ?? 0))]);
    let r = random() * pool.reduce((t, x) => t + x[1], 0); out.push({ theme: (pool.find((x) => (r -= x[1]) < 0) ?? pool.at(-1))[0], named: false });
  }
  return out;
}

// 화·목·토는 대국하는 날, 나머지는 공부하는 날. 첫 수업 전에는 늘 공부부터.
export const isGameDay = (s, day) => [2, 4, 6].includes((dayNumber(day) + 4) % 7) && Object.keys(s.lessons).length > 0;
const MAIN = ['opening', 'endgame', 'convert', 'opening', 'endgame', 'hold'];
const HEAD = ['visual', 'recall', 'squares', 'replay', 'blind'];

function mainTask(kind, s, day) {
  if (kind === 'opening') { const x = nextOpening(s, day); return { kind, min: 6, title: `오프닝: ${x.o.name}`, sub: x.l.name, go: `opening/${x.key}` }; }
  if (kind === 'endgame') { const e = nextEndgame(s); return { kind, min: 6, title: `엔드게임: ${e.name}`, sub: e.goal === 'win' ? '엔진을 상대로 이기기' : '엔진을 상대로 비기기', go: `endgame/${e.id}` }; }
  if (kind === 'convert') return { kind, min: 10, title: '이점 살리기', sub: '유리한 국면을 봇에게 이기기', go: 'play/convert' };
  if (kind === 'hold') return { kind, min: 10, title: '불리한 국면 버티기', sub: '지고 있는 판에서 살아남기', go: 'play/hold' };
  return { kind, min: 12, title: '봇과 한 판', sub: '끝나면 자동으로 분석합니다', go: 'play' };
}
const headTask = (kind) => ({
  visual: { kind, min: 4, title: '머릿속으로 수읽기', sub: '판은 그대로 두고 글로만 따라가기 3문제', go: 'train/visual' },
  recall: { kind, min: 4, title: '국면 외우기', sub: '몇 초 보고 그대로 다시 놓기 3번', go: 'train/recall' },
  squares: { kind, min: 2, title: '칸 이름과 색', sub: '60초 동안 몇 개나 맞히는지', go: 'train/squares' },
  replay: { kind, min: 5, title: '명국 외우기', sub: '유명한 판을 기억으로 이어 두기', go: 'train/replay' },
  blind: { kind, min: 5, title: '나이트 길 찾기', sub: '빈 판을 보지 않고 길 떠올리기 5문제', go: 'train/knight' },
}[kind]);

export function makePlan(s, day) {
  const n = dayNumber(day), week = Math.floor((n + 4) / 7), dow = (n + 4) % 7, budget = s.minutes, long = budget >= 60, short = budget <= 15, tasks = [], game = isGameDay(s, day);
  const slip = slipsOf(s), often = slip.find(([k]) => THEMES[k]), hangs = slip.some(([k]) => k === 'safe');
  const due = Math.min(dueReviews(s, day).length, short ? 5 : 10);
  if (due) tasks.push({ kind: 'review', min: Math.ceil(due * 0.8), title: '틀린 문제 복습', sub: `${due}문제`, go: 'review', count: due });

  const safeTask = () => { const c = short ? 3 : hangs || long ? 8 : 5; tasks.push({ kind: 'safe', min: Math.round(c * 0.8), title: '두기 전 안전 확인', sub: hangs ? `${c}번. 내 판에서 말이 자주 공짜로 잡혔습니다` : `두려는 수가 안전한지 ${c}번`, go: `safe/${c}`, count: c }); };
  const mixTask = (c) => tasks.push({ kind: 'puzzles', min: Math.round(c * 1.1), title: '섞어 풀기', sub: `이름 없이 ${c}문제${often ? `. 내 판에서 잦은 실수(${SLIPS[often[0]][2]})를 더 넣음` : ''}`, go: `puzzles/learned/${c}`, count: c });
  const lessonTask = () => { const l = nextLesson(s); if (l) tasks.push({ kind: 'lesson', min: 6, title: `수업: ${l.title}`, sub: l.unitName, go: `lesson/${l.id}`, id: l.id }); return l; };
  // 약한 주제 하나만 파고드는 묶음: 시간이 넉넉한 날과 수업을 다 끝낸 뒤에만
  const weakTask = () => { const t = often?.[0] ?? weakTheme(s, [nextLesson(s, 1)?.theme]); tasks.push({ kind: 'puzzles', min: 9, title: `퍼즐: ${THEMES[t].name}`, sub: '8문제', go: `puzzles/${t}/8`, theme: t, count: 8 }); };
  // 공부하는 날의 돌아가는 훈련. 내 판에서 흔들린 쪽(오프닝, 엔드게임)이 있으면 한 주에 한 번은 그것으로 바꾼다.
  const turn = week * 4 + [0, 1, 1, 2, 2, 3, 3][dow], shaky = slip.find(([k]) => k === 'open' || k === 'end')?.[0], main = dow === 5 && shaky ? { open: 'opening', end: 'endgame' }[shaky] : MAIN[turn % MAIN.length];

  if (game) {
    if (long) lessonTask();
    tasks.push(mainTask('bot', s, day), { kind: 'mine', min: 5, title: '내 실수 찾기', sub: '엔진 답을 보기 전에 먼저 짚어 보기', go: 'mine' });
    if (!short) safeTask();
    if (long) { mixTask(10); weakTask(); }
  } else {
    const lesson = lessonTask(), head = dow === 1 || dow === 5;
    if (!lesson && !short) weakTask();
    mixTask(long ? 10 : short || head ? 5 : 8); safeTask();
    if (!short) tasks.push(mainTask(main, s, day));
    if (long) { weakTask(); tasks.push(mainTask('bot', s, day)); }
    if (head && !short || long) tasks.push(headTask(HEAD[turn % HEAD.length]));
  }
  return { day, minutes: budget, tasks: tasks.filter((t, i) => tasks.findIndex((x) => x.go === t.go) === i).map((t) => ({ ...t, done: false })) };
}

// 오늘 과제가 없거나 날이 바뀌었으면 새로 만든다
export function todayPlan(s, day) {
  if (s.plan?.day !== day) s.plan = makePlan(s, day);
  return s.plan;
}
// 내일 과제 예고: 오늘 과제를 다 끝냈다고 치고 계산한다
export function previewPlan(s, nextDay) {
  const lessons = { ...s.lessons };
  for (const t of s.plan?.tasks ?? []) if (t.kind === 'lesson') lessons[t.id] = 1;
  return makePlan({ ...s, lessons }, nextDay);
}

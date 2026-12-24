// 하루 과제를 만든다. 같은 기록과 날짜면 항상 같은 과제가 나온다(순수 함수).
import { LESSONS } from '../data/lessons.js';
import { OPENINGS } from '../data/openings.js';
import { ENDGAMES } from '../data/endgames.js';
import { THEMES } from '../data/themes.js';
import { dueReviews, themeScore } from './store.js';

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

const MAIN = ['opening', 'endgame', 'bot', 'opening', 'convert', 'endgame', 'hold'];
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
  const n = dayNumber(day), budget = s.minutes, tasks = [];
  const due = dueReviews(s, day).length;
  if (due) tasks.push({ kind: 'review', min: Math.min(8, Math.ceil(due * 0.8)), title: '틀린 문제 복습', sub: `${Math.min(due, 10)}문제`, go: 'review', count: Math.min(due, 10) });
  const lesson = nextLesson(s);
  if (lesson) tasks.push({ kind: 'lesson', min: 6, title: `수업: ${lesson.title}`, sub: lesson.unitName, go: `lesson/${lesson.id}`, id: lesson.id });

  const sets = budget >= 60 ? 2 : 1, count = budget <= 15 ? 5 : 8;
  // 수업 주제를 먼저 연습하고, 그다음 약한 주제. 수업이 다 끝났으면 약한 주제만.
  const themes = [lesson?.theme && lesson.theme !== 'mix' ? lesson.theme : weakTheme(s)];
  // 내일 수업에서 풀 주제는 비켜 간다. 이틀 내리 같은 주제가 나오지 않게.
  const soon = nextLesson(s, 1)?.theme;
  while (themes.length < sets + 1) themes.push(weakTheme(s, [...themes, soon]));
  // 수업이 있는 날에도 이틀에 한 번은 약한 주제로
  const order = lesson && n % 2 ? [themes[1], themes[0], ...themes.slice(2)] : themes;
  for (const t of order.slice(0, sets)) tasks.push({ kind: 'puzzles', min: Math.round(count * 1.1), title: `퍼즐: ${THEMES[t].name}`, sub: `${count}문제`, go: `puzzles/${t}/${count}`, theme: t, count });

  if (budget > 15) tasks.push(mainTask(MAIN[n % MAIN.length], s, day));
  if (budget >= 60) tasks.push(mainTask(MAIN[n % MAIN.length] === 'bot' ? 'endgame' : 'bot', s, day));
  tasks.push(headTask(HEAD[n % HEAD.length]));
  return { day, minutes: budget, tasks: tasks.map((t) => ({ ...t, done: false })) };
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

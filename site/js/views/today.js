import { S, save, dayKey, addDays, streak, dueReviews } from '../store.js';
import { todayPlan, previewPlan, makePlan, isGameDay } from '../plan.js';
import { h, btn, link } from '../ui.js';

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const nice = (key) => { const [y, m, d] = key.split('-').map(Number); return `${m}월 ${d}일 ${WEEK[new Date(y, m - 1, d).getDay()]}요일`; };

function sheet(plan, { current, carbon } = {}) {
  return h('ol', { class: 'sheet' + (carbon ? ' carbon' : '') }, plan.tasks.map((t, i) => h('li', { class: t.done ? 'done' : t === current ? 'now' : '' },
    h('span', { class: 'no' }, `${i + 1}.`),
    h(carbon ? 'div' : 'a', { class: 'what', href: carbon ? null : '#/' + t.go }, h('strong', {}, t.title), h('span', { class: 'sub' }, t.sub)),
    h('span', { class: 'min' }, `${t.min}분`),
    !carbon && h('span', { class: 'mark', 'aria-label': t.done ? '끝냄' : '아직' }, t.done ? '✓' : ''))));
}

export default function today(el) {
  const day = dayKey();
  if (!S.placed) {
    el.append(h('section', { class: 'hello' }, h('h1', {}, '실력부터 재고 시작합니다'),
      h('p', {}, '문제 12개를 풀면 지금 실력에 맞는 과제가 만들어집니다. 맞히면 어려워지고 틀리면 쉬워집니다. 약 6분 걸립니다.'),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/test' }, '실력 재기'), btn('건너뛰고 1000점으로 시작', () => { S.placed = true; S.plan = null; save(); el.replaceChildren(); today(el); }))));
    return;
  }
  const plan = todayPlan(S, day), current = plan.tasks.find((t) => !t.done), left = plan.tasks.filter((t) => !t.done), n = plan.tasks.length;
  save();
  const redo = (minutes) => { S.minutes = minutes; const done = plan.tasks.filter((t) => t.done), p = makePlan(S, day); p.tasks = [...done, ...p.tasks.filter((t) => !done.some((d) => d.kind === t.kind && d.go === t.go))]; S.plan = p; save(); el.replaceChildren(); today(el); };

  el.append(
    h('section', { class: 'today' },
      h('div', { class: 'sheet-head' },
        h('div', {}, h('h1', {}, nice(day)), h('p', { class: 'label' }, `${isGameDay(S, day) ? '대국하는 날' : '공부하는 날'} · 대국은 화, 목, 토`), h('p', { class: 'sub' }, left.length ? `남은 과제 ${left.length}개, 약 ${left.reduce((a, t) => a + t.min, 0)}분` : '오늘 과제를 모두 끝냈습니다.')),
        h('dl', { class: 'facts' }, h('div', {}, h('dt', {}, '실력'), h('dd', {}, S.rating)), h('div', {}, h('dt', {}, '연속'), h('dd', {}, `${streak(S, day)}일`)), h('div', {}, h('dt', {}, '복습 대기'), h('dd', {}, dueReviews(S, day).length)))),
      sheet(plan, { current }),
      current ? h('div', { class: 'go' }, h('a', { class: 'btn primary big', href: '#/' + current.go }, plan.tasks.some((t) => t.done) ? `다음 과제: ${current.title}` : `첫 과제 시작: ${current.title}`))
        : h('div', { class: 'go' }, h('p', {}, '더 하고 싶다면 봇과 한 판 두거나 약한 주제를 풀어 보세요.'), h('div', { class: 'row' }, link('봇과 두기', 'play', 'btn'), link('퍼즐 고르기', 'puzzles', 'btn'))),
      h('div', { class: 'row minutes', role: 'group', 'aria-label': '하루 공부 시간' }, h('span', { class: 'sub' }, '하루 공부 시간'), ...[15, 30, 60].map((m) => btn(`${m}분`, () => redo(m), S.minutes === m ? 'on' : '', { 'aria-pressed': String(S.minutes === m) })))),
    h('section', { class: 'tomorrow' }, h('h2', {}, '내일 과제'), h('p', { class: 'sub' }, `${nice(addDays(day, 1))}. 오늘 결과에 따라 조금 바뀔 수 있습니다.`), sheet(previewPlan(S, addDays(day, 1)), { carbon: true })));
}

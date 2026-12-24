// 화면 공통 부품
import { S, save, dayKey } from './store.js';
import { todayPlan } from './plan.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
// 자식을 통째로 바꾼다. null·false 는 건너뛴다(replaceChildren 은 'false' 라고 써 버린다).
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
export const btn = (label, onclick, cls = '', props = {}) => h('button', { type: 'button', class: `btn ${cls}`, onclick, ...props }, label);
export const link = (label, to, cls = '') => h('a', { class: cls, href: '#/' + to }, label);
export const head = (title, sub, ...right) => h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, title), sub && h('p', { class: 'sub' }, sub)), right.length ? h('div', { class: 'row' }, right) : null);
export const say = (el, text, kind = '') => { el.className = 'say ' + kind; el.textContent = text; };
export const pct = (x) => (x === null || x === undefined ? '–' : Math.round(x) + '%');
export const shuffle = (a, random = Math.random) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// 짧은 소리. 파일 없이 만든다.
let audio;
const TONES = { move: [[210, 0.05]], take: [[150, 0.07], [90, 0.06]], good: [[523, 0.08], [784, 0.14]], bad: [[196, 0.12], [147, 0.18]], end: [[392, 0.1], [523, 0.1], [659, 0.2]] };
export function sound(name) {
  if (S.mute) return;
  try {
    audio ??= new AudioContext(); let t = audio.currentTime;
    for (const [f, d] of TONES[name]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = name === 'move' || name === 'take' ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + d); t += d * 0.8;
    }
  } catch { /* 소리를 못 내는 환경이면 조용히 둔다 */ }
}

// 과제 완료 표시. 같은 주소의 과제가 오늘 목록에 있으면 끝낸 것으로 한다.
export function finishTask(go) {
  const plan = todayPlan(S, dayKey()), t = plan.tasks.find((x) => !x.done && x.go === go);
  if (t) { t.done = true; S.days[plan.day] = plan.tasks.filter((x) => x.done).length; }
  save();
  return !!t;
}
export function nextTask() { return todayPlan(S, dayKey()).tasks.find((t) => !t.done) ?? null; }

// 한 활동을 끝낸 뒤의 카드: 결과 + 다음에 할 일
export function finishCard(title, lines, extra = []) {
  const n = nextTask();
  sound('end');
  const card = h('section', { class: 'finish' },
    h('h2', {}, title), ...lines.map((l) => (typeof l === 'string' ? h('p', {}, l) : l)),
    h('div', { class: 'next' },
      n ? [h('span', { class: 'label' }, '다음 과제'), h('strong', {}, n.title), h('span', { class: 'sub' }, `${n.sub} · 약 ${n.min}분`)]
        : [h('span', { class: 'label' }, '오늘 과제를 모두 끝냈습니다'), h('strong', {}, '내일 과제를 미리 볼 수 있습니다')]),
    h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/' + (n ? n.go : '') }, n ? '이어서 하기' : '오늘 화면으로'), ...extra));
  return card;
}

// 복사. 권한이 막힌 브라우저에서는 옛 방식으로, 그것도 안 되면 글을 띄워 직접 복사하게 한다. → 저절로 복사됐나
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 */ }
  const area = h('textarea', { rows: 7, readonly: true, 'aria-label': '복사할 글' }); area.value = text;
  const d = h('dialog', { class: 'ask' }, h('p', {}, '저절로 복사하지 못했습니다. 아래 글이 모두 골라져 있으니 Ctrl+C를 누르세요. 폰에서는 글을 길게 눌러 복사하세요.'), area, h('div', { class: 'row' }, btn('닫기', () => d.close(), 'primary')));
  d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); area.focus(); area.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* 직접 복사하게 둔다 */ }
  if (ok) d.close();
  return ok;
}

// 되돌릴 수 없는 일 앞에서 한 번 묻는 창
export function confirmBox(text, yes, onYes) {
  const d = h('dialog', { class: 'ask' }, h('p', {}, text), h('div', { class: 'row' }, btn(yes, () => { d.close(); onYes(); }, 'danger'), btn('그만두기', () => d.close())));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}

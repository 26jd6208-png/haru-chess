import { S, save, dayKey, recordPuzzle, gradeReview, dueReviews } from '../store.js';
import { THEMES } from '../../data/themes.js';
import { weakTheme, mixThemes } from '../plan.js';
import { h, fill, btn, head, link, finishTask, finishCard } from '../ui.js';
import { loadTheme, pick, playPuzzle } from '../puzzle.js';

const tabs = (now) => h('nav', { class: 'tabs', 'aria-label': '훈련' }, [['puzzles', '퍼즐'], ['train', '머리 훈련']].map(([k, t]) => h('a', { href: '#/' + k, 'aria-current': k === now ? 'page' : null }, t)));
export { tabs as trainTabs };

export function puzzles(el, [theme, count], query) {
  if (theme === 'learned') return learned(el, Math.max(1, Math.min(50, +count || 8)));
  if (theme) return session(el, theme, Math.max(1, Math.min(50, +count || 8)));
  const weak = weakTheme(S), due = dueReviews(S).length, groups = [...new Set(Object.values(THEMES).map((t) => t.group).filter(Boolean))];
  el.append(tabs('puzzles'), head('퍼즐', `지금 점수 ${S.rating}에 맞춰 냅니다.`),
    h('div', { class: 'cards' },
      h('a', { class: 'card', href: '#/review' }, h('strong', {}, '틀린 문제 복습'), h('span', { class: 'sub' }, due ? `${due}문제가 기다립니다` : `오늘은 없습니다. 쌓인 문제 ${S.review.length}개`)),
      h('a', { class: 'card', href: `#/puzzles/${weak}/8` }, h('strong', {}, `약한 주제: ${THEMES[weak].name}`), h('span', { class: 'sub' }, '맞힌 비율이 가장 낮거나 아직 안 푼 주제')),
      h('a', { class: 'card', href: '#/puzzles/learned/10' }, h('strong', {}, '섞어 풀기'), h('span', { class: 'sub' }, '배운 주제를 이름 없이 10문제')),
      h('a', { class: 'card', href: '#/safe/5' }, h('strong', {}, '두기 전 안전 확인'), h('span', { class: 'sub' }, '두려는 수가 안전한지 5번 확인')),
      h('a', { class: 'card', href: '#/rush' }, h('strong', {}, '3분 도전'), h('span', { class: 'sub' }, `세 번 틀리면 끝. 최고 ${S.best.rush ?? 0}문제`))),
    ...groups.map((g) => h('section', { class: 'unit' }, h('h2', {}, g), h('ul', { class: 'list grid' }, Object.entries(THEMES).filter(([, t]) => t.group === g).map(([k, t]) => {
      const [w, l] = S.themes[k] ?? [0, 0];
      return h('li', {}, link(t.name, `puzzles/${k}/8`), h('span', { class: 'sub' }, w + l ? `${Math.round((w / (w + l)) * 100)}%` : '새 주제'));
    })))));
}

// 섞어 풀기: 막 배운 주제 몇 문제만 이름을 알려 주고, 나머지는 무슨 주제인지 숨긴다
function learned(el, n) {
  return run(el, { title: '섞어 풀기', tip: '실전처럼 무슨 전술인지 모르고 풉니다. 체크, 잡기, 위협 순서로 보고, 푼 뒤에 이름을 고르세요.', go: `puzzles/learned/${n}` }, async () => {
    const list = [];
    for (const { theme, named } of mixThemes(S, n)) { const p = pick(await loadTheme(theme), S.rating, 1, { ...S.seen, ...Object.fromEntries(list.map((x) => [x.id, 1])) })[0]; list.push({ ...p, named }); }
    return list;
  });
}
function session(el, theme, n) {
  const t = THEMES[theme]; if (!t) { location.hash = '#/puzzles'; return; }
  return run(el, { title: t.name, tip: t.tip, go: `puzzles/${theme}/${n}` }, async () => pick(await loadTheme(theme), S.rating, n).map((p) => ({ ...p, named: true })));
}
function run(el, t, make) {
  const host = h('div'), dots = h('div', { class: 'dots', 'aria-hidden': 'true' }); el.append(head(t.title, t.tip), dots, host);
  let live = true;
  (async () => {
    try {
      const list = await make(), before = S.rating, res = []; if (!live) return;
      for (const [i, p] of list.entries()) {
        fill(dots, ...list.map((_, k) => h('i', { class: k < i ? (res[k] ? 'ok' : 'no') : k === i ? 'cur' : '' })));
        const r = await playPuzzle(host, p, { ask: !p.named, title: `${i + 1} / ${list.length} · ${!p.named || t.title === THEMES[p.theme].name ? '' : `새로 배운 주제: ${THEMES[p.theme].name} · `}난이도 ${p.rating}` });
        if (!live) return;
        res.push(r.won); recordPuzzle(p, p.theme, r.won);
      }
      fill(dots, ...res.map((ok) => h('i', { class: ok ? 'ok' : 'no' })));
      finishTask(t.go);
      const ok = res.filter(Boolean).length, d = S.rating - before;
      fill(host, finishCard(`${list.length}문제 가운데 ${ok}문제를 한 번에 맞혔습니다`, [`실력 점수 ${before} → ${S.rating} (${d >= 0 ? '+' : '−'}${Math.abs(d)})`, ok < list.length ? '틀린 문제는 내일부터 복습에 나옵니다.' : '모두 맞혔습니다. 다음에는 조금 더 어려워집니다.'], [btn('같은 주제 더 풀기', () => { el.replaceChildren(); el.stop = session(el, theme, n); })]));
    } catch (e) { fill(host, h('p', { class: 'say bad' }, e.message)); }
  })();
  return () => { live = false; host.stop?.(); };
}

export function review(el) {
  const list = dueReviews(S).slice(0, 10), host = h('div'); let live = true;
  el.append(head('틀린 문제 복습', '맞히면 1, 3, 7, 16, 35일 간격으로 멀어지고, 끝까지 맞히면 졸업합니다.'), host);
  if (!list.length) { finishTask('review'); host.append(h('p', { class: 'empty' }, S.review.length ? `오늘 복습할 문제가 없습니다. 다음은 ${S.review.map((r) => r.due).sort()[0]}입니다.` : '틀린 문제가 아직 없습니다. 퍼즐을 풀거나 봇과 두면 놓친 장면이 여기 모입니다.'), h('div', { class: 'row' }, link('퍼즐 풀러 가기', 'puzzles', 'btn primary'))); return; }
  (async () => {
    let ok = 0;
    for (const [i, p] of list.entries()) { const r = await playPuzzle(host, p, { ask: true, title: `${i + 1} / ${list.length}${p.theme ? '' : p.kind === 'mistake' ? ' · 내 판에서' : ' · 안전 확인'}` }); if (!live) return; ok += r.won; gradeReview(p.id, r.won); }
    finishTask('review');
    fill(host, finishCard(`${list.length}문제 가운데 ${ok}문제를 기억했습니다`, [ok === list.length ? '모두 다음 간격으로 넘어갔습니다.' : '틀린 문제는 내일 다시 나옵니다.']));
  })();
  return () => { live = false; host.stop?.(); };
}

export function rush(el) {
  const host = h('div'), clock = h('strong', { class: 'clock' }, '3:00'), info = h('span', { class: 'sub' }); let live = true, tick;
  el.append(head('3분 도전', '쉬운 문제부터 점점 어려워집니다. 세 번 틀리면 끝납니다.', clock), info, host);
  const go = async () => {
    try {
      const pool = await loadTheme('mix'); let ok = 0, bad = 0, level = 650; const end = Date.now() + 180000, used = {};
      const over = () => bad >= 3 || Date.now() >= end;
      const finish = () => { if (!live) return; live = false; clearInterval(tick); host.stop?.(); const best = S.best.rush ?? 0, rec = ok > best; if (rec) S.best.rush = ok; save(); clock.textContent = '끝'; info.textContent = ''; fill(host, finishCard(`${ok}문제를 맞혔습니다`, [rec ? '새 최고 기록입니다.' : `최고 기록은 ${best}문제입니다.`], [btn('다시 도전', () => { el.replaceChildren(); el.stop = rush(el); })])); };
      tick = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (!s) finish(); }, 250);
      while (live && !over()) {
        info.textContent = `맞힘 ${ok} · 틀림 ${bad}/3`;
        const p = pick(pool, level, 1, used)[0]; used[p.id] = 1;
        const r = await playPuzzle(host, p, { quick: true, tip: false, title: `난이도 ${p.rating}` }); if (!live) return;
        r.won ? (ok++, level += 55) : bad++;
      }
      finish();
    } catch (e) { fill(host, h('p', { class: 'say bad' }, e.message)); }
  };
  host.append(h('div', { class: 'row' }, btn('시작', go, 'primary big')));
  return () => { live = false; clearInterval(tick); host.stop?.(); };
}

export function placement(el) {
  const host = h('div'), N = 12; let live = true;
  el.append(head('실력 재기', '모르겠으면 해답 보기를 눌러도 됩니다. 정확한 점수를 위해 찍지 말고 두세요.'), host);
  (async () => {
    try {
      const pool = await loadTheme('mix'), used = {}; let level = 1000, step = 220;
      for (let i = 0; i < N; i++) {
        const p = pick(pool, level, 1, used)[0]; used[p.id] = 1;
        const r = await playPuzzle(host, p, { title: `${i + 1} / ${N}`, tip: false }); if (!live) return;
        level = Math.max(600, Math.min(2100, level + (r.won ? step : -step))); step = Math.max(45, step * 0.8); S.seen[p.id] = 1;
      }
      S.rating = Math.round(level); S.placed = true; S.plan = null; S.history = [[dayKey(), S.rating]]; save();
      fill(host, finishCard(`시작 점수는 ${S.rating}입니다`, ['이 점수에 맞춰 과제를 만들었습니다. 퍼즐을 풀 때마다 조금씩 바뀝니다.']));
    } catch (e) { fill(host, h('p', { class: 'say bad' }, e.message)); }
  })();
  return () => { live = false; host.stop?.(); };
}

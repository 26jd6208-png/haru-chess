import { S, save, dayKey, addDays, streak, replaceState, fresh } from '../store.js';
import { THEMES } from '../../data/themes.js';
import { LESSONS } from '../../data/lessons.js';
import { h, btn, head, link, confirmBox } from '../ui.js';
import { me, enabled } from '../account.js';
import { backup, readFile } from './move.js';

export default function stats(el) {
  const today = dayKey(), acc = S.games.filter((g) => g.acc).map((g) => g.acc[g.side[0]]);
  const themes = Object.entries(S.themes).filter(([k, [w, l]]) => THEMES[k] && w + l >= 1).map(([k, [w, l]]) => [k, w / (w + l)]).sort((a, b) => a[1] - b[1]);
  const fact = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
  el.append(head('기록', me ? `${me.nick} 계정에 저장됩니다.` : enabled ? '기록은 이 기기에만 있습니다. 로그인하면 다른 기기에서도 이어집니다.' : '기록은 이 브라우저에만 저장됩니다. 다른 기기로 옮길 수 있습니다.'),
    h('dl', { class: 'facts wide' }, fact('실력 점수', S.rating), fact('연속', `${streak()}일`), fact('푼 문제', S.solved), fact('끝낸 수업', `${Object.keys(S.lessons).length}/${LESSONS.length}`), fact('대국 정확도', acc.length ? Math.round(acc.reduce((a, b) => a + b, 0) / acc.length) + '%' : '–'), fact('3분 도전', S.best.rush ?? '–')),
    h('section', {}, h('h2', {}, '한 판에 크게 실수한 횟수'), slipChart(S.games.filter((g) => g.slip && ['bot', 'blind'].includes(g.kind)).slice(0, 12).reverse())),
    h('section', {}, h('h2', {}, '실력 점수 변화'), S.history.length > 1 ? line(S.history.slice(-60)) : h('p', { class: 'empty' }, '이틀 이상 퍼즐을 풀면 그래프가 그려집니다.')),
    h('section', {}, h('h2', {}, '최근 12주'), calendar(today)),
    h('section', {}, h('h2', {}, '주제별 정답률'), h('p', { class: 'sub' }, '약한 주제가 위에 있습니다. 최근에 푼 문제일수록 더 크게 반영됩니다.'), themes.length ? h('ul', { class: 'bars' }, themes.map(([k, v]) => h('li', {}, link(THEMES[k].name, `puzzles/${k}/8`), h('span', { class: 'bar' }, h('i', { style: `width:${Math.round(v * 100)}%` })), h('span', { class: 'num' }, Math.round(v * 100) + '%')))) : h('p', { class: 'empty' }, '퍼즐을 풀면 여기에 나옵니다.')),
    h('section', {}, h('h2', {}, '설정과 백업'), h('div', { class: 'row' }, link('기기끼리 옮기기', 'move', 'btn primary'), enabled && link(me ? '계정' : '로그인', 'account', 'btn'),
      btn(S.mute ? '소리 켜기' : '소리 끄기', () => { S.mute = !S.mute; save(); el.replaceChildren(); stats(el); }), h('a', { class: 'btn', href: '#/test' }, '실력 다시 재기'), btn('파일로 백업', backup),
      h('label', { class: 'btn' }, '백업 불러오기', h('input', { type: 'file', accept: '.json,application/json', class: 'hidden-file', onchange: async (e) => { const f = e.target.files[0]; if (!f) return; try { const next = await readFile(f); confirmBox(`백업(실력 ${next.rating}점, 푼 문제 ${next.solved}개)으로 바꿀까요? 지금 기록은 사라집니다.`, '백업으로 바꾸기', () => { replaceState(next); el.replaceChildren(); stats(el); }); } catch (x) { msg.textContent = x.message; } } })),
      btn('기록 모두 지우기', () => confirmBox((me ? '계정에 저장된 것까지 ' : '') + '모든 기록을 지울까요? 되돌릴 수 없습니다. 먼저 백업해 두는 것이 좋습니다.', '모두 지우기', () => { replaceState(fresh()); location.hash = '#/'; }), 'danger-line'))));
  const msg = h('p', { class: 'say bad' }); el.append(msg);
}
// 실전이 나아지는지 보는 숫자. 퍼즐 점수는 올라도 이것이 안 줄면 배운 것을 못 쓰고 있는 것이다.
function slipChart(gs) {
  if (!gs.length) return h('p', { class: 'empty' }, '봇과 한 판 두고 분석하면 여기에 나옵니다. 줄어들수록 좋습니다.');
  const top = Math.max(1, ...gs.map((g) => g.slip.big)), avg = (a) => (a.reduce((n, g) => n + g.slip.big, 0) / a.length).toFixed(1), late = gs.slice(-5), old = gs.slice(0, -5).slice(-5);
  return [h('p', { class: 'sub' }, `최근 ${late.length}판 평균 ${avg(late)}번${old.length > 2 ? `, 그 전 ${old.length}판 평균 ${avg(old)}번` : ''}. 줄어들수록 좋습니다.`),
    h('ol', { class: 'slips' }, gs.map((g) => h('li', { title: `${g.date} ${g.bot}: 큰 실수 ${g.slip.big}번` }, h('a', { href: '#/game/' + g.id, 'aria-label': `${g.date} ${g.bot} 대국, 큰 실수 ${g.slip.big}번` }, h('b', {}, g.slip.big), h('i', { style: `height:${(g.slip.big / top) * 90}px` }), h('span', {}, g.date.slice(5).replace('-', '/'))))))];
}
function line(data) {
  const W = 800, H = 180, vs = data.map((d) => d[1]), lo = Math.floor((Math.min(...vs) - 20) / 50) * 50, hi = Math.ceil((Math.max(...vs) + 20) / 50) * 50;
  const x = (i) => (i / (data.length - 1)) * W, y = (v) => H - ((v - lo) / (hi - lo)) * H, path = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[1]).toFixed(1)}`).join('');
  const fig = h('figure', { class: 'graph rating' }), tip = h('div', { class: 'tip', hidden: true }), dot = h('i', { class: 'dot plain', hidden: true });
  fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="실력 점수가 ${vs[0]}에서 ${vs.at(-1)}(으)로 바뀌었습니다."><line class="mid" x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}"/><path class="ln" d="${path}"/></svg>`;
  fig.append(tip, dot, h('span', { class: 'cap hi' }, String(hi)), h('span', { class: 'cap lo' }, String(lo)), h('span', { class: 'end' }, String(vs.at(-1))));
  fig.addEventListener('pointermove', (e) => { const r = fig.getBoundingClientRect(), i = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left) / r.width) * (data.length - 1)))), px = (x(i) / W) * 100; tip.hidden = dot.hidden = false; tip.style.left = Math.min(90, Math.max(8, px)) + '%'; dot.style.left = px + '%'; dot.style.top = (y(data[i][1]) / H) * 100 + '%'; tip.textContent = `${data[i][0]} · ${data[i][1]}점`; });
  fig.addEventListener('pointerleave', () => { tip.hidden = dot.hidden = true; });
  return fig;
}
function calendar(today) {
  const [y, m, d] = today.split('-').map(Number), dow = new Date(y, m - 1, d).getDay(), cells = [];
  for (let i = 83 - (6 - dow); i >= 0; i--) { const k = addDays(today, -i), n = S.days[k] ?? 0; cells.push(h('i', { class: 'd' + Math.min(4, n), title: `${k}: 과제 ${n}개` })); }
  return h('div', { class: 'cal', role: 'img', 'aria-label': `최근 12주 동안 ${Object.keys(S.days).filter((k) => k > addDays(today, -84)).length}일 공부했습니다.` }, cells);
}

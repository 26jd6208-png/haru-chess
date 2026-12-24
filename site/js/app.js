import { S, load, broken } from './store.js';
import { h, fill } from './ui.js';
import today from './views/today.js';
import { lessons, lesson, openings, opening, endgames, endgame } from './views/learn.js';
import { puzzles, review, rush, placement } from './views/puzzles.js';
import train from './views/train.js';
import play from './views/play.js';
import analysis, { games, game } from './views/analysis.js';
import stats from './views/stats.js';

const ROUTES = { '': today, lessons, lesson, openings, opening, endgames, endgame, puzzles, review, rush, test: placement, train, play, analysis, games, game, stats };
const NAV = [['', '오늘', ['']], ['lessons', '배우기', ['lessons', 'lesson', 'openings', 'opening', 'endgames', 'endgame']], ['puzzles', '훈련', ['puzzles', 'review', 'rush', 'train']], ['play', '대국', ['play', 'analysis', 'games', 'game']], ['stats', '기록', ['stats', 'test']]];
const main = document.getElementById('view'), nav = document.getElementById('nav');
let leave;

function route() {
  leave?.(); if (main.firstChild?.stop) main.firstChild.stop(); leave = null;
  const [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?'), [name, ...args] = path.split('/').map(decodeURIComponent);
  const view = ROUTES[name] ?? today, el = h('div', { class: 'view v-' + (name || 'today') });
  fill(nav, ...NAV.map(([to, label, names]) => h('a', { href: '#/' + to, 'aria-current': names.includes(name) ? 'page' : null }, label)));
  fill(main, el); window.scrollTo(0, 0);
  const out = view(el, args, new URLSearchParams(qs));
  if (typeof out === 'function') leave = out; else if (out?.then) out.then((f) => { if (typeof f === 'function') { if (el.isConnected) leave = f; else f(); } });
  document.title = (el.querySelector('h1')?.textContent ?? '오늘의 과제') + ' · 하루 체스';
}
load();
if (broken) document.body.prepend(h('p', { class: 'warn' }, '저장된 기록을 읽지 못해 새 기록으로 시작했습니다. 읽지 못한 기록은 따로 남겨 두었습니다.'));
addEventListener('hashchange', route);
route();

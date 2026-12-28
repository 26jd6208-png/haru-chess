import { S, load, broken } from './store.js';
import { h, fill } from './ui.js';
import today from './views/today.js';
import { lessons, lesson, openings, opening, endgames, endgame } from './views/learn.js';
import { puzzles, review, rush, placement } from './views/puzzles.js';
import train from './views/train.js';
import safe from './views/safe.js';
import play from './views/play.js';
import analysis, { games, game, mine } from './views/analysis.js';
import stats from './views/stats.js';
import account from './views/account.js';
import move from './views/move.js';
import * as A from './account.js';

const ROUTES = { '': today, lessons, lesson, openings, opening, endgames, endgame, puzzles, review, rush, safe, mine, test: placement, train, play, analysis, games, game, stats, account, move };
const NAV = [['', '오늘', ['']], ['lessons', '배우기', ['lessons', 'lesson', 'openings', 'opening', 'endgames', 'endgame']], ['puzzles', '훈련', ['puzzles', 'review', 'rush', 'safe', 'train']], ['play', '대국', ['play', 'analysis', 'games', 'game', 'mine']], ['stats', '기록', ['stats', 'test', 'account', 'move']]];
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
const who = document.getElementById('who');
if (A.enabled) { const paint = () => fill(who, h('a', { href: '#/account', class: A.status.bad ? 'bad' : null, title: A.status.text || null }, A.me ? A.me.nick : '로그인')); A.watch(paint); setTimeout(paint, 0); addEventListener('hashchange', paint); }
else fill(who, h('a', { href: '#/move' }, '기록 옮기기'));
addEventListener('hashchange', route);
// 다른 기기의 기록을 받으면 다시 그린다. 문제를 풀거나 두는 중에는 건드리지 않는다.
A.boot(() => { if (/^#?\/?(stats|lessons|openings|endgames|games|puzzles|train)?$/.test(location.hash)) route(); });
route();

import { S, save, dayKey } from '../store.js';
import { BOTS, botMove } from '../engine.js';
import { h, fill, btn, head, link, finishTask, finishCard } from '../ui.js';
import { playGame } from '../game.js';
import { Chess } from '../../vendor/chess.js';

const START = new Chess().fen();
export const playTabs = (now) => h('nav', { class: 'tabs', 'aria-label': '대국' }, [['play', '봇과 두기'], ['analysis', '분석판'], ['games', '지난 판']].map(([k, t]) => h('a', { href: '#/' + k, 'aria-current': k === now ? 'page' : null }, t)));
// 내 점수보다 조금 약하거나 비슷한 봇이 가장 재미있고 배울 것도 많다
export const fitBot = (rating) => [...BOTS].sort((a, b) => Math.abs(a.elo - rating + 100) - Math.abs(b.elo - rating + 100))[0];

export function saveGame(r, bot, kind) {
  const g = { id: Date.now().toString(36), date: dayKey(), bot: bot.name, elo: bot.elo, side: r.side, result: r.result, reason: r.reason, start: r.startFen, sans: r.sans, kind };
  S.games.unshift(g); S.games = S.games.slice(0, 30); save();
  return g;
}

export default function play(el, [mode], query) {
  if (mode === 'convert' || mode === 'hold') return special(el, mode);
  const host = h('div'); let g, fen = query.get('fen'), blind = !!query.get('blind'), side = query.get('side') || 'white', bot = BOTS.find((b) => b.id === S.bot) ?? fitBot(S.rating);
  if (fen) { try { fen = new Chess(fen).fen(); } catch { fen = null; } }
  el.append(playTabs('play'), host);
  function menu() {
    const pick = (cur, set, list) => h('div', { class: 'row', role: 'group' }, list.map(([v, t]) => btn(t, () => { set(v); menu(); }, cur === v ? 'on' : '', { 'aria-pressed': String(cur === v) })));
    fill(host, head('봇과 두기', '끝나면 수마다 기호와 해설을 붙여 분석합니다.'),
      h('div', { class: 'bots', role: 'group', 'aria-label': '봇 고르기' }, BOTS.map((b) => h('button', { type: 'button', class: 'bot' + (b === bot ? ' on' : ''), 'aria-pressed': String(b === bot), onclick: () => { bot = b; menu(); } }, h('strong', {}, b.name), h('span', { class: 'num' }, `약 ${b.elo}`), h('span', { class: 'sub' }, b.about), b === fitBot(S.rating) && h('span', { class: 'label' }, '추천')))),
      h('div', { class: 'opts' }, h('div', {}, h('p', { class: 'label' }, '내 색'), pick(side, (v) => { side = v; }, [['white', '백'], ['black', '흑'], ['random', '아무거나']])),
        h('div', {}, h('p', { class: 'label' }, '보이는 방식'), pick(blind, (v) => { blind = v; }, [[false, '보통'], [true, '말 숨기기']]))),
      fen && h('p', { class: 'sub' }, '골라 온 국면에서 시작합니다. ', btn('처음 국면으로', () => { fen = null; menu(); })),
      h('div', { class: 'row' }, btn('대국 시작', start, 'primary big')),
      h('div', { class: 'cards' }, h('a', { class: 'card', href: '#/play/convert' }, h('strong', {}, '이점 살리기'), h('span', { class: 'sub' }, '유리한 국면을 끝까지 이기는 연습')), h('a', { class: 'card', href: '#/play/hold' }, h('strong', {}, '불리한 국면 버티기'), h('span', { class: 'sub' }, '지고 있는 판에서 20수 살아남기'))));
  }
  function start() {
    S.bot = bot.id; save(); g?.stop();
    const mine = side === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : side;
    g = playGame(host, { fen: fen ?? START, side: mine, title: `${bot.name} (약 ${bot.elo})`, sub: blind ? '말이 보이지 않습니다. 기보를 보며 떠올리세요.' : bot.about, blind, reply: (f, sig) => botMove(f, bot, sig),
      onEnd: (r) => {
        if (r.sans.length < 4) { host.append(h('section', { class: 'finish' }, h('p', {}, '너무 짧아서 기록하지 않았습니다.'), h('div', { class: 'row' }, btn('다시 두기', start, 'primary'), btn('봇 고르기', menu)))); return; }
        const saved = saveGame(r, bot, blind ? 'blind' : 'bot'); finishTask('play');
        const card = finishCard(r.reason, ['이제 분석할 차례입니다. 어디서 기울었는지 먼저 스스로 짚어 보고 확인하세요.'], [btn('다시 두기', start), btn('봇 고르기', menu)]);
        card.querySelector('.row').prepend(link('경기 분석 보기', 'game/' + saved.id, 'btn primary')); host.append(card); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } });
  }
  menu();
  return () => g?.stop();
}

function special(el, mode) {
  const convert = mode === 'convert', host = h('div'); let g, live = true;
  el.append(playTabs('play'), head(convert ? '이점 살리기' : '불리한 국면 버티기', convert ? '이미 유리합니다. 말을 바꾸고, 상대 위협을 없애고, 끝까지 이기세요.' : '지고 있습니다. 위협을 만들고 큰 말을 남겨 20수를 버티세요. 비기거나 이기면 더 좋습니다.'), host);
  fetch(new URL('../../data/positions.json', import.meta.url)).then((r) => r.json()).then((all) => {
    const list = all[mode], bot = BOTS[Math.min(BOTS.length - 1, BOTS.indexOf(fitBot(S.rating)) + 1)];
    const run = () => {
      if (!live) return; g?.stop(); const n = S.memory[mode] ?? 0, p = list[n % list.length], side = p.side === 'w' ? 'white' : 'black';
      g = playGame(host, { fen: p.fen, side, title: `${side === 'white' ? '백' : '흑'}으로 ${convert ? '이기기' : '버티기'}`, sub: `상대: ${bot.name} (약 ${bot.elo}). 지금 평가는 내 쪽으로 ${p.cp > 0 ? '+' : '−'}${Math.abs(p.cp / 100).toFixed(1)}입니다.`, goal: convert ? 'win' : null, hold: convert ? 0 : 20, reply: (f, sig) => botMove(f, bot, sig),
        onEnd: (r) => {
          const ok = convert ? r.result === 'win' : r.result !== 'loss'; if (ok) S.memory[mode] = n + 1;
          const saved = r.sans.length >= 4 ? saveGame(r, bot, mode) : null; finishTask('play/' + mode); save();
          const card = finishCard(ok ? '성공했습니다' : '아쉽습니다', [r.reason, ok ? '다음에는 더 어려운 국면이 나옵니다.' : '같은 국면에 다시 도전할 수 있습니다.'], [btn(ok ? '다음 국면' : '다시 도전', run)]);
          if (saved) card.querySelector('.row').prepend(link('경기 분석 보기', 'game/' + saved.id, 'btn')); host.append(card); card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } });
    };
    run();
  }).catch((e) => fill(host, h('p', { class: 'say bad' }, '국면 자료를 받지 못했습니다. ' + e.message)));
  return () => { live = false; g?.stop(); };
}

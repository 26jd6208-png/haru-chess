// 푼 뒤에 "어떤 전술이었나" 묻기. 자료에는 주제가 하나만 적혀 있어 다른 전술도 섞여 있을 수 있다.
// 그래서 판에서 "이 전술일 수 없다"고 확인된 것만 오답 보기로 쓴다. 화면을 모른다.
import { Chess } from '../vendor/chess.js';
import { exchange, VALUE } from './review.js';

export const NAMES = { mate: '체크메이트', fork: '포크', pin: '핀', skewer: '스큐어', discoveredAttack: '디스커버드 어택', doubleCheck: '더블 체크', hangingPiece: '공짜 말 잡기', capturingDefender: '수비수 없애기', promotion: '폰 승진' };
const MATES = ['mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'smotheredMate'];
export const tacticOf = (theme) => (MATES.includes(theme) ? 'mate' : NAMES[theme] ? theme : null);

const LINES = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }; LINES.q = [...LINES.b, ...LINES.r];
const pieces = (c) => c.board().flat().filter(Boolean);
// side 의 긴 말이 상대 말 두 개를 한 줄로 꿰고 있나 (핀이나 스큐어의 조건)
function lined(c, side) {
  return pieces(c).some((p) => p.color === side && LINES[p.type]?.some(([dx, dy]) => {
    let x = p.square.charCodeAt(0), y = +p.square[1], hit = 0;
    for (;;) { x += dx; y += dy; if (x < 97 || x > 104 || y < 1 || y > 8) return false; const q = c.get(String.fromCharCode(x) + y); if (!q) continue; if (q.color === side) return false; if (++hit === 2) return true; }
  }));
}
// p: {fen, moves} 첫 수는 상대 수 → 이 수순에서 있을 수 없는 전술 이름들
export function cannotBe(p) {
  const c = new Chess(p.fen), ms = p.moves.split(' '), can = new Set();
  for (const [i, u] of ms.entries()) {
    const mine = i % 2 === 1, side = c.turn(), before = c.fen(), foes = pieces(c).filter((q) => q.color !== side), seen = mine && new Map(foes.map((q) => [q.square, c.attackers(q.square, side)]));
    if (lined(c, mine ? side : side === 'w' ? 'b' : 'w')) { can.add('pin'); can.add('skewer'); }
    const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (!mine) continue;
    const left = pieces(c).filter((q) => q.color !== side), king = left.find((q) => q.type === 'k');
    if (lined(c, side)) { can.add('pin'); can.add('skewer'); }
    if (left.filter((q) => c.attackers(q.square, side).includes(m.to)).length > 1) can.add('fork');
    if (left.some((q) => c.attackers(q.square, side).some((a) => a !== m.to && !seen.get(q.square)?.includes(a)))) can.add('discoveredAttack');
    if (c.attackers(king.square, side).length > 1) can.add('doubleCheck');
    if (m.captured) { can.add('capturingDefender'); if (exchange(before, m.to) >= Math.min(VALUE[m.captured], 1)) can.add('hangingPiece'); }
    if (m.piece === 'p') can.add('promotion');
  }
  if (c.isCheckmate()) can.add('mate');
  return Object.keys(NAMES).filter((k) => !can.has(k));
}
// → [맞는 이름, 보기 셋 이상] 또는 물을 수 없으면 null
export function question(p, theme, random = Math.random) {
  const right = tacticOf(theme); if (!right) return null;
  const wrong = cannotBe(p).filter((k) => k !== right).map((k) => [random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
  return wrong.length < 2 ? null : { right, options: [right, ...wrong].map((k) => [random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]) };
}

// 경기 분석: 수마다 기호를 붙이고 왜 좋은지/나쁜지 한국어로 풀어 쓴다. 화면을 모른다.
import { Chess } from '../vendor/chess.js';

export const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };
const other = (c) => (c === 'w' ? 'b' : 'w');
export const bookKey = (fen) => fen.split(' ').slice(0, 2).join(' ');

// 기호표. order 는 요약표 순서
export const MARKS = {
  brilliant:  { sign: '!!', name: '묘수',        about: '말을 내주면서 가장 좋은 결과를 얻은 수' },
  great:      { sign: '!',  name: '결정적인 수', about: '이 수 하나만 형세를 지키는 수' },
  best:       { sign: '★',  name: '최선',        about: '엔진이 고른 첫 번째 수' },
  excellent:  { sign: '✓✓', name: '훌륭함',      about: '최선과 거의 차이가 없는 수' },
  good:       { sign: '✓',  name: '좋음',        about: '조금 더 나은 수가 있지만 괜찮은 수' },
  book:       { sign: '책', name: '오프닝 이론', about: '알려진 오프닝 수순' },
  forced:     { sign: '□',  name: '외길',        about: '둘 수 있는 수가 하나뿐' },
  inaccuracy: { sign: '?!', name: '부정확',      about: '이점을 조금 흘린 수' },
  mistake:    { sign: '?',  name: '실수',        about: '형세가 눈에 띄게 나빠진 수' },
  miss:       { sign: '✕',  name: '놓친 기회',   about: '상대 실수를 벌주지 못한 수' },
  blunder:    { sign: '??', name: '큰 실수',     about: '승패가 바뀔 만한 수' },
};
export const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder'];

export const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
// Lichess 가 공개한 식: 승률 손실 → 수 하나의 정확도
export const moveAccuracy = (loss) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669));

const material = (c, side) => c.board().flat().reduce((n, p) => n + (p ? (p.color === side ? 1 : -1) * VALUE[p.type] : 0), 0);
const parse = (uci) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
const pieces = (c, side) => c.board().flat().filter((p) => p && p.color === side);

// 받침 있으면 앞, 없으면 뒤: josa('룩','을','를')
// 기보(Qb3+)도 읽는 소리대로: 1·3·6·7·8 은 받침이 있다
function coda(word) {
  const w = word.replace(/[+#]+$/, ''), ch = w.at(-1);
  if ('178'.includes(ch)) return 8;            // ㄹ 받침
  if ('36QBR'.includes(ch)) return 1;            // 삼, 육, 퀸, 비숍, 룩
  const code = ch.charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 ? code % 28 : 0;
}
export const josa = (word, a, b) => word + (coda(word) ? a : b);
export const ro = (word) => word + (coda(word) && coda(word) !== 8 ? '으로' : '로');

// 엔진 수순을 실제로 두어 본 결과: SAN 목록, 말 손익(side 기준), 메이트 여부
export function follow(fen, pv, side, max = 8) {
  const c = new Chess(fen), start = material(c, side), sans = [];
  let gain = 0;
  for (const [i, uci] of pv.slice(0, max).entries()) {
    let m; try { m = c.move(parse(uci)); } catch { break; }
    sans.push(m.san);
    // 잡고 되잡는 도중의 값은 믿을 수 없다. 조용한 수 뒤에만 값을 읽는다.
    if (!m.captured && !m.promotion || i === max - 1) gain = material(c, side) - start;
  }
  if (c.isCheckmate()) gain = material(c, side) - start;
  return { sans, gain, mate: c.isCheckmate(), end: c };
}

// 한 칸에서 서로 잡을 때 먼저 잡는 쪽의 이익 (가장 싼 말부터, 핀은 chess.js 가 걸러 줌)
// moves({verbose}) 는 수마다 FEN 을 만들어 느리므로 공격하는 말만 골라 하나씩 두어 본다.
export function exchange(fen, square) {
  const c = new Chess(fen);
  const take = () => {
    const target = c.get(square); if (!target) return 0;
    const from = c.attackers(square, c.turn()).sort((a, b) => (VALUE[c.get(a).type] || 99) - (VALUE[c.get(b).type] || 99));
    for (const f of from) {
      try { c.move({ from: f, to: square, promotion: 'q' }); } catch { continue; }   // 핀에 걸려 못 잡는 말
      const gain = Math.max(0, VALUE[target.type] - take()); c.undo(); return gain;
    }
    return 0;
  };
  return c.get(square)?.color === c.turn() ? 0 : take();
}
// 차례를 넘긴 것처럼 본 국면. 체크 중이면 만들 수 없다.
function asTurn(fen, turn) {
  const f = fen.split(' '); f[1] = turn; f[3] = '-';
  try { const c = new Chess(f.join(' ')); return c.isAttacked(pieces(c, other(turn)).find((p) => p.type === 'k').square, turn) ? null : f.join(' '); } catch { return null; }
}
// side 의 말 가운데 지금 상대가 이익을 보며 잡을 수 있는 것들
export function hanging(fen, side) {
  const f = asTurn(fen, other(side)); if (!f) return [];
  const c = new Chess(f);
  return pieces(c, side).filter((p) => p.type !== 'k').map((p) => ({ ...p, loss: exchange(f, p.square) })).filter((p) => p.loss > 0).sort((a, b) => b.loss - a.loss);
}
// 옮긴 말이 새로 공격하게 된, 잡으면 이득인 대상들
function targets(c, square, side) {
  const me = c.get(square); if (!me) return [];
  return pieces(c, other(side)).filter((p) => c.attackers(p.square, side).includes(square))
    .filter((p) => p.type === 'k' || VALUE[p.type] > VALUE[me.type] || !c.isAttacked(p.square, other(side)));
}
const list = (ps) => ps.map((p) => `${p.square} ${NAME[p.type]}`).join(', ');

// 수 하나가 하는 일을 말로. 확실히 판에서 읽히는 것만 말한다.
// retake: 바로 앞에서 상대가 말을 잡은 칸 (되잡기인지 알기 위해)
export function describe(fen, san, retake) {
  const before = new Chess(fen), side = before.turn(), c = new Chess(fen), m = c.move(san), out = [];
  if (c.isCheckmate()) return ['체크메이트입니다'];
  const threatened = hanging(fen, side), after = c.fen();
  if (m.captured) {
    const g = VALUE[m.captured] - exchange(after, m.to);
    if (m.to === retake) out.push(`${josa(NAME[m.captured], '을', '를')} 되잡습니다`);
    else out.push(g >= VALUE[m.captured] ? `지켜지지 않은 ${m.to} ${josa(NAME[m.captured], '을', '를')} 잡습니다` : g > 0 ? `${josa(NAME[m.captured], '을', '를')} 잡아 이득을 봅니다` : g === 0 ? `${josa(NAME[m.captured], '을', '를')} 같은 값으로 바꿉니다` : `${josa(NAME[m.captured], '을', '를')} 잡고 대신 더 큰 말을 내줍니다`);
  }
  if (m.promotion) out.push(`폰이 ${josa(NAME[m.promotion], '이', '가')} 됩니다`);
  if (m.san.startsWith('O-O')) out.push('킹을 안전하게 옮기고 룩을 꺼냅니다');
  const t = targets(c, m.to, side);
  if (t.length >= 2 && exchange(after, m.to) === 0) out.push(`${list(t)}에 포크를 겁니다`);
  else {
    if (c.isCheck()) {
      const from = c.attackers(pieces(c, other(side)).find((p) => p.type === 'k').square, side);
      out.push(from.length > 1 ? '더블 체크입니다' : from[0] === m.to || m.san.startsWith('O') ? '체크합니다' : '말이 비키면서 디스커버드 체크가 됩니다');
    }
    const aim = t.filter((p) => p.type !== 'k');
    if (aim.length && exchange(after, m.to) === 0) out.push(`${josa(list(aim), '을', '를')} 노립니다`);
  }
  const wasHanging = threatened.find((p) => p.square === m.from);
  if (wasHanging && !m.captured && !hanging(after, side).some((p) => p.square === m.to)) out.push(`공격받던 ${josa(NAME[m.piece], '을', '를')} 구합니다`);
  else {
    const saved = threatened.find((p) => p.square !== m.from && !hanging(after, side).some((q) => q.square === p.square));
    if (saved && !c.isCheck()) out.push(`${saved.square} ${josa(NAME[saved.type], '을', '를')} 지킵니다`);
  }
  if (before.isCheck() && m.piece !== 'k') out.push(m.captured ? '체크하던 말을 없앱니다' : '체크를 막습니다');
  if (!out.length) {
    const back = side === 'w' ? '1' : '8', file = m.to[0], rank = +m.to[1];
    const pawns = pieces(c, 'w').concat(pieces(c, 'b')).filter((p) => p.type === 'p');
    if ('nb'.includes(m.piece) && m.from[1] === back) out.push(`${josa(NAME[m.piece], '을', '를')} 꺼냅니다`);
    else if (m.piece === 'p' && 'de'.includes(file) && [4, 5].includes(rank)) out.push('중앙을 차지합니다');
    else if (m.piece === 'p' && !pawns.some((p) => p.color !== side && Math.abs(p.square.charCodeAt(0) - file.charCodeAt(0)) <= 1 && (side === 'w' ? +p.square[1] > rank : +p.square[1] < rank))) out.push('통과 폰을 밉니다');
    else if (m.piece === 'r' && !pawns.some((p) => p.square[0] === file)) out.push('룩을 열린 줄에 놓습니다');
    else if (m.piece === 'r' && rank === (side === 'w' ? 7 : 2)) out.push('룩이 상대 폰들이 있는 줄로 들어갑니다');
    else if (m.piece === 'k' && pieces(c, 'w').concat(pieces(c, 'b')).filter((p) => !'pk'.includes(p.type)).length <= 4) out.push('킹을 싸움터로 데려갑니다');
    else if (m.piece === 'n' && 'cdef'.includes(file) && rank >= 3 && rank <= 6) out.push('나이트를 중앙 가까이 놓습니다');
  }
  return out;
}

const evalWord = (cp) => { // 둔 사람 기준
  if (cp > 9000) return '메이트가 보이는'; if (cp > 500) return '이기고 있는'; if (cp > 200) return '크게 유리한'; if (cp > 70) return '조금 유리한';
  if (cp >= -70) return '팽팽한'; if (cp >= -200) return '조금 불리한'; if (cp >= -500) return '크게 불리한'; if (cp >= -9000) return '지고 있는'; return '메이트를 당하는';
};
const sentence = (parts) => (parts.length ? parts.slice(0, 3).join('. ') + '.' : '');

function classify({ best, second, cpAfter, isBest, only, inBook, prevLoss, sacrificed, mate, trivial }) {
  if (inBook) return 'book';
  if (only) return 'forced';
  if (mate) return sacrificed ? 'brilliant' : 'best';
  const wb = winPct(best), wa = winPct(cpAfter), loss = Math.max(0, wb - wa);
  if (isBest || loss < 2) {
    const gap = second === null ? 0 : wb - winPct(second);
    if (sacrificed && wa >= 50 && (second === null || winPct(second) < 97)) return 'brilliant';
    if (isBest && gap >= 12 && !trivial && wa >= 30) return 'great';
    return isBest ? 'best' : 'excellent';
  }
  if (loss >= 10 && prevLoss >= 10 && wa >= 40) return 'miss';
  if (loss >= 20) return 'blunder';
  if (loss >= 10) return 'mistake';
  if (loss >= 5) return 'inaccuracy';
  return 'good';
}

// evals[i] = i수 뒤 국면의 엔진 결과(둘 차례 기준, 후보 2개). 마지막 국면이 끝났으면 null.
export function reviewGame(startFen, sans, evals, book = {}) {
  const c = new Chess(startFen), moves = [];
  let prevLoss = 0, bookOpen = true, opening = '';
  for (const [i, san] of sans.entries()) {
    const fen = c.fen(), side = c.turn(), legal = c.moves().length, prev = moves.at(-1);
    const m = c.move(san), after = c.fen(), lines = evals[i];
    const best = lines[0], second = lines[1] ?? null;
    const mate = c.isCheckmate(), next = evals[i + 1]?.[0];
    const cpAfter = mate ? 9999 : c.isGameOver() || !next ? 0 : -next.cp;
    const uci = m.from + m.to + (m.promotion ?? '');
    const isBest = best.pv[0] === uci;
    const inBook = bookOpen && bookKey(after) in book;
    if (!inBook) bookOpen = false; 
    const named = inBook && book[bookKey(after)] !== opening ? book[bookKey(after)] : '';
    if (named) opening = named;
    // 희생: 옮긴 말(또는 남겨 둔 말)을 상대가 이득 보며 잡을 수 있는데도 좋은 수
    const got = m.captured ? VALUE[m.captured] : 0;
    const offered = mate ? 0 : Math.max(0, ...pieces(c, side).filter((p) => !'pk'.includes(p.type)).map((p) => exchange(after, p.square)));
    const wasOffered = Math.max(0, ...hanging(fen, side).map((p) => p.loss));
    const sacrificed = offered - got >= 2 && offered > wasOffered;
    const trivial = m.captured && (prev?.to === m.to || exchange(fen, m.to) >= VALUE[m.captured]);
    const loss = isBest || mate ? 0 : Math.max(0, winPct(best.cp) - winPct(cpAfter));
    const mark = classify({ best: best.cp, second: second?.cp ?? null, cpAfter, isBest, only: legal === 1, inBook, prevLoss, sacrificed, mate, trivial });
    const row = { ply: i + 1, side, san, from: m.from, to: m.to, uci, fen, after, mark, loss, cp: side === 'w' ? cpAfter : -cpAfter, cpBefore: best.cp, cpAfter, accuracy: moveAccuracy(mark === 'book' || mark === 'forced' ? 0 : loss),
      bestSan: follow(fen, best.pv, side, 1).sans[0], bestUci: best.pv[0], bestLine: follow(fen, best.pv, side, 6).sans, reply: next ? follow(after, next.pv, side, 6).sans : [], replyUci: next?.pv[0], mate, phase: phaseOf(fen, i) };
    row.got = got;
    row.retake = prev?.got ? prev.to : undefined;
    row.text = explain(row, { best, second, next, isBest, book: named, over: c.isGameOver(), stalemate: c.isStalemate(), draw: c.isDraw() });
    moves.push(row);
    prevLoss = mark === 'book' ? 0 : loss;
  }
  return { moves, opening, summary: summarize(moves), end: endText(c) };
}

function phaseOf(fen, i) {
  const c = new Chess(fen), big = c.board().flat().filter((p) => p && !'pk'.includes(p.type)).reduce((n, p) => n + VALUE[p.type], 0);
  return big <= 26 ? 'end' : i < 20 ? 'open' : 'middle';
}
function endText(c) {
  if (c.isCheckmate()) return `체크메이트. ${c.turn() === 'w' ? '흑' : '백'}이 이겼습니다`;
  if (c.isStalemate()) return '스테일메이트로 비겼습니다';
  if (c.isInsufficientMaterial()) return '말이 모자라 비겼습니다';
  if (c.isThreefoldRepetition()) return '같은 국면이 세 번 나와 비겼습니다';
  if (c.isDraw()) return '무승부입니다';
  return '';
}

function explain(r, { best, next, isBest, book, over, stalemate, draw }) {
  const parts = describe(r.fen, r.san, r.retake), did = sentence(parts), M = r.mark;
  if (r.mate) return '체크메이트! 판을 끝냈습니다.';
  if (stalemate) return r.cpBefore > 200 ? '스테일메이트가 되어 이길 판을 비겼습니다. 상대가 둘 수 있는 칸을 남겨 두어야 합니다.' : '스테일메이트로 비겼습니다.';
  if (M === 'book') return (did || '알려진 오프닝 수순입니다.') + (book ? ` 오프닝: ${book}.` : '');
  if (M === 'forced') return '둘 수 있는 수가 이것뿐입니다.';
  if (over && draw) return `무승부가 되었습니다. ${did}`;

  if (!BAD.includes(M)) {
    if (M === 'brilliant') return `말을 내주는 수인데 계산이 맞습니다. ${did}${r.reply.length ? ` 상대가 가장 잘 두어도 ${ro(r.reply.slice(0, 4).join(' '))} 이어져 ${evalWord(r.cpAfter)} 국면입니다.` : ''}`;
    if (M === 'great') return `이 수만 형세를 지킵니다. 다른 수를 두면 눈에 띄게 나빠집니다. ${did}`;
    const mateIn = next?.mate !== null && next?.mate < 0 ? ` ${-next.mate}수 안에 메이트가 있습니다.` : '';
    if (M === 'good' && !isBest) return `${did} 괜찮은 수지만 ${josa(r.bestSan, '이', '가')} 조금 더 정확합니다.`.trim();
    return (did || (M === 'best' ? '엔진도 같은 수를 고릅니다.' : '형세를 그대로 지키는 수입니다.')) + mateIn;
  }

  // 나쁜 수: ① 무슨 일이 생기나 ② 원래 무엇을 했어야 하나
  const out = [], side = r.side, reply = r.reply[0];
  if (next?.mate === 1) out.push(`${reply} 한 수에 메이트를 당합니다`);
  else if (next?.mate > 0) out.push(`${ro(reply)} 시작하는 ${next.mate}수 메이트를 허용합니다`);
  else if (reply) {
    const b0 = new Chess(r.fen), prize = b0.move(r.bestSan), missed = prize.captured && !(best.mate > 0) && VALUE[prize.captured] - exchange(b0.fen(), prize.to) >= 2;
    if (missed) out.push(`${prize.to} ${josa(NAME[prize.captured], '을', '를')} 잡을 기회를 놓쳤습니다`);
    const res = follow(r.after, next.pv, side), first = describe(r.after, reply, r.got ? r.to : undefined), net = r.got + res.gain;
    const hang = hanging(r.after, side).find((h) => h.square !== r.to || h.loss > r.got), moved = hang?.square === r.to;
    const takes = new Chess(r.after).move(reply);
    if (takes.captured && hang && takes.to === hang.square) out.push(moved ? `옮긴 ${josa(NAME[hang.type], '이', '가')} ${reply}에 잡힙니다` : `${hang.square} ${josa(NAME[hang.type], '이', '가')} 지켜지지 않아 ${reply}에 잡힙니다`);
    else if (first.some((x) => x.includes('포크'))) out.push(`${josa(reply, '을', '를')} 허용합니다. 상대가 ${first.find((x) => x.includes('포크'))}`);
    else if (first.length && (net <= -1 || takes.captured || first[0].includes('노립'))) out.push(`상대가 ${ro(reply)} ${first.slice(0, 2).join('. ')}`);
    else if (!missed) out.push(`상대의 가장 좋은 대답은 ${reply}입니다`);
    if (net <= -1) out.push(`${res.sans.slice(0, 5).join(' ')} 수순으로 말 ${-net}점을 손해 봅니다`);
  }
  if (evalWord(r.cpBefore) !== evalWord(r.cpAfter)) out.push(`${evalWord(r.cpBefore)} 판이 ${evalWord(r.cpAfter)} 판이 됐습니다`);
  if (M === 'miss') out.unshift('바로 앞 상대 실수를 벌줄 기회였습니다');

  const bestDid = describe(r.fen, r.bestSan, r.retake), gain = follow(r.fen, best.pv, side);
  let better = `더 좋은 수는 ${r.bestSan}입니다`;
  if (best.mate > 0) better += `. ${best.mate}수 메이트가 있었습니다`;
  else if (bestDid.length) better += `. ${bestDid.slice(0, 2).join('. ')}`;
  if (!(best.mate > 0) && gain.gain >= 1) better += `. ${ro(gain.sans.slice(0, 5).join(' '))} 이어지면 말 ${gain.gain}점을 법니다`;
  return out.join('. ') + '. ' + better + '.';
}

export function summarize(moves) {
  const one = (side) => {
    const ms = moves.filter((m) => m.side === side), counted = ms.filter((m) => m.mark !== 'forced');
    const avg = (xs) => (xs.length ? xs.reduce((a, m) => a + m.accuracy, 0) / xs.length : null);
    const counts = Object.fromEntries(Object.keys(MARKS).map((k) => [k, ms.filter((m) => m.mark === k).length]));
    const phases = Object.fromEntries(['open', 'middle', 'end'].map((p) => [p, avg(counted.filter((m) => m.phase === p))]));
    return { accuracy: avg(counted), counts, phases };
  };
  // 형세가 가장 크게 움직인 장면
  const turning = moves.filter((m) => BAD.includes(m.mark)).sort((a, b) => b.loss - a.loss).slice(0, 3).map((m) => m.ply);
  return { w: one('w'), b: one('b'), turning };
}

// 내 실수의 종류를 센다 → { big: 큰 실수, bad: 큰 실수·실수·놓친 기회, th: {종류: 횟수} }. 판에 저장해 두고 다음 과제를 정할 때 쓴다.
export const SLIPS = {
  safe: ['말이 공짜로 잡힌 장면이 있습니다. 두기 전에 지켜지지 않은 내 말을 세어 보세요.', 'safe/5', '공짜로 잡힌 말'],
  fork: ['포크와 관련된 실수가 있습니다.', 'puzzles/fork/8', '포크'],
  mateIn2: ['메이트를 놓치거나 허용했습니다.', 'puzzles/mateIn2/8', '메이트'],
  crushing: ['상대 실수를 벌줄 기회를 놓쳤습니다. 상대가 둘 때마다 "무엇이 풀렸나"를 보세요.', 'puzzles/crushing/8', '놓친 기회'],
  end: ['엔드게임에서 흔들렸습니다.', 'endgames', '엔드게임'],
  open: ['오프닝에서 손해를 봤습니다.', 'openings', '오프닝'],
};
export const myBad = (review, side) => review.moves.filter((m) => m.side === side && ['mistake', 'miss', 'blunder'].includes(m.mark));
export function slips(review, side) {
  const bad = myBad(review, side), n = (f) => bad.filter(f).length;
  const th = { safe: n((m) => /잡힙니다/.test(m.text)), fork: n((m) => /포크/.test(m.text)), mateIn2: n((m) => /메이트/.test(m.text)), crushing: n((m) => m.mark === 'miss' || /기회를 놓쳤/.test(m.text)), end: n((m) => m.phase === 'end'), open: n((m) => m.phase === 'open') };
  return { big: n((m) => m.mark === 'blunder'), bad: bad.length, th: Object.fromEntries(Object.entries(th).filter(([, v]) => v)) };
}
// 이번 판에서 배울 점: 많이 되풀이된 실수부터 셋
export const takeaways = (review, side) => Object.entries(slips(review, side).th).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => ({ text: SLIPS[k][0], go: SLIPS[k][1] }));

// Stockfish 작업자 하나를 모두가 순서대로 나눠 쓴다.
const URL_ = new URL('../vendor/stockfish/stockfish-19-lite-single.js', import.meta.url);
let worker, onLine = () => {}, queue = Promise.resolve(), current = 0;
const send = (s) => worker.postMessage(s);
const wait = (word) => new Promise((res) => { onLine = (l) => l === word && res(); });

let booting;
function boot() {
  return booting ??= (async () => {
    worker = new Worker(URL_);
    worker.onmessage = (e) => onLine(String(e.data));
    const failed = new Promise((_, rej) => { worker.onerror = (e) => { rej(new Error('엔진을 불러오지 못했습니다. ' + (e.message ?? ''))); }; setTimeout(() => rej(new Error('엔진이 45초 안에 켜지지 않았습니다. 인터넷 연결을 확인하세요.')), 45000); });
    failed.catch(() => {});
    const ok = wait('uciok'); send('uci'); await Promise.race([ok, failed]);
    const ready = wait('readyok'); send('isready'); await ready;
  })().catch((e) => { worker?.terminate(); booting = null; throw e; });
}
const INFO = /^info .*?depth (\d+).* multipv (\d+) score (cp|mate) (-?\d+)( \w+bound)?.* pv (.+)$/;

// → { lines: [{cp, mate, pv}], depth, stopped }  점수는 둘 차례 기준
// options 는 부를 때마다 전부 다시 넣어 앞사람 설정이 남지 않게 한다
export function search(fen, { limit = 'depth 14', multipv = 1, elo = 0, onInfo, signal } = {}) {
  const run = async () => {
    await boot();
    if (signal?.aborted) return { lines: [], depth: 0, stopped: true };
    send('setoption name MultiPV value ' + multipv);
    send('setoption name UCI_LimitStrength value ' + (elo ? 'true' : 'false'));
    if (elo) send('setoption name UCI_Elo value ' + elo);
    const lines = []; let depth = 0; const me = ++current;
    const stop = () => { if (current === me) send('stop'); };
    signal?.addEventListener('abort', stop);
    const done = new Promise((res) => {
      onLine = (l) => {
        const m = INFO.exec(l);
        if (m && !m[5]) {
          const v = +m[4], mate = m[3] === 'mate' ? v : null;
          lines[m[2] - 1] = { mate, cp: mate === null ? v : v > 0 ? 10000 - v : -10000 - v, pv: m[6].trim().split(/\s+/) };
          if (+m[2] === 1) depth = +m[1];
          onInfo?.({ lines: lines.filter(Boolean), depth });
        }
        if (l.startsWith('bestmove')) res(l.split(' ')[1]);
      };
    });
    send('position fen ' + fen); send('go ' + limit);
    const best = await done;
    current++;
    signal?.removeEventListener('abort', stop);
    return { lines: lines.filter(Boolean), depth, best: best === '(none)' ? null : best, stopped: !!signal?.aborted };
  };
  const p = queue.then(run);
  queue = p.catch(() => {});
  return p;
}

// 봇. 1320 미만은 엔진에 단계가 없어서, 얕게 읽은 후보들 가운데 점수에 흔들림을 주어 고른다.
export const BOTS = [
  { id: 'b400', name: '새싹', elo: 400, noise: 420, slip: 0.35, about: '규칙만 압니다. 말을 자주 흘립니다.' },
  { id: 'b600', name: '병아리', elo: 600, noise: 280, slip: 0.22, about: '잡을 수 있으면 잡습니다.' },
  { id: 'b800', name: '골목대장', elo: 800, noise: 190, slip: 0.13, about: '한 수 앞은 봅니다.' },
  { id: 'b1000', name: '동아리원', elo: 1000, noise: 120, slip: 0.07, about: '간단한 포크와 핀을 압니다.' },
  { id: 'b1200', name: '동아리장', elo: 1200, noise: 75, slip: 0.03, about: '실수가 줄었습니다.' },
  { id: 'b1400', name: '대회 참가자', elo: 1400, about: '두 수 전술을 놓치지 않습니다.' },
  { id: 'b1600', name: '지역 강자', elo: 1600, about: '작은 이점도 끌고 갑니다.' },
  { id: 'b1900', name: '후보 마스터', elo: 1900, about: '계획을 세우고 둡니다.' },
  { id: 'b2300', name: '마스터', elo: 2300, about: '거의 실수하지 않습니다.' },
];
export async function botMove(fen, bot, signal, random = Math.random) {
  if (!bot.noise) { const r = await search(fen, { limit: 'movetime 500', elo: bot.elo, signal }); return r.stopped ? null : r.best; }
  const { lines, stopped } = await search(fen, { limit: 'depth 6', multipv: 12, signal });
  if (stopped || !lines.length) return null;
  return pickHuman(lines, bot, random);
}
export function pickHuman(lines, bot, random = Math.random) {
  if (random() < bot.slip) return lines[Math.floor(random() * lines.length)].pv[0];
  const noisy = lines.map((l) => ({ m: l.pv[0], v: Math.max(-1500, Math.min(1500, l.cp)) - Math.log(1 / Math.max(1e-9, random())) * bot.noise * 0.5 }));
  return noisy.sort((a, b) => b.v - a.v)[0].m;
}

// 둘 차례 점수 → 백 기준 글자
export const evalText = (line, turn) => {
  if (!line) return '0.0';
  const s = turn === 'w' ? 1 : -1;
  if (line.mate !== null) return `${line.mate * s > 0 ? '+' : '−'}M${Math.abs(line.mate)}`;
  const v = (line.cp * s) / 100;
  return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
};

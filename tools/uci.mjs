// Node 에서 Stockfish 를 한 줄씩 부리는 도우미 (개발용 검사 도구 전용)
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
export function startEngine({ multipv = 1 } = {}) {
  const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'], { stdio: ['pipe', 'pipe', 'ignore'] });
  let onLine = () => {};
  createInterface({ input: p.stdout }).on('line', (l) => onLine(l));
  const send = (s) => p.stdin.write(s + '\n');
  send('uci'); send(`setoption name MultiPV value ${multipv}`);
  return {
    // → [{cp, mate, pv:[uci]}] 둘 차례 기준. cp 는 메이트면 ±(10000-수)
    go: (fen, limit = 'depth 14') => new Promise((res) => {
      const out = [];
      onLine = (l) => {
        const m = l.match(/ multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.+)/);
        if (m) { const v = +m[3]; out[m[1] - 1] = { mate: m[2] === 'mate' ? v : null, cp: m[2] === 'mate' ? (v > 0 ? 10000 - v : -10000 - v) : v, pv: m[4].trim().split(' ') }; }
        if (l.startsWith('bestmove')) res(out);
      };
      send('ucinewgame'); send(`position fen ${fen}`); send(`go ${limit}`);   // 앞 국면의 기억을 지워 늘 같은 결과가 나오게
    }),
    quit: () => { send('quit'); p.kill(); },
  };
}

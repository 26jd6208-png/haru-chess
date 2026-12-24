// 기록 옮기기: 서버 없이 QR, 메시지, 코드, 파일로 기기끼리 주고받는다
import qrcode from '../../vendor/qrcode.js';
import { S, replaceState, dayKey } from '../store.js';
import { SITE } from '../config.js';
import { hasLocal } from '../account.js';
import { pack, unpack } from '../pack.js';
import { cleanState } from '../clean.js';
import { merge } from '../merge.js';
import { loadTheme } from '../puzzle.js';
import { h, fill, btn, head, link, say } from '../ui.js';

const linkOf = (code) => `${SITE}#/move?d=${code}`;
const missing = (left) => left.length > 0 && h('p', { class: 'sub' }, `길이를 줄이느라 빠지는 것: ${left.join(', ')}. 전부 옮기려면 파일을 쓰세요.`);

export function qrSvg(text) {
  const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) { let w = 1; while (x + w < n && q.isDark(y, x + w)) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; }
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), bg = document.createElementNS(NS, 'rect'), p = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', `0 0 ${n + 8} ${n + 8}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '기록이 담긴 QR 코드'); svg.setAttribute('shape-rendering', 'crispEdges');
  bg.setAttribute('width', '100%'); bg.setAttribute('height', '100%'); bg.setAttribute('fill', '#fff'); p.setAttribute('d', d); p.setAttribute('fill', '#000'); svg.append(bg, p); return svg;
}
export function backup() {
  const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })), download: `chess-study-${dayKey()}.json` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const readFile = async (file) => { let raw; try { raw = JSON.parse(await file.text()); } catch { throw new Error('백업 파일을 읽지 못했습니다.'); } return cleanState(raw); };

export default function move(el, _args, query) {
  const box = h('div', { class: 'move' }); el.append(box);
  const inApp = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
  const warn = () => inApp && h('p', { class: 'note' }, '지금은 메신저 안의 작은 브라우저입니다. 여기 기록은 평소 쓰는 브라우저와 따로 저장됩니다. 메뉴에서 "다른 브라우저로 열기"를 눌러 크롬이나 사파리에서 받으세요.');
  const incoming = query.get('d');
  if (incoming) { history.replaceState(null, '', '#/move'); receive(() => unpack('H1.' + incoming.replace(/^H1\./, ''), loadTheme)); } else menu();

  async function menu() {
    const send = h('section', { class: 'part' }), msg = h('p', { class: 'say', 'aria-live': 'polite' });
    const paste = h('textarea', { rows: 3, 'aria-label': '받은 메시지나 코드', placeholder: '받은 메시지나 코드를 통째로 붙여 넣으세요' });
    fill(box, head('기록 옮기기', 'PC와 폰이 기록을 서로 주고받습니다. 가입할 필요가 없고, 받은 기록은 지금 기록과 합칩니다.'), warn(), send,
      h('section', { class: 'part' }, h('h2', {}, '받기'), h('p', {}, 'QR을 찍거나 받은 주소를 열면 저절로 여기로 옵니다. 주소가 안 열리면 메시지를 복사해 붙여 넣으세요.'), paste, msg,
        h('div', { class: 'row' }, btn('붙여 넣은 기록 받기', () => (paste.value.trim() ? receive(() => unpack(paste.value, loadTheme)) : say(msg, '먼저 메시지나 코드를 붙여 넣으세요.', 'bad')), 'primary'),
          h('label', { class: 'btn' }, '파일로 받기', h('input', { type: 'file', accept: '.json,application/json', class: 'hidden-file', onchange: (e) => e.target.files[0] && receive(() => readFile(e.target.files[0])) })))));
    if (!hasLocal()) { fill(send, h('h2', {}, '보내기'), h('p', { class: 'empty' }, '이 기기에는 아직 보낼 기록이 없습니다. 기록이 있는 기기에서 이 화면을 여세요.')); return; }
    const [small, long] = [await pack(S, 1700), await pack(S, 6000)]; if (!box.isConnected) return;
    const note = h('p', { class: 'say', 'aria-live': 'polite' }), words = long && `하루 체스 기록입니다. 받을 기기에서 이 주소를 여세요.\n${linkOf(long.code)}`;
    fill(send, h('h2', {}, '보내기'),
      small && h('div', { class: 'way' }, h('h3', {}, '폰으로 보내기: QR 찍기'), h('p', {}, '폰의 기본 카메라로 찍고, 뜨는 주소를 누르세요. 화면을 밝게 하고 QR이 화면에 꽉 차게 대면 잘 찍힙니다.'), h('div', { class: 'qr' }, qrSvg(linkOf(small.code))), missing(small.left)),
      h('div', { class: 'way' }, h('h3', {}, 'PC나 다른 기기로 보내기'), h('p', {}, '카카오톡 "나와의 채팅"이나 메일로 나에게 보낸 다음, 받을 기기에서 열거나 붙여 넣으세요.'),
        h('div', { class: 'row' }, long && navigator.share && btn('메시지로 보내기', async () => { try { await navigator.share({ text: words }); } catch (e) { if (e.name !== 'AbortError') say(note, '보내기 창을 열지 못했습니다. 코드 복사를 쓰세요.', 'bad'); } }, 'primary'),
          long && btn('메시지 복사', async () => { try { await navigator.clipboard.writeText(words); say(note, '복사했습니다. 나에게 보내는 채팅에 붙여 넣으세요.', 'good'); } catch { say(note, '복사하지 못했습니다. 파일로 저장을 쓰세요.', 'bad'); } }, navigator.share ? '' : 'primary'), btn('파일로 저장', backup)), note, long && missing(long.left)));
  }

  async function receive(read) {
    let got; fill(box, head('기록 받기'), h('p', { class: 'say' }, '기록을 읽고 있습니다.'));
    try { got = await read(); } catch (e) { if (box.isConnected) fill(box, head('기록을 받지 못했습니다'), h('p', { class: 'say bad' }, e.message), h('div', { class: 'row' }, btn('돌아가기', menu, 'primary'))); return; }
    if (!box.isConnected) return;
    const next = hasLocal() ? merge(S, got) : got, row = (name, s) => h('tr', {}, h('th', { scope: 'row' }, name), [s.rating, s.solved, Object.keys(s.lessons).length, Object.keys(s.days).length].map((v) => h('td', { class: 'num' }, v)));
    fill(box, head('이 기록을 받을까요?', '내가 보낸 기록이 맞는지 확인하세요. 모르는 사람이 보낸 기록은 받지 마세요.'), warn(),
      h('table', { class: 'compare' }, h('thead', {}, h('tr', {}, ['', '실력', '푼 문제', '수업', '공부한 날'].map((t) => h('th', {}, t)))), h('tbody', {}, hasLocal() && row('이 기기', S), row('받은 기록', got), hasLocal() && row('합치면', next))),
      h('div', { class: 'row' }, btn(hasLocal() ? '합치기' : '받기', () => {
        const before = S; replaceState(next);
        fill(box, head('기록을 받았습니다', '이 기기에서 이어서 공부하면 됩니다.'), h('p', {}, '두 기기를 똑같게 하려면 이제 이 기기의 기록도 저쪽으로 보내세요.'),
          h('div', { class: 'row' }, link('오늘 과제로', '', 'btn primary'), btn('저쪽으로 보내기', menu), btn('방금 받은 것 되돌리기', () => { replaceState(before); menu(); })));
      }, 'primary'), btn('받지 않기', menu)));
  }
}

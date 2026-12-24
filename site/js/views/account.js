import * as A from '../account.js';
import { checkNick, checkPassword } from '../crypt.js';
import { S } from '../store.js';
import { h, fill, btn, head, link, say, confirmBox } from '../ui.js';

const field = (label, props, note) => { const i = h('input', { type: 'text', required: true, ...props }); return { i, el: h('label', { class: 'field' }, h('span', {}, label), i, note && h('small', { class: 'sub' }, note)) }; };
// 버튼을 누른 동안 막아 두고, 실패하면 이유를 보여 준다. 열쇠 만들기에 1초쯤 걸린다.
async function busy(form, msg, text, work) {
  const bs = [...form.querySelectorAll('button, input')]; bs.forEach((b) => { b.disabled = true; }); say(msg, text);
  try { await work(); } catch (e) { say(msg, e.message, 'bad'); } finally { bs.forEach((b) => { b.disabled = false; }); }
}

export default function account(el, [mode = 'login']) {
  const box = h('div', { class: 'account' }); el.append(box);
  if (!A.enabled) { box.append(head('계정', '아직 준비 중입니다. 기록은 이 기기에 저장됩니다.')); return; }
  const again = () => { if (box.isConnected) A.me ? inside() : outside(mode); };

  function outside(kind) {
    const join = kind === 'signup', msg = h('p', { class: 'say', 'aria-live': 'polite' }, A.status.bad ? A.status.text : '');
    const nick = field('닉네임', { autocomplete: 'username', maxlength: 16, autocapitalize: 'none', spellcheck: 'false' }, join && '진짜 이름, 학교, 전화번호는 넣지 마세요.');
    const pass = field('비밀번호', { type: 'password', autocomplete: join ? 'new-password' : 'current-password' }, join && '8자 이상. 다른 곳에서 쓰는 비밀번호와 다르게 정하세요.');
    const twice = join && field('비밀번호 한 번 더', { type: 'password', autocomplete: 'new-password' });
    const form = h('form', { class: 'form', onsubmit: (e) => {
      e.preventDefault(); const n = nick.i.value, p = pass.i.value, wrong = checkNick(n) || (join && (checkPassword(p, n) || (p !== twice.i.value && '비밀번호 두 개가 서로 다릅니다.')));
      if (wrong) return say(msg, wrong, 'bad');
      busy(form, msg, join ? '계정을 만들고 있습니다.' : '확인하고 있습니다.', async () => {
        if (join) { await A.signup(n, p); return inside(); }
        const got = await A.login(n, p); A.hasLocal() ? choose(got) : (A.enter(got, false), inside());
      });
    } }, nick.el, pass.el, twice && twice.el,
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { pass.i.type = e.target.checked ? 'text' : 'password'; if (twice) twice.i.type = pass.i.type; } }), '비밀번호 보이기'),
      join && h('p', { class: 'note' }, h('strong', {}, '비밀번호를 잊으면 아무도 찾아 줄 수 없습니다. '), '종이에 적어 두세요. 기록은 비밀번호로 잠가서 보내므로 사이트를 만든 사람도 열어 볼 수 없습니다.'),
      msg, h('button', { type: 'submit', class: 'btn primary big' }, join ? '계정 만들기' : '로그인'));
    fill(box, head(join ? '계정 만들기' : '로그인', '컴퓨터와 폰에서 같은 기록으로 이어서 공부합니다. 로그인하지 않아도 모두 쓸 수 있습니다.'), form,
      h('p', {}, join ? '이미 계정이 있나요? ' : '처음인가요? ', link(join ? '로그인' : '계정 만들기', join ? 'account' : 'account/signup')));
  }

  function choose(got) {
    const r = got.remote, line = (s) => `실력 ${s.rating}점, 푼 문제 ${s.solved}개, 수업 ${Object.keys(s.lessons).length}개`;
    fill(box, head('이 기기에도 기록이 있습니다', '어떻게 할지 골라 주세요.'), h('ul', { class: 'list tall' }, h('li', {}, h('span', {}, '이 기기'), h('span', { class: 'sub' }, line(S))), h('li', {}, h('span', {}, `${got.who.nick} 계정`), h('span', { class: 'sub' }, line(r)))),
      h('div', { class: 'row' }, btn('합치기', () => { A.enter(got, true); inside(); }, 'primary'),
        btn('계정 기록만 쓰기', () => confirmBox('이 기기에 있던 기록은 사라집니다. 계정 기록만 쓸까요?', '계정 기록만 쓰기', () => { A.enter(got, false); inside(); })), btn('그만두기', () => outside('login'))));
  }

  function inside() {
    const state = h('p', { class: 'say', 'aria-live': 'polite' }), msg = h('p', { class: 'say', 'aria-live': 'polite' });
    stop?.(); const paint = () => { if (!A.me) return again(); say(state, A.me.dirty && !A.status.bad ? '저장할 것이 있습니다.' : A.status.text || '저장했습니다.', A.status.bad ? 'bad' : 'good'); }; stop = A.watch(paint);
    const now = field('지금 비밀번호', { type: 'password', autocomplete: 'current-password' }), next = field('새 비밀번호', { type: 'password', autocomplete: 'new-password' });
    const form = h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); const wrong = checkPassword(next.i.value, A.me.nick); if (wrong) return say(msg, wrong, 'bad'); busy(form, msg, '바꾸고 있습니다.', async () => { if (!await A.checkSame(now.i.value)) throw new Error('지금 비밀번호가 맞지 않습니다.'); await A.changePassword(next.i.value); form.reset(); say(msg, '바꿨습니다. 다른 기기에서는 새 비밀번호로 다시 로그인하세요.', 'good'); }); } }, now.el, next.el, msg, h('button', { type: 'submit', class: 'btn' }, '비밀번호 바꾸기'));
    fill(box, head(A.me.nick, '공부한 기록이 저절로 저장되고, 다른 기기에서 로그인하면 이어집니다.'), state,
      h('div', { class: 'row' }, btn('지금 저장', () => A.sync(), 'primary'), btn('로그아웃', async () => {
        await A.sync(); if (!A.me) return;
        confirmBox(A.me.dirty ? '아직 저장하지 못한 기록이 있습니다. 로그아웃하면 그 기록은 사라집니다.' : '로그아웃하면 이 기기에서 기록이 지워집니다. 계정에는 그대로 남아 있습니다.', '로그아웃', () => { A.logout(); outside('login'); });
      })), h('details', {}, h('summary', {}, '비밀번호 바꾸기'), form),
      h('details', {}, h('summary', {}, '저장되는 것'), h('p', {}, '닉네임과 비밀번호는 알아볼 수 없게 바꾼 값만, 공부 기록은 비밀번호로 잠근 상태로만 저장소에 보냅니다. 이메일, 이름, 나이는 묻지 않습니다. 비밀번호를 마구 넣어 보는 것을 막으려고 접속 주소를 알아볼 수 없게 바꿔 잠깐 셉니다.')),
      h('div', {}, btn('계정 지우기', () => confirmBox('저장소에 있는 계정과 기록을 지울까요? 되돌릴 수 없습니다. 이 기기의 기록은 남습니다.', '계정 지우기', async () => { try { await A.remove(); outside('login'); } catch (e) { say(state, e.message, 'bad'); } }), 'danger-line')));
    paint();
  }
  let stop; again();
  return () => stop?.();
}

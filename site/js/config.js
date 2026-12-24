// 계정 서버 주소. 비어 있으면 로그인 화면을 숨기고 기록은 기기에만 저장한다.
const LIVE = 'https://haru-chess.haru-chess.workers.dev';
// QR 과 링크가 가리킬 공개 주소. 폰은 이 PC 의 localhost 를 열 수 없다.
export const SITE = location.hostname === 'localhost' ? 'https://26jd6208-png.github.io/haru-chess/' : location.origin + location.pathname;
export const API = location.hostname === 'localhost' ? '/api' : LIVE;

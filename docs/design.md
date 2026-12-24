# 체스 학습 사이트 설계 (2026-12-24 승인)

- 대상: 초중급(800~1400), 하루 30분(15·60분으로 변경 가능), PC와 폰.
- 서버·로그인 없음. 빌드 없는 정적 사이트(`site/`)라 어디에든 그대로 올린다.
- 기록은 그 브라우저의 localStorage 한 칸에 저장, 파일로 백업·복원.

## 구성
| 파일 | 맡은 일 |
|---|---|
| js/store.js | 기록 저장·복원, 실력 점수, 복습 간격 (화면을 모름) |
| js/plan.js | 날짜와 기록으로 하루 과제를 만든다 (순수 함수, 테스트 대상) |
| js/engine.js | Stockfish 작업자 하나를 순서대로 쓴다. 분석과 봇 |
| js/review.js | 경기 분석: 수마다 기호 11가지와 한국어 해설, 정확도, 배울 점 |
| js/puzzle.js · js/game.js | 퍼즐 한 문제, 상대와 한 판 (여러 화면이 같이 씀) |
| js/board.js | chessground + chess.js. 둘 수 있는 수, 승진, 화살표 |
| js/views/*.js | 화면별 한 파일 |
| data/*.js | 수업·오프닝·엔드게임·명국 (내용만) |
| data/p/*.json | 주제별 퍼즐 |

## 하루 과제
1. 복습할 날이 된 틀린 문제 2. 다음 수업 3. 수업·약한 주제의 퍼즐
4. 돌아가는 훈련 하나(오프닝·엔드게임·봇·이점 살리기·불리한 상황) 5. 돌아가는 머리 훈련 하나
다 끝내면 내일 과제를 미리 보여 준다. 안 끝낸 과제는 그날 안에는 남아 있다.

## 검사
- tools/check-content.mjs: 모든 수가 규칙에 맞는지, 엔진 평가가 설명과 맞는지.
- tests/: 과제 만들기, 복습 간격, 실력 계산, 퍼즐 자료.

## 라이선스
chessground·Stockfish 가 GPL-3 라 사이트 코드도 GPL-3 로 공개한다. 퍼즐은 Lichess 공개 자료(CC0).

## 계정 (닉네임 + 비밀번호)
- 로그인은 선택. PC와 폰의 기록을 같게 하는 용도뿐이다.
- 기기에서 PBKDF2(60만 번)로 증표와 열쇠를 만든다. 서버에는 닉네임 해시, 증표, AES-GCM 으로 잠근 기록만 간다. 그래서 비밀번호를 잊으면 되찾을 수 없다.
- 저장할 때 번호(rev)가 다르면 다른 기기가 먼저 저장한 것이다. 받아서 합친 뒤(js/merge.js) 다시 저장한다.
- 15분에 한 곳에서 10번 틀리면 막는다.
- server/api.mjs 를 Cloudflare Worker(D1)와 개발용 서버가 같이 쓴다. js/config.js 의 LIVE 가 비어 있으면 공개 사이트에서 로그인이 숨는다.

### 저장소 (2026-12-24 켬)
서버 코드를 고쳤으면 `server/` 에서 `npx wrangler deploy`. 처음부터 다시 만들 때:
`server/` 에서: `npx wrangler login` → `npx wrangler d1 create haru-chess` → 나온 번호를 wrangler.toml 에 → `npx wrangler d1 execute haru-chess --remote --file schema.sql` → `npx wrangler deploy` → 나온 주소를 js/config.js 의 LIVE 에.

## 기록 옮기기 (서버 없음)
- js/pack.js: 기록을 압축해 `H1.…` 코드로. 퍼즐은 번호만, 날짜는 첫날부터의 줄로 줄인다. QR 은 1700자, 메시지는 6000자에 맞추고 넘치면 지난 판부터 뺀다. 빠진 것은 화면에 적는다. 파일은 전부 담는다.
- 주소의 `#` 뒤에 담으므로 GitHub 서버에도 가지 않는다.
- js/clean.js: 밖에서 온 기록은 아는 모양만 골라 새로 만든다. 받기 전에 보여 주고, 합친 뒤 되돌릴 수 있다.

# 하루 체스

매일 과제가 나오는 체스 공부 사이트. `site/` 폴더가 전부이고 서버나 빌드가 필요 없습니다.

- 내 컴퓨터에서 보기: `node tools/serve.mjs` → http://localhost:5180
- 테스트: `npm install` 뒤 `npm test`
- 수업·오프닝·엔드게임을 고쳤으면: `npm run check` (모든 수를 규칙과 엔진으로 검사, 1분쯤)
- 설계: [docs/design.md](docs/design.md)

## 자료 다시 만들기
`raw/` 폴더에 아래 파일을 받아 둔 뒤 실행합니다.
- https://database.lichess.org/lichess_db_puzzle.csv.zst → `raw/puzzles.csv.zst` → `node tools/build-puzzles.mjs`, `node tools/build-positions.mjs`
- https://github.com/lichess-org/chess-openings 의 a~e.tsv → `raw/eco_a.tsv` … → `node tools/build-book.mjs`

라이선스: GPL-3.0-or-later. 가져다 쓴 것은 [site/LICENSES.txt](site/LICENSES.txt).

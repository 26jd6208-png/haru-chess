// 퍼즐 주제. tags 는 Lichess 자료의 이름표, group 은 화면에서 묶는 칸.
export const THEMES = {
  mix: { name: '섞어 풀기', group: null, tags: [], many: 4, tip: '무슨 문제인지 모르고 푸는 연습입니다. 체크, 잡기, 위협 순서로 살펴보세요.' },

  hangingPiece: { name: '공짜 말 잡기', group: '기본 전술', tags: ['hangingPiece'], tip: '아무도 지키지 않는 말이 있는지 먼저 세어 보세요.' },
  fork: { name: '포크', group: '기본 전술', tags: ['fork'], tip: '한 수로 두 곳을 동시에 공격합니다. 나이트가 체크하면서 노리는 칸부터 보세요.' },
  pin: { name: '핀', group: '기본 전술', tags: ['pin'], tip: '뒤에 더 귀한 말이 있어 못 움직이는 말을 찾고, 그 말을 한 번 더 공격하세요.' },
  skewer: { name: '스큐어', group: '기본 전술', tags: ['skewer'], tip: '귀한 말이 앞, 덜 귀한 말이 뒤에 한 줄로 서 있는지 보세요.' },
  discoveredAttack: { name: '디스커버드 어택', group: '기본 전술', tags: ['discoveredAttack', 'discoveredCheck'], tip: '앞말이 비키면 뒷말의 공격이 열립니다. 비키는 말도 뭔가를 노려야 합니다.' },
  doubleCheck: { name: '더블 체크', group: '기본 전술', tags: ['doubleCheck'], tip: '체크가 두 개면 킹이 움직이는 수밖에 없습니다.' },
  trappedPiece: { name: '갇힌 말 잡기', group: '기본 전술', tags: ['trappedPiece'], tip: '갈 곳이 없는 말을 찾아 가장 싼 말로 공격하세요.' },

  mateIn1: { name: '1수 메이트', group: '체크메이트', tags: ['mateIn1'], tip: '체크가 되는 수를 모두 세고, 킹이 도망갈 칸을 하나씩 지워 보세요.' },
  mateIn2: { name: '2수 메이트', group: '체크메이트', tags: ['mateIn2'], tip: '상대가 할 수 있는 대답이 하나뿐인 체크를 먼저 찾으세요.' },
  mateIn3: { name: '3수 메이트', group: '체크메이트', tags: ['mateIn3'], tip: '강제 수만 이어서 끝까지 읽으세요.' },
  backRankMate: { name: '백랭크 메이트', group: '체크메이트', tags: ['backRankMate'], tip: '자기 폰에 막힌 킹은 맨 끝줄 체크에 약합니다.' },
  smotheredMate: { name: '스머더드 메이트', group: '체크메이트', tags: ['smotheredMate'], tip: '자기 말에 둘러싸인 킹은 나이트 체크를 피할 수 없습니다.' },
  exposedKing: { name: '드러난 킹 공격', group: '체크메이트', tags: ['exposedKing', 'kingsideAttack', 'attackingF2F7'], tip: '킹 앞을 지키는 말이 몇 개인지, 공격하는 말이 몇 개인지 세어 보세요.' },

  deflection: { name: '유인해서 떼어내기', group: '한 단계 위 전술', tags: ['deflection'], tip: '중요한 칸을 지키는 말 하나를 다른 데로 끌어내세요.' },
  attraction: { name: '끌어들이기', group: '한 단계 위 전술', tags: ['attraction'], tip: '희생으로 상대 킹이나 퀸을 나쁜 칸으로 불러들이세요.' },
  capturingDefender: { name: '수비수 없애기', group: '한 단계 위 전술', tags: ['capturingDefender'], tip: '지키는 말을 먼저 잡으면 지켜지던 말이 떨어집니다.' },
  interference: { name: '사이에 끼어들기', group: '한 단계 위 전술', tags: ['interference'], tip: '두 말이 서로 지키는 줄 한가운데를 막아 보세요.' },
  xRayAttack: { name: '엑스레이', group: '한 단계 위 전술', tags: ['xRayAttack'], tip: '말 뒤에 숨어서 이어지는 힘까지 세세요.' },
  intermezzo: { name: '사이 수', group: '한 단계 위 전술', tags: ['intermezzo'], tip: '바로 되잡기 전에 더 급한 수(체크)가 있는지 보세요.' },
  sacrifice: { name: '희생', group: '한 단계 위 전술', tags: ['sacrifice'], tip: '말을 주고 얻는 것이 무엇인지 끝까지 읽고 두세요.' },
  quietMove: { name: '조용한 수', group: '한 단계 위 전술', tags: ['quietMove'], tip: '체크도 잡기도 아닌데 막을 수 없는 위협이 답일 때가 있습니다.' },

  escape: { name: '불리한 상황 탈출', group: '형세 바꾸기', tags: ['equality'], many: 2, minPlays: 60, tip: '지고 있는 국면입니다. 무승부나 균형으로 돌려놓는 한 수를 찾으세요.' },
  defensiveMove: { name: '정확한 수비', group: '형세 바꾸기', tags: ['defensiveMove'], tip: '상대의 위협부터 말로 적어 보고, 그걸 막는 수만 후보로 두세요.' },
  advantage: { name: '이점 만들기', group: '형세 바꾸기', tags: ['advantage'], many: 2, tip: '한 방에 끝나지 않습니다. 폰 하나, 좋은 자리 하나를 확실히 챙기는 수를 찾으세요.' },
  crushing: { name: '결정타 넣기', group: '형세 바꾸기', tags: ['crushing'], not: ['endgame'], tip: '크게 이길 기회입니다. 가장 강제적인 수부터 읽으세요.' },
  opening: { name: '초반 함정과 응징', group: '형세 바꾸기', tags: ['opening'], tip: '상대의 초반 실수를 바로 벌주는 문제입니다.' },

  pawnEndgame: { name: '폰 엔드게임', group: '엔드게임', tags: ['pawnEndgame'], tip: '킹이 먼저 움직입니다. 누구 폰이 먼저 퀸이 되는지 수를 세세요.' },
  rookEndgame: { name: '룩 엔드게임', group: '엔드게임', tags: ['rookEndgame'], tip: '룩은 뒤에서, 킹은 앞으로. 룩을 활발하게 쓰세요.' },
  minorEndgame: { name: '비숍·나이트 엔드게임', group: '엔드게임', tags: ['bishopEndgame', 'knightEndgame'], tip: '폰이 어느 색 칸에 있는지, 나이트가 몇 번 만에 가는지 세세요.' },
  queenEndgame: { name: '퀸 엔드게임', group: '엔드게임', tags: ['queenEndgame', 'queenRookEndgame'], tip: '체크를 이어 가다 말을 줍거나 메이트를 만드세요.' },
  promotion: { name: '승진시키기', group: '엔드게임', tags: ['promotion', 'advancedPawn'], tip: '폰이 끝줄에 가는 길을 막는 말만 치우면 됩니다.' },
  zugzwang: { name: '추크츠방', group: '엔드게임', tags: ['zugzwang'], tip: '상대가 둘 차례라는 것 자체가 손해가 되게 만드세요.' },
};

// 엔드게임 실전 연습. side = 내가 두는 쪽, goal = win(메이트까지) | draw(무승부 또는 hold 수 버티기)
export const ENDGAMES = [
  { id: 'krrk', name: '룩 두 개로 메이트', group: '기본 메이트', side: 'white', goal: 'win', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', tip: '한 룩이 줄을 막고 다른 룩이 다음 줄에서 체크합니다. 킹이 룩에 다가오면 룩을 반대편 끝으로 보내세요.' },
  { id: 'kqk', name: '퀸으로 메이트', group: '기본 메이트', side: 'white', goal: 'win', fen: '8/8/8/4k3/8/8/Q7/4K3 w - - 0 1', tip: '퀸을 나이트 걸음만큼 떨어뜨려 상자를 줄이세요. 킹이 구석에 가면 내 킹을 데려옵니다. 스테일메이트를 조심하세요.' },
  { id: 'krk', name: '룩으로 메이트', group: '기본 메이트', side: 'white', goal: 'win', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', tip: '룩으로 줄을 막고, 두 킹이 마주 설 때 옆에서 체크하세요. 룩이 쫓기면 같은 줄의 반대편으로 옮깁니다.' },
  { id: 'kbbk', name: '비숍 두 개로 메이트', group: '기본 메이트', side: 'white', goal: 'win', fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', tip: '비숍 둘을 나란히 두면 대각선 벽이 됩니다. 킹과 함께 구석으로 미세요.' },

  { id: 'race', name: '폰 달리기', group: '폰 엔드게임', side: 'white', goal: 'win', fen: '8/8/8/P3k3/8/8/8/7K w - - 0 1', tip: '정사각형 밖이면 바로 달립니다. 퀸이 된 뒤 메이트까지 하세요.' },
  { id: 'kpk-win', name: '오포지션으로 이기기', group: '폰 엔드게임', side: 'white', goal: 'win', fen: '8/4k3/8/3K4/4P3/8/8/8 w - - 0 1', tip: '킹이 폰보다 앞에 갑니다. 마주 서고, 상대가 비킨 쪽의 반대로 들어가세요.' },
  { id: 'kpk-draw', name: '오포지션으로 비기기', group: '폰 엔드게임', side: 'black', goal: 'draw', fen: '3k4/8/8/4K3/4P3/8/8/8 b - - 0 1', tip: '폰 바로 앞을 지키다가, 물러날 때는 똑바로 뒤로 물러나세요. 백 킹이 올라오면 마주 섭니다.' },
  { id: 'rook-pawn', name: '가장자리 폰은 비긴다', group: '폰 엔드게임', side: 'black', goal: 'draw', fen: '8/8/8/8/1k6/8/P7/1K6 b - - 0 1', tip: 'a8 구석까지만 가면 비깁니다. 구석에서 쫓아낼 방법이 없습니다.' },
  { id: 'breakthrough', name: '폰 돌파', group: '폰 엔드게임', side: 'white', goal: 'win', fen: '8/ppp5/8/PPP5/8/7k/8/7K w - - 0 1', tip: '가운데 폰부터 밀고, 잡은 쪽에 따라 반대편 폰을 한 번 더 희생합니다.' },
  { id: 'outside', name: '멀리 있는 통과 폰', group: '폰 엔드게임', side: 'white', goal: 'win', fen: '8/5kpp/8/P7/8/5K2/6PP/8 b - - 0 1', tip: '흑 킹이 a 폰을 잡으러 가는 동안 내 킹이 반대쪽 폰을 먹습니다. 폰은 미끼입니다.' },

  { id: 'lucena', name: '루세나 (다리 놓기)', group: '룩 엔드게임', side: 'white', goal: 'win', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', tip: '체크로 킹을 한 줄 더 보내고, 룩을 네 번째 줄에 세운 뒤 킹이 나옵니다.' },
  { id: 'philidor', name: '필리도르 (세 번째 줄 수비)', group: '룩 엔드게임', side: 'black', goal: 'draw', fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', tip: '여섯 번째 줄을 룩으로 막고 기다립니다. 폰이 그 줄로 오면 룩을 첫 번째 줄로 보내 뒤에서 체크하세요.' },
  { id: 'rook-pawn-up', name: '통과 폰 뒤의 룩', group: '룩 엔드게임', side: 'white', goal: 'win', fen: '8/r4kpp/8/PP6/8/8/5KPP/3R4 w - - 0 1', tip: '룩을 폰 뒤에 두고 킹을 데려가세요. 폰은 킹이 도와줄 때 밉니다.' },
  { id: 'rook-vs-pawn', name: '룩 대 폰', group: '룩 엔드게임', side: 'white', goal: 'win', fen: '8/8/8/8/2kp4/8/8/K6R w - - 0 1', tip: '룩으로 킹과 폰 사이를 끊거나, 내 킹을 폰 앞으로 데려오세요.' },

  { id: 'queen-vs-pawn', name: '퀸 대 끝까지 간 폰', group: '퀸 엔드게임', side: 'white', goal: 'win', fen: '8/8/8/8/1Q6/3k4/3p4/6K1 w - - 0 1', tip: '체크로 상대 킹을 폰 앞에 세운 다음, 그 틈에 내 킹이 한 칸씩 다가갑니다.' },
  { id: 'queen-vs-cpawn', name: 'c 폰으로 비기기', group: '퀸 엔드게임', side: 'black', goal: 'draw', fen: '6K1/8/8/8/1Q6/3k4/2p5/8 b - - 0 1', tip: '비숍 줄 폰은 특별합니다. 퀸이 폰 앞에 킹을 세우려 하면 구석으로 가세요. 폰을 잡으면 스테일메이트입니다.' },

  { id: 'wrong-bishop', name: '색이 다른 비숍', group: '비숍과 나이트', side: 'black', goal: 'draw', fen: '8/8/3k4/8/P2K4/4B3/8/8 b - - 0 1', tip: '백 비숍은 a8 칸의 색을 지키지 못합니다. 구석까지 가면 비깁니다.' },
  { id: 'opposite-bishops', name: '다른 색 비숍으로 버티기', group: '비숍과 나이트', side: 'black', goal: 'draw', fen: '8/3k4/3b4/3P4/2P1K3/3B4/8/8 b - - 0 1', tip: '폰이 갈 다음 칸을 비숍과 킹으로 막고 움직이지 않습니다. 상대 비숍은 그 색 칸을 공격할 수 없습니다.' },
];

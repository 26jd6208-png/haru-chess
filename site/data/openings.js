// 오프닝 레퍼토리. side = 외울 쪽. moves 안의 {글}은 바로 앞 수에 대한 설명.
export const OPENINGS = [
  {
    id: 'italian', name: '이탈리안 게임', side: 'white', first: '1.e4 e5 2.Nf3 Nc6 3.Bc4',
    idea: '비숍으로 f7을 겨누고 빠르게 캐슬링합니다. 배우기 쉽고 최고 수준에서도 쓰입니다.',
    lines: [
      { id: 'pianissimo', name: '조용한 전개', moves: 'e4 {중앙을 잡고 비숍과 퀸의 길을 엽니다} e5 Nf3 {e5를 공격하며 나옵니다} Nc6 Bc4 {약한 칸 f7을 겨눕니다} Bc5 c3 {나중에 d4를 밀 준비입니다} Nf6 d3 {서두르지 않고 e4를 지킵니다} d6 O-O {킹부터 안전하게} O-O Re1 {f1을 비워 나이트가 지나갈 길을 만듭니다} a6 Bb3 {쫓기기 전에 물러나 대각선을 지킵니다} Ba7 h3 {핀을 미리 막습니다}' },
      { id: 'two-knights', name: '투 나이츠에 침착하게', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 {e4를 지키고 천천히 갑니다} Bc5 O-O d6 c3 {d4와 b4를 준비합니다} O-O Re1 a6 Bb3 Ba7 Nbd2 {f1을 거쳐 g3으로 가는 여행의 시작입니다} h6 Nf1 {킹 쪽으로 계속 갑니다}' },
      { id: 'center', name: '바로 d4 밀기', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 {중앙을 바로 엽니다} exd4 cxd4 {중앙에 폰 두 개가 나란히 섭니다} Bb4+ Bd2 {체크를 막으면서 말을 꺼냅니다} Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 {d5와 b7을 함께 노립니다} Nce7 O-O O-O Rfe1 {열린 줄을 차지합니다}' },
      { id: 'hungarian', name: '흑이 Be7로 피할 때', moves: 'e4 e5 Nf3 Nc6 Bc4 Be7 d4 {흑이 조심스러우면 중앙을 넓게 가져갑니다} d6 O-O Nf6 Re1 {e4를 지킵니다} O-O c3 {중앙을 튼튼하게 받칩니다}' },
    ],
  },
  {
    id: 'scotch', name: '스카치 게임', side: 'white', first: '1.e4 e5 2.Nf3 Nc6 3.d4',
    idea: '세 번째 수에 중앙을 엽니다. 줄이 빨리 열려서 전술이 좋은 사람에게 맞습니다.',
    lines: [
      { id: 'classical', name: '흑 Bc5', moves: 'e4 e5 Nf3 Nc6 d4 {바로 중앙을 엽니다} exd4 Nxd4 {나이트가 중앙에 섭니다} Bc5 Be3 {d4 나이트를 지키며 비숍에 맞섭니다} Qf6 c3 {한 번 더 지킵니다} Nge7 Bc4 {비숍을 좋은 대각선에} O-O O-O {킹부터 안전하게}' },
      { id: 'mieses', name: '흑 Nf6', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 {나이트를 바꾸고 e5를 준비합니다} bxc6 e5 {나이트를 쫓습니다} Qe7 Qe2 {폰을 지키며 나이트를 계속 노립니다} Nd5 c4 {한 번 더 쫓아 자리를 넓힙니다} Ba6 b3 {c4 폰을 튼튼하게}' },
    ],
  },
  {
    id: 'london', name: '런던 시스템', side: 'white', first: '1.d4 2.Bf4',
    idea: '상대가 무엇을 하든 거의 같은 모양으로 둡니다. 외울 것이 적고 튼튼합니다.',
    lines: [
      { id: 'main', name: '기본 피라미드', moves: 'd4 {중앙을 잡습니다} d5 Bf4 {e3을 두기 전에 비숍부터 꺼냅니다} Nf6 e3 {폰 피라미드를 만듭니다} c5 c3 {d4를 받칩니다} Nc6 Nd2 {이 나이트를 먼저 꺼내 유연하게 둡니다} e6 Ngf3 Bd6 Bg3 {바꾸려면 내 폰 줄이 열리게 합니다} O-O Bd3 {h7을 겨눕니다} b6 Ne5 {중앙 전초 기지에 자리 잡습니다}' },
      { id: 'qb6', name: '흑 퀸이 b2를 노릴 때', moves: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 Qb6 Qb3 {퀸으로 맞서면 b2 걱정이 없습니다} c4 Qc2 {물러나면서 e4를 준비합니다} Bf5 Qxf5 {지키는 말이 없으니 잡습니다} Qxb2 Qb1 {룩을 지키며 퀸을 바꾸자고 합니다. 비숍 하나를 벌었습니다}' },
      { id: 'kid', name: '흑이 킹스 인디언 모양일 때', moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 {무난하게 캐슬링을 준비합니다} d6 h3 {비숍이 물러날 h2 칸을 만듭니다} c5 c3 {d4를 받칩니다} Nc6 O-O {준비가 끝났습니다}' },
    ],
  },
  {
    id: 'anti-sicilian', name: '시실리안 상대 (알라핀)', side: 'white', first: '1.e4 c5 2.c3',
    idea: '복잡한 시실리안 이론을 피하고 d4로 중앙을 크게 잡는 작전입니다.',
    lines: [
      { id: 'd5', name: '흑 d5', moves: 'e4 c5 c3 {다음에 d4를 밀겠다는 뜻입니다} d5 exd5 Qxd5 d4 {c3 나이트로 쫓을 수는 없어도 중앙을 얻었습니다} Nf6 Nf3 e6 Bd3 {킹 쪽을 바라봅니다} Nc6 O-O {먼저 캐슬링합니다} cxd4 cxd4 Be7 Nc3 {이제 c3이 비어 퀸을 쫓습니다}' },
      { id: 'nf6', name: '흑 Nf6', moves: 'e4 c5 c3 Nf6 e5 {나이트를 쫓습니다} Nd5 d4 {중앙을 차지합니다} cxd4 Nf3 {바로 되잡지 않고 말부터 꺼냅니다} Nc6 cxd4 d6 Bc4 {d5 나이트를 공격합니다} Nb6 Bb5 {핀을 걸어 중앙 압력을 줄입니다}' },
    ],
  },
  {
    id: 'anti-french-caro', name: '프렌치·카로칸 상대', side: 'white', first: '1.e4 e6 / 1.e4 c6',
    idea: 'e5로 밀어 공간을 얻는 어드밴스 변화입니다. 두 방어를 같은 생각으로 상대합니다.',
    lines: [
      { id: 'french', name: '프렌치 어드밴스', moves: 'e4 e6 d4 {중앙에 폰 두 개} d5 e5 {공간을 얻고 흑 비숍을 가둡니다} c5 c3 {d4를 받칩니다} Nc6 Nf3 {한 번 더 받칩니다} Qb6 a3 {b4로 넓힐 준비입니다} c4 Nbd2 {b3으로 폰 사슬을 흔들 준비를 합니다}' },
      { id: 'caro', name: '카로칸 어드밴스', moves: 'e4 c6 d4 d5 e5 {공간을 얻습니다} Bf5 Nf3 {무리하지 않고 말을 꺼냅니다} e6 Be2 {바로 캐슬링할 수 있습니다} c5 Be3 {d4를 지키며 c5를 봅니다} cxd4 Nxd4 {비숍을 공격합니다} Ne7 O-O {킹부터 안전하게}' },
    ],
  },
  {
    id: 'caro-kann', name: '카로칸 디펜스', side: 'black', first: '1.e4 c6 2.d4 d5',
    idea: '튼튼한 폰 구조를 지키면서 흰 칸 비숍을 밖으로 꺼냅니다. 흑으로 쉽게 지지 않는 방어입니다.',
    lines: [
      { id: 'classical', name: '클래시컬', moves: 'e4 c6 {d5를 받칠 준비입니다} d4 d5 {중앙에 도전합니다} Nc3 dxe4 Nxe4 Bf5 {비숍을 폰 사슬 밖으로 꺼냅니다} Ng3 Bg6 {안전한 자리로} h4 h6 {비숍이 숨을 칸을 만듭니다} Nf3 Nd7 {e5로 오는 나이트를 막습니다} h5 Bh7 Bd3 Bxd3 {좋은 비숍끼리 바꿉니다} Qxd3 e6 {튼튼한 모양을 완성합니다}' },
      { id: 'advance', name: '어드밴스', moves: 'e4 c6 d4 d5 e5 Bf5 {e6을 두기 전에 비숍부터} Nf3 e6 {비숍이 나왔으니 문을 닫습니다} Be2 c5 {폰 사슬의 밑을 칩니다} Be3 cxd4 {중앙을 풉니다} Nxd4 Ne7 {f5를 지키고 c6으로 갑니다} O-O Nbc6 {말을 다 꺼내 갑니다}' },
      { id: 'exchange', name: '교환 변화', moves: 'e4 c6 d4 d5 exd5 cxd5 {폰으로 되잡습니다} Bd3 Nc6 {d4를 공격합니다} c3 Nf6 {e4를 지킵니다} Bf4 Bg4 {좋은 자리로 꺼냅니다} Qb3 Qd7 {b7을 지킵니다} Nd2 e6 {모양 완성} Ngf3 Bd6 {비숍을 바꾸자고 합니다}' },
      { id: 'two-knights', name: '투 나이츠', moves: 'e4 c6 Nf3 d5 Nc3 Bg4 {나이트를 묶습니다} h3 Bxf3 {바꾸고 튼튼하게 둡니다} Qxf3 e6 {중앙을 받칩니다} d4 Nf6 {e4를 공격합니다} Bd3 dxe4 Nxe4 Nxe4 {말을 바꿔 편하게 만듭니다} Qxe4 Nd7 {f6으로 가서 퀸을 쫓습니다}' },
    ],
  },
  {
    id: 'e5-black', name: '1...e5로 맞서기', side: 'black', first: '1.e4 e5',
    idea: '중앙을 똑같이 나눠 갖습니다. 이탈리안, 루이 로페스, 스카치를 모두 만나므로 가장 많이 배웁니다.',
    lines: [
      { id: 'italian', name: '이탈리안 상대', moves: 'e4 e5 {중앙을 나눠 갖습니다} Nf3 Nc6 {폰을 지키며 나옵니다} Bc4 Bc5 {같은 대각선에 맞섭니다} c3 Nf6 {e4를 공격합니다} d3 d6 {e5를 받칩니다} O-O O-O {킹부터 안전하게} Re1 a6 {비숍이 물러날 a7을 만듭니다} Bb3 Ba7 {대각선을 계속 지킵니다} h3 h6 {핀을 막습니다}' },
      { id: 'ng5', name: '나이트가 f7을 노릴 때', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 {비숍의 길을 끊습니다} exd5 Na5 {비숍을 쫓습니다. 여기서 나이트로 d5를 잡으면 f7 희생이 위험합니다} Bb5+ c6 {막으면서 줄을 엽니다} dxc6 bxc6 Be2 h6 {나이트를 쫓습니다} Nf3 e4 {한 번 더 쫓습니다. 폰 하나 대신 빠른 전개를 얻었습니다} Ne5 Bd6 {또 공격하며 나옵니다}' },
      { id: 'ruy', name: '루이 로페스 상대', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 {비숍의 뜻을 묻습니다} Ba4 Nf6 {e4를 공격합니다} O-O Be7 {캐슬링을 준비합니다} Re1 b5 {이제 e5가 정말로 위험하니 비숍을 쫓습니다} Bb3 d6 {e5를 튼튼하게} c3 O-O {킹부터 안전하게} h3 Na5 {비숍을 노리며 c5를 준비합니다} Bc2 c5 {퀸 쪽 공간을 얻습니다}' },
      { id: 'scotch', name: '스카치 상대', moves: 'e4 e5 Nf3 Nc6 d4 exd4 {잡습니다} Nxd4 Nf6 {e4를 공격합니다} Nc3 Bb4 {핀을 걸어 e4를 더 노립니다} Nxc6 bxc6 {중앙 쪽으로 되잡습니다} Bd3 d5 {중앙에서 맞섭니다} exd5 cxd5 O-O O-O {킹부터 안전하게} Bg5 c6 {d5를 받칩니다}' },
    ],
  },
  {
    id: 'qgd', name: '퀸스 갬빗 거절', side: 'black', first: '1.d4 d5 2.c4 e6',
    idea: 'd5를 끝까지 지키고 천천히 풀어 갑니다. 1.d4에 대한 가장 믿을 만한 대답입니다.',
    lines: [
      { id: 'orthodox', name: '정통 변화', moves: 'd4 d5 {중앙을 지킵니다} c4 e6 {d5를 폰으로 받칩니다} Nc3 Nf6 {한 번 더 받칩니다} Bg5 Be7 {핀을 풉니다} e3 O-O {킹부터 안전하게} Nf3 h6 {비숍에게 묻습니다} Bh4 b6 {비숍을 b7로 꺼낼 준비입니다} cxd5 Nxd5 {말을 바꿔 자리를 넓힙니다} Bxe7 Qxe7 Nxd5 exd5 {줄이 열리고 비숍 길도 열립니다}' },
      { id: 'exchange', name: '교환 변화', moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 {폰으로 되잡아 비숍 길을 엽니다} Bg5 c6 {d5를 단단히 합니다} e3 Be7 {핀을 풉니다} Bd3 O-O Qc2 Nbd7 {h7을 지킬 f8로 갈 준비입니다} Nf3 Re8 {열린 줄을 잡고 f8을 비웁니다} O-O Nf8 {킹 앞을 지킵니다}' },
      { id: 'vs-london', name: '런던 상대', moves: 'd4 d5 Bf4 Nf6 {자연스럽게 꺼냅니다} e3 c5 {바로 중앙에 도전합니다} c3 Nc6 {d4를 압박합니다} Nd2 e6 {비숍 길을 엽니다} Ngf3 Bd6 {상대의 좋은 비숍과 바꾸자고 합니다} Bg3 O-O {킹부터 안전하게} Bd3 b6 {b7로 비숍을 꺼냅니다}' },
    ],
  },
];

// '{...}' 설명을 떼어 [{san, note}] 로 바꾼다
export function parseLine(text) {
  const out = [];
  for (const m of text.matchAll(/\{([^}]*)\}|(\S+)/g)) {
    if (m[1] !== undefined) out.at(-1).note = m[1];
    else out.push({ san: m[2], note: '' });
  }
  return out;
}

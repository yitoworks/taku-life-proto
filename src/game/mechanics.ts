export const SOLO_OPPONENT_ID = 'solo-opponent'

export interface RingLevel {
  level: number
  title: string
  text: string
}

export const RING_LEVELS: RingLevel[] = [
  {
    level: 1,
    title: '1段階',
    text: '指輪所持者は伝説であり、自身より大きなパワーのクリーチャーにはブロックされない。',
  },
  {
    level: 2,
    title: '2段階',
    text: '指輪所持者が攻撃するたび、カードを1枚引き、その後1枚捨てる。',
  },
  {
    level: 3,
    title: '3段階',
    text: '指輪所持者がブロックされた状態になるたび、そのブロック・クリーチャーのコントローラーは戦闘終了時にそれを生け贄に捧げる。',
  },
  {
    level: 4,
    title: '4段階',
    text: '指輪所持者がプレイヤーに戦闘ダメージを与えるたび、各対戦相手はそれぞれ3点のライフを失う。',
  },
]

export interface UndercityRoom {
  id: string
  name: string
  effect: string
  next: string[]
}

export const UNDERCITY_ROOMS: UndercityRoom[] = [
  {
    id: 'entrance',
    name: '秘密の入り口',
    effect: '基本土地を1枚探し、手札に加える。',
    next: ['forge', 'well'],
  },
  {
    id: 'forge',
    name: '鍛冶場',
    effect: 'クリーチャー1体に +1/+1 カウンターを2個置く。',
    next: ['trap', 'arena'],
  },
  {
    id: 'well',
    name: '失われた井戸',
    effect: '占術2を行う。',
    next: ['arena', 'stash'],
  },
  {
    id: 'trap',
    name: '罠だ！',
    effect: 'プレイヤー1人は5点のライフを失う。',
    next: ['archives'],
  },
  {
    id: 'arena',
    name: '闘技場',
    effect: 'クリーチャー1体を対象とし、それを使嗾する。',
    next: ['archives', 'catacombs'],
  },
  {
    id: 'stash',
    name: '隠し部屋',
    effect: '宝物・トークンを1つ生成する。',
    next: ['catacombs'],
  },
  {
    id: 'archives',
    name: '書庫',
    effect: 'カードを1枚引く。',
    next: ['throne'],
  },
  {
    id: 'catacombs',
    name: '地下墓地',
    effect: '威迫を持つ黒の4/1スケルトンを1体生成する。',
    next: ['throne'],
  },
  {
    id: 'throne',
    name: '死せる三者の玉座',
    effect: '上から10枚を公開し、クリーチャー1体を +1/+1 カウンター3個付きで出す。',
    next: [],
  },
]

export function roomById(id: string | null): UndercityRoom | undefined {
  if (!id) return undefined
  return UNDERCITY_ROOMS.find((room) => room.id === id)
}

export const SPEED_HINTS = [
  'まだエンジンはかかっていない',
  'スピード1',
  'スピード2',
  'スピード3',
  '最高速度',
]

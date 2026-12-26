export interface FeaturedNote {
  blurb: string;
  kicker: string;
}

export const featuredNotes: Record<string, FeaturedNote> = {
  '2026-10:15346d0a': {
    kicker: '宫廷 × 药理 × 轻推理',
    blurb: '猫猫回到宫廷，药与毒的谜题也再度开场。',
  },
  '2026-10:e9f710a8': {
    kicker: '夜之城的新篇章',
    blurb: '霓虹继续燃烧，新的夜之城故事即将上线。',
  },
  '2026-10:00dc5ebe': {
    kicker: '球馆与教室之间',
    blurb: '那些还没说出口的心意，继续在四季里生长。',
  },
  '2026-10:bb4efb1b': {
    kicker: '横跨大陆的赛马冒险',
    blurb: '第二与第三赛段启程，替身使者们继续向西。',
  },
  '2026-10:d160305b': {
    kicker: '咒泉乡的混乱日常',
    blurb: '熟悉的热闹返场，这一次又会被泼到什么水？',
  },
};

export type QuickPick =
  | { label: string; kind: 'query'; value: string }
  | { label: string; kind: 'genre'; value: string }
  | { label: string; kind: 'origin'; value: 'original' | 'manga' | 'novel' | 'game' };

export const quickPicks: QuickPick[] = [
  { label: '药屋少女', kind: 'query', value: '药屋少女' },
  { label: '奇幻', kind: 'genre', value: '奇幻' },
  { label: '日常', kind: 'genre', value: '日常' },
  { label: '原创', kind: 'origin', value: 'original' },
];

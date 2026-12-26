import type {
  Anime,
  DayFilter,
  FacetCounts,
  FilterKey,
  FilterState,
  FormatFilter,
  FollowStatus,
  Origin,
  PreviewLink,
  SortKey,
} from '../types';

export const WEEKDAYS = [
  { value: 1, label: '周一', en: 'MON' },
  { value: 2, label: '周二', en: 'TUE' },
  { value: 3, label: '周三', en: 'WED' },
  { value: 4, label: '周四', en: 'THU' },
  { value: 5, label: '周五', en: 'FRI' },
  { value: 6, label: '周六', en: 'SAT' },
  { value: 7, label: '周日', en: 'SUN' },
] as const;

export const DAY_OPTIONS: { value: DayFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  ...WEEKDAYS.map((day) => ({ value: String(day.value) as DayFilter, label: day.label })),
  { value: 'other', label: '网络 / 待定' },
];

export const ORIGIN_OPTIONS: { value: Origin | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'original', label: '原创' },
  { value: 'manga', label: '漫画改' },
  { value: 'novel', label: '小说改' },
  { value: 'game', label: '游戏改' },
  { value: 'other', label: '其他' },
];

export const QUARTER_OPTIONS: { value: 'all' | '01' | '04' | '07' | '10'; label: string; hint?: string }[] = [
  { value: 'all', label: '全部' },
  { value: '01', label: '冬季 · 1 月', hint: '1 月开播的冬季番' },
  { value: '04', label: '春季 · 4 月', hint: '4 月开播的春季番' },
  { value: '07', label: '夏季 · 7 月', hint: '7 月开播的夏季番' },
  { value: '10', label: '秋季 · 10 月', hint: '10 月开播的秋季番' },
];

export const FORMAT_OPTIONS: { value: FormatFilter; label: string; hint?: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'tv', label: 'TV 番' },
  { value: 'short', label: '泡面番' },
  { value: 'other', label: '其他形态', hint: '动态漫、轻动画、限制级等短形态作品' },
];

export const FOLLOW_STATUS_LABELS: Record<FollowStatus, string> = {
  plan: '没开始看',
  watching: '未看完',
  completed: '已看完',
};

export const FOLLOW_STATUS_ORDER: FollowStatus[] = ['plan', 'watching', 'completed'];

// The type vocabulary follows the 24 categories exposed on GiriGiri's public
// browse page. Values are mapped from yuc.wiki's finer-grained tags at build time.
export const GENRE_TYPES = [
  '奇幻',
  '动作',
  '爱情',
  '冒险',
  '异世界',
  '喜剧',
  '剧情',
  '日常',
  '校园',
  '热血',
  '后宫',
  '悬疑',
  '科幻',
  '战争',
  '机甲',
  '职场',
  '萌',
  '恐怖',
  '音乐',
  '百合',
  '运动',
  '爱抖露',
  '魔法少女',
  '乙女',
];

export const STATUS_LABELS: Record<string, string> = {
  airing: '放送中',
  finished: '已完结',
  upcoming: '新番预报',
  hiatus: '休止中',
  delayed: '延期',
  split: '分割放送',
};

export interface PlatformInfo {
  name: string;
  mark: string;
  color: string;
}

export const PLATFORMS: Record<string, PlatformInfo> = {
  bilibili: { name: '哔哩哔哩', mark: 'B', color: '#0089b7' },
  bahamut: { name: '巴哈姆特动画疯', mark: '巴', color: '#1c69b5' },
  netflix: { name: 'Netflix', mark: 'N', color: '#d9232b' },
  disney_plus: { name: 'Disney+', mark: 'D+', color: '#263f86' },
  prime_video: { name: 'Prime Video', mark: 'P', color: '#0077a8' },
  crunchyroll: { name: 'Crunchyroll', mark: 'C', color: '#d9580d' },
  iqiyi: { name: '爱奇艺', mark: 'i', color: '#00a84f' },
  tencent: { name: '腾讯视频', mark: 'T', color: '#e86a17' },
  youku: { name: '优酷', mark: 'Y', color: '#1978ef' },
  acfun: { name: 'AcFun', mark: 'A', color: '#e94b1e' },
  viu: { name: 'Viu', mark: 'V', color: '#c79500' },
  mgtv: { name: '芒果 TV', mark: 'M', color: '#df5b1f' },
  migu: { name: '咪咕视频', mark: '咪', color: '#cc2b6f' },
  youtube: { name: 'YouTube', mark: '▶', color: '#d52d2d' },
  other: { name: '其他平台', mark: '↗', color: '#585c5d' },
};

export function getPlatformInfo(platform: string): PlatformInfo {
  return PLATFORMS[platform] || PLATFORMS.other;
}

export function getSeasonLabel(
  seasons: { key: string; label: string; short: string; state: string }[],
  key: string,
): string {
  if (key === 'all') return '全部季度';
  return seasons.find((season) => season.key === key)?.label || key;
}

export function getSeasonShort(
  seasons: { key: string; label: string; short: string; state: string }[],
  key: string,
): string {
  return seasons.find((season) => season.key === key)?.short || key;
}

export function getWeekdayLabel(weekday: number | null): string {
  return WEEKDAYS.find((day) => day.value === weekday)?.label || '待定';
}

export function getDayBadge(item: Anime): string {
  if (item.air.web || (item.air.raw || '').includes('网络')) return '网络';
  if (item.air.weekday) return getWeekdayLabel(item.air.weekday);
  return '待定';
}

export function scheduleShort(item: Anime): string {
  if (item.air.weekday && item.air.time) return `${getWeekdayLabel(item.air.weekday)} ${item.air.time}`;
  if (item.air.weekday) {
    if (item.air.web || (item.air.raw || '').includes('网络')) return '网络放送';
    const raw = item.air.raw || '';
    const dated = raw.replace(/^(\d{1,2}\/\d{1,2})周[一二三四五六日天]/, '$1 ');
    if (dated && dated !== raw) return dated;
    if (raw) return raw;
    return getWeekdayLabel(item.air.weekday);
  }
  if (item.air.web || (item.air.raw || '').includes('网络')) return '网络放送';
  if (item.air.raw) return item.air.raw;
  return '档期待定';
}

export function scheduleLong(item: Anime): string {
  if (item.air.weekday && item.air.time) {
    return `每周${getWeekdayLabel(item.air.weekday).replace(/^周/, '')} ${item.air.time}`;
  }
  if (item.air.raw) return item.air.raw;
  if (item.air.web) return '网络放送';
  return '档期待定';
}

/** The yuc episode field is a human label (全12话 / P1=13话 / 年番…).
 *  Only take a number when a "N 话" count is present; labels such as 年番 or
 *  长篇 stay unknown and the progress picker falls back to a numeric input. */
export function getEpisodeTotal(item: Anime): number | null {
  const match = (item.episodes || '').match(/(\d+)\s*话/);
  if (!match) return null;
  const total = Number(match[1]);
  return Number.isFinite(total) && total > 0 ? total : null;
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] || status;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactText(value: string): string {
  return normalizeText(value).replace(/\s+/g, '');
}

function searchHaystack(item: Anime): { normal: string; compact: string } {
  const pieces = [
    item.title,
    item.titleJp || '',
    item.originLabel,
    item.originNote || '',
    item.year,
    item.formatLabel,
    ...item.genres,
    ...item.tags,
    ...item.cast,
    ...Object.keys(item.staff),
    ...Object.values(item.staff),
  ];
  const joined = pieces.join(' ');
  const compactParts = [
    item.originLabel,
    item.originNote || '',
    ...item.tags,
    ...item.genres,
    item.title,
    item.titleJp || '',
  ];
  return { normal: normalizeText(joined), compact: compactText(compactParts.join('')) };
}

export function matchesFilters(
  item: Anime,
  filters: FilterState,
  bookmarks: Set<string>,
  skip?: FilterKey,
): boolean {
  if (skip !== 'year' && filters.year !== 'all' && item.year !== filters.year) return false;
  if (skip !== 'quarter' && filters.quarter !== 'all' && item.season.slice(5, 7) !== filters.quarter) return false;
  if (skip !== 'format' && filters.format !== 'all' && item.format !== filters.format) return false;
  if (skip !== 'genre' && filters.genre && !item.genres.includes(filters.genre)) return false;

  if (skip !== 'day') {
    if (filters.day === 'other') {
      if (item.air.weekday !== null) return false;
    } else if (filters.day !== 'all' && item.air.weekday !== Number(filters.day)) {
      return false;
    }
  }

  if (skip !== 'origin' && filters.origin !== 'all' && item.origin !== filters.origin) return false;
  if (skip !== 'onlyBookmarked' && filters.onlyBookmarked && !bookmarks.has(item.id)) return false;
  if (skip !== 'hasPv' && filters.hasPv && !item.pv) return false;
  if (skip !== 'hasPlatform' && filters.hasPlatform && item.streams.length === 0) return false;

  if (skip !== 'query' && filters.query.trim()) {
    const tokens = normalizeText(filters.query).split(' ').filter(Boolean);
    if (tokens.length) {
      const { normal, compact } = searchHaystack(item);
      const tokenMatch = tokens.every((token) => normal.includes(token) || compact.includes(token.replace(/\s+/g, '')));
      if (!tokenMatch) return false;
    }
  }

  return true;
}

function timeToMinutes(time: string | null): number {
  if (!time) return Number.POSITIVE_INFINITY;
  const match = time.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return Number.POSITIVE_INFINITY;
  return Number(match[1]) * 60 + Number(match[2]);
}

function rawDateValue(raw: string | null): number {
  if (!raw) return Number.POSITIVE_INFINITY;
  const match = raw.match(/(\d{1,2})\/(\d{1,2})/);
  if (!match) return Number.POSITIVE_INFINITY;
  return Number(match[1]) * 100 + Number(match[2]);
}

export function compareByAirtime(a: Anime, b: Anime): number {
  const weekdayA = a.air.weekday ?? 99;
  const weekdayB = b.air.weekday ?? 99;
  if (weekdayA !== weekdayB) return weekdayA - weekdayB;
  const timeA = timeToMinutes(a.air.time);
  const timeB = timeToMinutes(b.air.time);
  if (timeA !== timeB) return timeA - timeB;
  const rawA = rawDateValue(a.air.raw);
  const rawB = rawDateValue(b.air.raw);
  if (rawA !== rawB) return rawA - rawB;
  return a.title.localeCompare(b.title, 'zh-Hans-CN');
}

export function sortAnime(items: Anime[], sort: SortKey): Anime[] {
  const list = [...items];
  if (sort === 'newest') {
    return list.sort((a, b) => {
      if (a.premiereDate && b.premiereDate && a.premiereDate !== b.premiereDate) {
        return b.premiereDate.localeCompare(a.premiereDate);
      }
      if (a.premiereDate && !b.premiereDate) return -1;
      if (!a.premiereDate && b.premiereDate) return 1;
      return a.title.localeCompare(b.title, 'zh-Hans-CN');
    });
  }
  if (sort === 'airtime') return list.sort(compareByAirtime);
  if (sort === 'name') return list.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hans-CN'));
  if (sort === 'pv') return list.sort((a, b) => Number(Boolean(b.pv)) - Number(Boolean(a.pv)));
  if (sort === 'platform') {
    return list.sort((a, b) => Number(b.streams.length > 0) - Number(a.streams.length > 0));
  }
  return list;
}

export function getFacetCounts(items: Anime[], filters: FilterState, bookmarks: Set<string>): FacetCounts {
  const years: Record<string, number> = { all: 0 };
  const quarters: Record<string, number> = { all: 0, '01': 0, '04': 0, '07': 0, '10': 0 };
  const formats: Record<string, number> = { all: 0, tv: 0, short: 0, other: 0 };
  const genres: Record<string, number> = {};
  const days: Record<string, number> = { all: 0, other: 0, '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0 };
  const origins: Record<string, number> = { all: 0, original: 0, manga: 0, novel: 0, game: 0, other: 0 };

  for (const item of items) {
    if (matchesFilters(item, filters, bookmarks, 'year')) {
      years[item.year] = (years[item.year] || 0) + 1;
      years.all += 1;
    }
    if (matchesFilters(item, filters, bookmarks, 'quarter')) {
      const quarter = item.season.slice(5, 7);
      quarters[quarter] = (quarters[quarter] || 0) + 1;
      quarters.all += 1;
    }
    if (matchesFilters(item, filters, bookmarks, 'format')) {
      formats[item.format] = (formats[item.format] || 0) + 1;
      formats.all += 1;
    }
    if (matchesFilters(item, filters, bookmarks, 'genre')) {
      for (const genre of item.genres) genres[genre] = (genres[genre] || 0) + 1;
    }
    if (matchesFilters(item, filters, bookmarks, 'day')) {
      days.all += 1;
      if (item.air.weekday) days[String(item.air.weekday)] += 1;
      else days.other += 1;
    }
    if (matchesFilters(item, filters, bookmarks, 'origin')) {
      origins.all += 1;
      origins[item.origin] = (origins[item.origin] || 0) + 1;
    }
  }

  return { years, quarters, formats, genres, days, origins };
}

export function getGenreOptions(
  genres: Record<string, number>,
  selected: string | null,
  expanded: boolean,
): string[] {
  const ranked = Object.entries(genres)
    .filter(([, count]) => count > 0)
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        (GENRE_TYPES.indexOf(a[0]) === -1 ? 999 : GENRE_TYPES.indexOf(a[0])) -
          (GENRE_TYPES.indexOf(b[0]) === -1 ? 999 : GENRE_TYPES.indexOf(b[0])),
    )
    .map(([genre]) => genre);
  const list = ranked.slice(0, expanded ? GENRE_TYPES.length : 12);
  if (selected && !list.includes(selected)) list.unshift(selected);
  return list;
}

export function previewEmbedUrl(preview: PreviewLink): string {
  if (preview.provider === 'bilibili') {
    const id = preview.bvid
      ? `bvid=${encodeURIComponent(preview.bvid)}`
      : `aid=${encodeURIComponent(preview.aid || '')}`;
    return `https://player.bilibili.com/player.html?${id}&page=1&high_quality=1&danmaku=0&autoplay=0`;
  }
  if (preview.provider === 'youtube' && preview.youtubeId) {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(preview.youtubeId)}?rel=0&modestbranding=1`;
  }
  return preview.url;
}

export function moegirlSearchUrl(query: string): string {
  return `https://zh.moegirl.org.cn/index.php?search=${encodeURIComponent(query)}`;
}

// Plain outbound link only. The app never fetches or embeds anything from
// this third-party site; the browser simply opens its public search page.
export function girigiriSearchUrl(title: string): string {
  const query = title.trim().slice(0, 100);
  return `https://ani.girigirilove.com/search?q=${encodeURIComponent(query)}`;
}

export function todayWeekday(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

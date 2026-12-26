export type Origin = 'original' | 'manga' | 'novel' | 'game' | 'other';
export type SortKey = 'recommended' | 'newest' | 'airtime' | 'name' | 'pv' | 'platform';
export type DayFilter = 'all' | 'other' | `${number}`;
export type AnimeFormat = 'tv' | 'short' | 'other';
export type FormatFilter = 'all' | AnimeFormat;
export type FollowStatus = 'plan' | 'watching' | 'completed';
export type LibraryStatusFilter = 'all' | FollowStatus;

export interface FollowEntry {
  status: FollowStatus;
  /** Episodes watched so far. Zero for "plan"; completed entries are clamped to the known total. */
  progress: number;
  updatedAt: number;
}

export interface AnimeAir {
  weekday: number | null;
  time: string | null;
  start: string | null;
  raw: string | null;
  web: boolean;
  note: string | null;
}

export interface StreamLink {
  platform: string;
  url: string;
  area: string | null;
}

export interface PreviewLink {
  provider: 'bilibili' | 'youtube';
  bvid: string | null;
  aid: string | null;
  youtubeId: string | null;
  url: string;
  label: string;
}

export interface GirigiriLink {
  kind: 'exact' | 'broad';
  /** Exact text placed in the GiriGiri search box. For exact matches this is
   *  the title exactly as GiriGiri returns it (HTML entities included). */
  query: string;
  /** Human-readable GiriGiri title for exact matches; null for broad searches. */
  matchedTitle: string | null;
}

export interface Anime {
  id: string;
  season: string;
  year: string;
  title: string;
  titleJp: string | null;
  cover: string | null;
  origin: Origin;
  originLabel: string;
  originNote: string | null;
  tags: string[];
  genres: string[];
  format: AnimeFormat;
  formatLabel: string;
  briefLabel: string | null;
  premiereDate: string | null;
  status: string;
  episodes: string | null;
  continuing: boolean;
  brief: boolean;
  air: AnimeAir;
  staff: Record<string, string>;
  cast: string[];
  streams: StreamLink[];
  pv: PreviewLink | null;
  officialUrl: string | null;
  girigiri: GirigiriLink | null;
  featured: boolean;
  featuredRank: number | null;
}

export interface SeasonMeta {
  key: string;
  label: string;
  short: string;
  state: string;
  range: string;
  sourceUrl: string;
  sourceUpdatedAt: string | null;
}

export interface DataAttribution {
  name: string;
  project: string;
  projectUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
}

export interface CatalogDoc {
  meta: {
    version: number;
    generatedAt: string;
    sourceBuiltAt: string | null;
    title: string;
    seasons: SeasonMeta[];
    source: DataAttribution;
  };
  seasons: SeasonMeta[];
  items: Anime[];
}

export interface FilterState {
  year: 'all' | string;
  quarter: 'all' | '01' | '04' | '07' | '10';
  format: FormatFilter;
  genre: string | null;
  day: DayFilter;
  origin: Origin | 'all';
  query: string;
  onlyBookmarked: boolean;
  hasPv: boolean;
  hasPlatform: boolean;
  sort: SortKey;
}

export type FilterKey = keyof FilterState;

export interface FacetCounts {
  years: Record<string, number>;
  quarters: Record<string, number>;
  formats: Record<string, number>;
  genres: Record<string, number>;
  days: Record<string, number>;
  origins: Record<string, number>;
}

export interface WikiSummary {
  status: 'found' | 'missing';
  title: string;
  extract?: string;
  pageId?: number;
  url: string;
  searchUrl: string;
}

export type ViewMode = 'grid' | 'schedule';

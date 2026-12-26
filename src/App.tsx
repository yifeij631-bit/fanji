import { Search } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimeCard } from './components/AnimeCard';
import { CatalogToolbar } from './components/CatalogToolbar';
import { DetailDrawer } from './components/DetailDrawer';
import { Footer } from './components/Footer';
import { Header, MobileNav } from './components/Header';
import { Hero } from './components/Hero';
import { LibraryBar, type LibraryStatusCounts } from './components/LibraryBar';
import { PlayerDialog } from './components/PlayerDialog';
import { SourcesDialog } from './components/SourcesDialog';
import { Ticker } from './components/Ticker';
import { Timetable } from './components/Timetable';
import catalogJson from './data/catalog.json';
import type { QuickPick } from './data/editorial';
import {
  FOLLOW_STATUS_LABELS,
  getEpisodeTotal,
  getFacetCounts,
  matchesFilters,
  sortAnime,
} from './lib/anime';
import type {
  Anime,
  CatalogDoc,
  FilterState,
  FollowEntry,
  FollowStatus,
  LibraryStatusFilter,
  ViewMode,
} from './types';

const catalog = catalogJson as unknown as CatalogDoc;
const ITEMS = catalog.items;
const SEASONS = catalog.seasons;

function currentHongKongQuarter(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const quarterMonth = month <= 3 ? '01' : month <= 6 ? '04' : month <= 9 ? '07' : '10';
  return `${year}-${quarterMonth}`;
}

const ACTUAL_CURRENT_SEASON_KEY = currentHongKongQuarter();
const CURRENT_SEASON_KEY = SEASONS.some((season) => season.key === ACTUAL_CURRENT_SEASON_KEY)
  ? ACTUAL_CURRENT_SEASON_KEY
  : [...SEASONS].filter((season) => season.key < ACTUAL_CURRENT_SEASON_KEY).sort((a, b) =>
      b.key.localeCompare(a.key),
    )[0]?.key || SEASONS[0].key;
const CURRENT_YEAR = CURRENT_SEASON_KEY.slice(0, 4);
const CURRENT_QUARTER = CURRENT_SEASON_KEY.slice(5, 7) as FilterState['quarter'];
const ALL_YEARS = [...new Set(ITEMS.map((item) => item.year))].sort().reverse();
const SEASON_YEARS = SEASONS.map((season) => Number(season.key.slice(0, 4)));
const YEAR_RANGE = `${Math.min(...SEASON_YEARS)}—${Math.max(...SEASON_YEARS)}`;
const CURRENT_SEASON_META = SEASONS.find((season) => season.key === CURRENT_SEASON_KEY) || SEASONS[0];
const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]));
const EDITORIAL_FEATURED = ITEMS.filter(
  (item) => item.featured && item.season === CURRENT_SEASON_KEY,
).sort(
  (a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0),
);
// When a scheduled refresh rolls into a quarter without hand-written editorial
// notes, fall back to the first covered works of that season in catalog order.
const FEATURED = EDITORIAL_FEATURED.length
  ? EDITORIAL_FEATURED
  : ITEMS.filter((item) => item.season === CURRENT_SEASON_KEY && item.cover).slice(0, 5);
const ARCHIVE_STATS = { yearRange: YEAR_RANGE, seasons: SEASONS.length, total: ITEMS.length };

const LEGACY_BOOKMARK_KEY = 'fanji:bookmarks:v1';
const FOLLOW_KEY = 'fanji:follows:v2';
const PAGE_SIZE = 12;

const INITIAL_FILTERS: FilterState = {
  year: CURRENT_YEAR,
  quarter: CURRENT_QUARTER,
  format: 'all',
  genre: null,
  day: 'all',
  origin: 'all',
  query: '',
  onlyBookmarked: false,
  hasPv: false,
  hasPlatform: false,
  sort: 'recommended',
};

function isFollowStatus(value: unknown): value is FollowStatus {
  return value === 'plan' || value === 'watching' || value === 'completed';
}

function loadFollows(): Record<string, FollowEntry> {
  const result: Record<string, FollowEntry> = {};
  const addStructured = (parsed: unknown) => {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
    for (const [id, raw] of Object.entries(parsed as Record<string, unknown>)) {
      if (!ITEM_MAP.has(id) || !raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      const value = raw as Record<string, unknown>;
      if (!isFollowStatus(value.status)) continue;
      const item = ITEM_MAP.get(id)!;
      const total = getEpisodeTotal(item);
      let status = value.status;
      let progress =
        typeof value.progress === 'number' && Number.isFinite(value.progress)
          ? Math.max(0, Math.floor(value.progress))
          : 0;
      if (status === 'plan') progress = 0;
      else if (status === 'watching') {
        if (total === 1) {
          status = 'completed';
          progress = 1;
        } else {
          progress = Math.max(1, progress || 1);
          if (total !== null) progress = Math.min(progress, total - 1);
        }
      } else if (status === 'completed') {
        progress = total ?? Math.max(1, progress || 1);
      }
      result[id] = {
        status,
        progress,
        updatedAt:
          typeof value.updatedAt === 'number' && Number.isFinite(value.updatedAt)
            ? value.updatedAt
            : Date.now(),
      };
    }
  };

  try {
    const raw = localStorage.getItem(FOLLOW_KEY);
    if (raw !== null) {
      addStructured(JSON.parse(raw) as unknown);
      return result;
    }
    // v0.3 bookmarked an array of IDs. Migrate those follows to "没开始看"
    // without losing the user's library, then persist the v2 shape on mount.
    const legacy = localStorage.getItem(LEGACY_BOOKMARK_KEY);
    if (!legacy) return {};
    const parsed = JSON.parse(legacy) as unknown;
    if (!Array.isArray(parsed)) return {};
    const now = Date.now();
    for (const id of parsed) {
      if (typeof id === 'string' && ITEM_MAP.has(id) && !result[id]) {
        result[id] = { status: 'plan', progress: 0, updatedAt: now };
      }
    }
  } catch {
    return {};
  }
  return result;
}

function EmptyState({
  libraryEmpty,
  libraryStatusEmpty,
  libraryStatusLabel,
  hasActiveFilters,
  relaxedCount,
  onReset,
  onShowAll,
  onShowLibrary,
}: {
  libraryEmpty: boolean;
  libraryStatusEmpty: boolean;
  libraryStatusLabel: string;
  hasActiveFilters: boolean;
  relaxedCount: number;
  onReset: () => void;
  onShowAll: () => void;
  onShowLibrary: () => void;
}) {
  const title = libraryEmpty
    ? '追番清单还是空的'
    : libraryStatusEmpty
      ? '这个状态下还没有番剧'
      : '没有找到符合条件的作品';
  const description = libraryEmpty
    ? '在任意作品的封面右上角点一下书签，它就会出现在这里。'
    : libraryStatusEmpty
      ? `当前没有标记为「${libraryStatusLabel}」的追番。可以在作品卡片下方更新观看状态。`
      : relaxedCount > 0
        ? `当前范围没有结果，但放宽年份和季度后还有 ${relaxedCount} 部符合条件。`
        : '换一个关键词，或把筛选条件放宽一点试试。';
  return (
    <div className="empty-state">
      <div className="empty-art" aria-hidden="true">
        <span className="empty-art-ring" />
        <Search size={34} strokeWidth={1.7} />
        <i>?</i>
      </div>
      <span className="eyebrow">NO MATCHES · 空结果</span>
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="empty-actions">
        {libraryEmpty ? (
          <button type="button" className="primary-button" onClick={onReset}>
            去发现新番
          </button>
        ) : libraryStatusEmpty ? (
          <button type="button" className="primary-button" onClick={onShowLibrary}>
            查看全部追番
          </button>
        ) : (
          relaxedCount > 0 && (
            <button type="button" className="primary-button" onClick={onShowAll}>
              在全部年份 / 季度查看 {relaxedCount} 部
            </button>
          )
        )}
        {hasActiveFilters && !libraryEmpty && !libraryStatusEmpty && (
          <button type="button" className="secondary-button" onClick={onReset}>
            清空筛选
          </button>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const deferredQuery = useDeferredValue(filters.query);
  const effectiveFilters = useMemo<FilterState>(
    () => ({ ...filters, query: deferredQuery }),
    [filters, deferredQuery],
  );

  const [follows, setFollows] = useState<Record<string, FollowEntry>>(loadFollows);
  const bookmarkSet = useMemo(() => new Set(Object.keys(follows)), [follows]);
  const [libraryStatus, setLibraryStatus] = useState<LibraryStatusFilter>('all');

  const [view, setView] = useState<ViewMode>('grid');
  const [heroIndex, setHeroIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [genreExpanded, setGenreExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<number | undefined>(undefined);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const siteRef = useRef<HTMLDivElement>(null);

  const selectedItem = selectedId ? ITEM_MAP.get(selectedId) || null : null;
  const playerItem = playerId ? ITEM_MAP.get(playerId) || null : null;
  const anyOverlay = Boolean(selectedItem || playerItem || sourcesOpen);

  useEffect(() => {
    try {
      localStorage.setItem(FOLLOW_KEY, JSON.stringify(follows));
      localStorage.removeItem(LEGACY_BOOKMARK_KEY);
    } catch {
      // Private mode or blocked storage still leaves bookmarks usable in memory.
    }
  }, [follows]);

  useEffect(() => {
    const site = siteRef.current;
    if (!site) return;
    if (anyOverlay) {
      site.setAttribute('inert', '');
      site.setAttribute('aria-hidden', 'true');
    } else {
      site.removeAttribute('inert');
      site.removeAttribute('aria-hidden');
    }
    return () => {
      site.removeAttribute('inert');
      site.removeAttribute('aria-hidden');
    };
  }, [anyOverlay]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || anyOverlay) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInputRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [anyOverlay]);

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const counts = useMemo(
    () => getFacetCounts(ITEMS, effectiveFilters, bookmarkSet),
    [effectiveFilters, bookmarkSet],
  );

  const preStatusFiltered = useMemo(
    () =>
      sortAnime(
        ITEMS.filter((item) => matchesFilters(item, effectiveFilters, bookmarkSet)),
        effectiveFilters.sort,
      ),
    [effectiveFilters, bookmarkSet],
  );

  const libraryCounts = useMemo<LibraryStatusCounts>(() => {
    const result: LibraryStatusCounts = {
      all: preStatusFiltered.length,
      plan: 0,
      watching: 0,
      completed: 0,
    };
    if (effectiveFilters.onlyBookmarked) {
      for (const item of preStatusFiltered) {
        const status = follows[item.id]?.status;
        if (status) result[status] += 1;
      }
    }
    return result;
  }, [preStatusFiltered, follows, effectiveFilters.onlyBookmarked]);

  const filtered = useMemo(() => {
    if (!effectiveFilters.onlyBookmarked || libraryStatus === 'all') return preStatusFiltered;
    return preStatusFiltered.filter((item) => follows[item.id]?.status === libraryStatus);
  }, [preStatusFiltered, effectiveFilters.onlyBookmarked, libraryStatus, follows]);

  const relaxedFiltered = useMemo(() => {
    if (effectiveFilters.year === 'all' && effectiveFilters.quarter === 'all') return filtered;
    const list = ITEMS.filter((item) =>
      matchesFilters(item, { ...effectiveFilters, year: 'all', quarter: 'all' }, bookmarkSet),
    );
    const statusScoped =
      effectiveFilters.onlyBookmarked && libraryStatus !== 'all'
        ? list.filter((item) => follows[item.id]?.status === libraryStatus)
        : list;
    return sortAnime(statusScoped, effectiveFilters.sort);
  }, [effectiveFilters, bookmarkSet, filtered, libraryStatus, follows]);

  const relaxedCount = relaxedFiltered.length;
  const otherScopeCount =
    effectiveFilters.year === 'all' && effectiveFilters.quarter === 'all'
      ? 0
      : Math.max(0, relaxedFiltered.length - filtered.length);

  const totalPv = useMemo(() => ITEMS.filter((item) => item.pv).length, []);
  const totalWithPlatform = useMemo(() => ITEMS.filter((item) => item.streams.length > 0).length, []);
  const currentSeasonItems = useMemo(
    () => ITEMS.filter((item) => item.season === CURRENT_SEASON_KEY),
    [],
  );

  const hasActiveFilters = Boolean(
    filters.query.trim() ||
      filters.year !== CURRENT_YEAR ||
      filters.quarter !== CURRENT_QUARTER ||
      filters.format !== 'all' ||
      filters.genre ||
      filters.day !== 'all' ||
      filters.origin !== 'all' ||
      filters.onlyBookmarked ||
      filters.hasPv ||
      filters.hasPlatform,
  );

  const scrollToCatalog = () => {
    window.requestAnimationFrame(() => {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const showToast = (message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  };

  const updateFilters = (patch: Partial<FilterState>) => {
    setFilters((previous) => ({ ...previous, ...patch }));
    setVisibleCount(PAGE_SIZE);
  };

  const resetFilters = () => {
    setFilters((previous) => ({
      ...previous,
      year: CURRENT_YEAR,
      quarter: CURRENT_QUARTER,
      format: 'all',
      genre: null,
      day: 'all',
      origin: 'all',
      query: '',
      onlyBookmarked: false,
      hasPv: false,
      hasPlatform: false,
    }));
    setLibraryStatus('all');
    setVisibleCount(PAGE_SIZE);
  };

  const handleQueryChange = (value: string) => updateFilters({ query: value });

  const handleQuickPick = (pick: QuickPick) => {
    setFilters((previous) => ({
      ...previous,
      year: CURRENT_YEAR,
      quarter: CURRENT_QUARTER,
      format: 'all',
      genre: pick.kind === 'genre' ? pick.value : null,
      day: 'all',
      origin: pick.kind === 'origin' ? pick.value : 'all',
      query: pick.kind === 'query' ? pick.value : '',
      onlyBookmarked: false,
      hasPv: false,
      hasPlatform: false,
      sort: 'recommended',
    }));
    setView('grid');
    setLibraryStatus('all');
    setVisibleCount(PAGE_SIZE);
    scrollToCatalog();
  };

  const toggleBookmark = (item: Anime) => {
    const exists = bookmarkSet.has(item.id);
    setFollows((previous) => {
      if (exists) {
        const next = { ...previous };
        delete next[item.id];
        return next;
      }
      return {
        ...previous,
        [item.id]: { status: 'plan', progress: 0, updatedAt: Date.now() },
      };
    });
    showToast(exists ? `已移出追番：${item.title}` : `已加入追番 · 没开始看：${item.title}`);
  };

  const setFollowStatus = (item: Anime, status: FollowStatus) => {
    const total = getEpisodeTotal(item);
    if (status === 'watching' && total === 1) return;
    setFollows((previous) => {
      const current = previous[item.id];
      if (!current) return previous;
      let progress = current.progress || 0;
      if (status === 'plan') progress = 0;
      else if (status === 'completed') progress = total ?? Math.max(1, progress);
      else if (status === 'watching') {
        progress = Math.max(1, progress || 1);
        if (total !== null) progress = Math.min(progress, total - 1);
      }
      return { ...previous, [item.id]: { status, progress, updatedAt: Date.now() } };
    });
    if (status === 'completed') showToast(`已看完：${item.title}`);
    else if (status === 'plan') showToast(`已标记为没开始看：${item.title}`);
    else showToast(`已标记为未看完：${item.title}`);
  };

  const setFollowProgress = (item: Anime, value: number) => {
    if (!Number.isFinite(value) || value < 1) return;
    const total = getEpisodeTotal(item);
    const progress = Math.min(Math.floor(value), total ?? 9999);
    const status: FollowStatus = total !== null && progress >= total ? 'completed' : 'watching';
    setFollows((previous) => {
      const current = previous[item.id];
      if (!current) return previous;
      return { ...previous, [item.id]: { ...current, status, progress, updatedAt: Date.now() } };
    });
    if (status === 'completed') showToast(`已看完：${item.title}`);
    else showToast(`已看到第 ${progress} 集：${item.title}`);
  };

  const handleHome = () => {
    setView('grid');
    setLibraryStatus('all');
    setFilters((previous) =>
      previous.onlyBookmarked ? { ...previous, onlyBookmarked: false } : previous,
    );
    setVisibleCount(PAGE_SIZE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSchedule = () => {
    setView('schedule');
    setLibraryStatus('all');
    setFilters((previous) => {
      const broadScope = previous.year === 'all' && previous.quarter === 'all';
      return {
        ...previous,
        onlyBookmarked: false,
        ...(broadScope ? { year: CURRENT_YEAR, quarter: CURRENT_QUARTER } : {}),
      };
    });
    setVisibleCount(PAGE_SIZE);
    scrollToCatalog();
  };

  const handleLibrary = () => {
    setView('grid');
    setLibraryStatus('all');
    setFilters((previous) => ({
      ...previous,
      year: 'all',
      quarter: 'all',
      format: 'all',
      genre: null,
      day: 'all',
      origin: 'all',
      query: '',
      onlyBookmarked: true,
      hasPv: false,
      hasPlatform: false,
    }));
    setVisibleCount(PAGE_SIZE);
    scrollToCatalog();
  };

  const handleViewChange = (nextView: ViewMode) => {
    setView(nextView);
    setVisibleCount(PAGE_SIZE);
  };

  const handleSearchSubmit = () => {
    scrollToCatalog();
  };

  const handleSearchFocus = () => {
    searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => searchInputRef.current?.focus({ preventScroll: true }), 180);
  };

  const handleOpenDetail = (item: Anime) => setSelectedId(item.id);
  const handlePlay = (item: Anime) => {
    if (!item.pv) return;
    setSelectedId(null);
    setPlayerId(item.id);
  };

  const handleExpandScope = () => {
    setFilters((previous) => ({ ...previous, year: 'all', quarter: 'all' }));
    setVisibleCount(PAGE_SIZE);
  };

  const paged = filtered.slice(0, visibleCount);
  const libraryEmpty = effectiveFilters.onlyBookmarked && bookmarkSet.size === 0;
  const libraryStatusEmpty =
    effectiveFilters.onlyBookmarked &&
    libraryStatus !== 'all' &&
    filtered.length === 0 &&
    preStatusFiltered.length > 0;
  const currentSeason = {
    ...CURRENT_SEASON_META,
    state:
      CURRENT_SEASON_KEY === ACTUAL_CURRENT_SEASON_KEY ? '放送中' : CURRENT_SEASON_META.state,
  };
  const currentSeasonPv = currentSeasonItems.filter((item) => item.pv).length;

  return (
    <>
      <div className="site" ref={siteRef}>
        <Header
          bookmarkCount={bookmarkSet.size}
          view={view}
          libraryActive={filters.onlyBookmarked}
          onHome={handleHome}
          onSchedule={handleSchedule}
          onLibrary={handleLibrary}
          onSearchFocus={handleSearchFocus}
          onOpenSources={() => setSourcesOpen(true)}
        />

        <main>
          <Hero
            featured={FEATURED}
            heroIndex={heroIndex}
            currentSeason={currentSeason}
            archiveLabel={`${YEAR_RANGE} ARCHIVE · VOL.04`}
            query={filters.query}
            searchInputRef={searchInputRef}
            stats={{ total: ITEMS.length, pv: totalPv, platform: totalWithPlatform }}
            onQueryChange={handleQueryChange}
            onSearchSubmit={handleSearchSubmit}
            onQuickPick={handleQuickPick}
            onHeroChange={setHeroIndex}
            onOpenDetail={handleOpenDetail}
            onPlay={handlePlay}
          />

          <Ticker
            seasonLabel={currentSeason.label}
            seasonState={currentSeason.state}
            seasonTotal={currentSeasonItems.length}
            seasonPv={currentSeasonPv}
            platformTotal={totalWithPlatform}
          />

          <section id="catalog" className="catalog-section" aria-labelledby="catalog-title">
            <div className="container">
              <CatalogToolbar
                filters={filters}
                counts={counts}
                years={ALL_YEARS}
                view={view}
                total={filtered.length}
                otherScopeCount={otherScopeCount}
                hasActiveFilters={hasActiveFilters}
                genreExpanded={genreExpanded}
                onUpdate={updateFilters}
                onReset={resetFilters}
                onViewChange={handleViewChange}
                onToggleGenreExpanded={() => setGenreExpanded((value) => !value)}
                onExpandScope={handleExpandScope}
              />

              {filters.onlyBookmarked && bookmarkSet.size > 0 && (
                <LibraryBar
                  counts={libraryCounts}
                  selected={libraryStatus}
                  onSelect={(status) => {
                    setLibraryStatus(status);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              )}

              {filtered.length === 0 ? (
                <EmptyState
                  libraryEmpty={libraryEmpty}
                  libraryStatusEmpty={libraryStatusEmpty}
                  libraryStatusLabel={libraryStatus === 'all' ? '' : FOLLOW_STATUS_LABELS[libraryStatus]}
                  hasActiveFilters={hasActiveFilters}
                  relaxedCount={relaxedCount}
                  onReset={resetFilters}
                  onShowAll={handleExpandScope}
                  onShowLibrary={() => {
                    setLibraryStatus('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              ) : view === 'grid' ? (
                <>
                  <div className="card-grid" data-testid="card-grid">
                    {paged.map((item) => (
                      <AnimeCard
                        key={item.id}
                        item={item}
                        bookmarked={bookmarkSet.has(item.id)}
                        onOpen={handleOpenDetail}
                        onToggleBookmark={toggleBookmark}
                        onPlay={handlePlay}
                        follow={follows[item.id] ?? null}
                        showFollowControls={filters.onlyBookmarked}
                        onSetFollowStatus={setFollowStatus}
                        onSetFollowProgress={setFollowProgress}
                      />
                    ))}
                  </div>
                  {visibleCount < filtered.length && (
                    <div className="load-more-row">
                      <button
                        type="button"
                        className="load-more-button"
                        onClick={() => setVisibleCount((value) => value + PAGE_SIZE)}
                      >
                        再展开 {Math.min(PAGE_SIZE, filtered.length - visibleCount)} 部
                        <span>
                          {visibleCount} / {filtered.length}
                        </span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <Timetable
                  items={filtered}
                  bookmarks={bookmarkSet}
                  highlightToday={
                    effectiveFilters.year === CURRENT_YEAR && effectiveFilters.quarter === CURRENT_QUARTER
                  }
                  onOpen={handleOpenDetail}
                  onToggleBookmark={toggleBookmark}
                  onPlay={handlePlay}
                />
              )}
            </div>
          </section>
        </main>

        <Footer onOpenSources={() => setSourcesOpen(true)} archiveStats={ARCHIVE_STATS} />

        <MobileNav
          view={view}
          libraryActive={filters.onlyBookmarked}
          bookmarkCount={bookmarkSet.size}
          onHome={handleHome}
          onSchedule={handleSchedule}
          onLibrary={handleLibrary}
        />
      </div>

      {selectedItem && (
        <DetailDrawer
          key={selectedItem.id}
          item={selectedItem}
          seasons={SEASONS}
          bookmarked={bookmarkSet.has(selectedItem.id)}
          follow={follows[selectedItem.id] ?? null}
          onClose={() => setSelectedId(null)}
          onToggleBookmark={toggleBookmark}
          onSetFollowStatus={setFollowStatus}
          onSetFollowProgress={setFollowProgress}
          onPlay={handlePlay}
        />
      )}

      {playerItem?.pv && (
        <PlayerDialog key={playerItem.id} item={playerItem} onClose={() => setPlayerId(null)} />
      )}

      {sourcesOpen && (
        <SourcesDialog
          source={catalog.meta.source}
          sourceBuiltAt={catalog.meta.sourceBuiltAt}
          archiveStats={ARCHIVE_STATS}
          onClose={() => setSourcesOpen(false)}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
}

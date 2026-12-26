import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  LayoutGrid,
  RotateCcw,
} from 'lucide-react';
import {
  DAY_OPTIONS,
  FORMAT_OPTIONS,
  ORIGIN_OPTIONS,
  QUARTER_OPTIONS,
  getGenreOptions,
} from '../lib/anime';
import type { FacetCounts, FilterState, SortKey, ViewMode } from '../types';

interface CatalogToolbarProps {
  filters: FilterState;
  counts: FacetCounts;
  years: string[];
  view: ViewMode;
  total: number;
  otherScopeCount: number;
  hasActiveFilters: boolean;
  genreExpanded: boolean;
  onUpdate: (patch: Partial<FilterState>) => void;
  onReset: () => void;
  onViewChange: (view: ViewMode) => void;
  onToggleGenreExpanded: () => void;
  onExpandScope: () => void;
}

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'recommended', label: '推荐顺序' },
  { value: 'newest', label: '最新开播' },
  { value: 'airtime', label: '放送时间' },
  { value: 'name', label: '名称 A–Z' },
  { value: 'pv', label: '有预告优先' },
  { value: 'platform', label: '有正版入口优先' },
];

export function CatalogToolbar({
  filters,
  counts,
  years,
  view,
  total,
  otherScopeCount,
  hasActiveFilters,
  genreExpanded,
  onUpdate,
  onReset,
  onViewChange,
  onToggleGenreExpanded,
  onExpandScope,
}: CatalogToolbarProps) {
  const genreOptions = getGenreOptions(counts.genres, filters.genre, genreExpanded);
  const genreTotal = Object.values(counts.genres).filter((count) => count > 0).length;
  const moreGenres = Math.max(0, genreTotal - Math.min(genreTotal, genreExpanded ? 24 : 12));

  const summaryParts: string[] = [];
  if (filters.onlyBookmarked) summaryParts.push('我的追番');
  if (filters.query.trim()) summaryParts.push(`搜索「${filters.query.trim()}」`);
  if (filters.year !== 'all') summaryParts.push(`${filters.year} 年`);
  if (filters.quarter !== 'all') {
    summaryParts.push(
      QUARTER_OPTIONS.find((option) => option.value === filters.quarter)?.label.replace(' · ', ' ') || '',
    );
  }
  if (filters.format !== 'all') {
    summaryParts.push(FORMAT_OPTIONS.find((option) => option.value === filters.format)?.label || '');
  }
  if (filters.genre) summaryParts.push(`类型 · ${filters.genre}`);
  if (filters.day !== 'all') {
    summaryParts.push(
      filters.day === 'other'
        ? '网络 / 待定'
        : DAY_OPTIONS.find((option) => option.value === filters.day)?.label || '',
    );
  }
  if (filters.origin !== 'all') {
    summaryParts.push(ORIGIN_OPTIONS.find((option) => option.value === filters.origin)?.label || '');
  }
  if (filters.hasPv) summaryParts.push('有预告');
  if (filters.hasPlatform) summaryParts.push('有正版入口');

  return (
    <div className="catalog-toolbar">
      <div className="catalog-heading">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-dot" />
            DISCOVER
            <span className="eyebrow-rule" />
            <span>发现</span>
          </div>
          <h2 id="catalog-title" className="section-title">
            挑一部，加入今晚的片单
          </h2>
        </div>
        <div className="view-switch" role="group" aria-label="展示方式">
          <button
            type="button"
            className={view === 'grid' ? 'is-active' : ''}
            onClick={() => onViewChange('grid')}
            aria-pressed={view === 'grid'}
          >
            <LayoutGrid size={16} />
            卡片
          </button>
          <button
            type="button"
            className={view === 'schedule' ? 'is-active' : ''}
            onClick={() => onViewChange('schedule')}
            aria-pressed={view === 'schedule'}
          >
            <CalendarDays size={16} />
            放送表
          </button>
        </div>
      </div>

      <div className="filter-panel" aria-label="筛选条件">
        <div className="season-tabs-row">
          <span className="filter-label season-label">季度</span>
          <div className="filter-chips quarter-chips" role="group" aria-label="季度">
            {QUARTER_OPTIONS.map((option) => {
              const count = counts.quarters[option.value] ?? 0;
              const active = filters.quarter === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-chip ${active ? 'is-active' : ''} ${count === 0 && !active ? 'is-zero' : ''}`}
                  onClick={() => onUpdate({ quarter: option.value })}
                  aria-pressed={active}
                  title={option.hint}
                >
                  {option.label}
                  <span className="chip-count">{count}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="reset-button" onClick={onReset} disabled={!hasActiveFilters}>
            <RotateCcw size={14} />
            重置筛选
          </button>
        </div>

        <div className="filter-divider" />

        <div className="filter-row" data-filter="year">
          <span className="filter-label">年份</span>
          <div className="filter-chips" role="group" aria-label="年份">
            {[{ value: 'all', label: '全部' }, ...years.map((year) => ({ value: year, label: year }))].map((option) => {
              const count = counts.years[option.value] ?? 0;
              const active = filters.year === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-chip ${active ? 'is-active' : ''} ${count === 0 && !active ? 'is-zero' : ''}`}
                  onClick={() => onUpdate({ year: option.value })}
                  aria-pressed={active}
                >
                  {option.label}
                  <span className="chip-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-row" data-filter="format">
          <span className="filter-label">版本</span>
          <div className="filter-chips" role="group" aria-label="版本">
            {FORMAT_OPTIONS.map((option) => {
              const count = counts.formats[option.value] ?? 0;
              const active = filters.format === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-chip ${active ? 'is-active' : ''} ${count === 0 && !active ? 'is-zero' : ''}`}
                  onClick={() => onUpdate({ format: option.value })}
                  aria-pressed={active}
                  title={option.hint}
                >
                  {option.label}
                  <span className="chip-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-row" data-filter="genre">
          <span className="filter-label">类型</span>
          <div className="filter-chips" role="group" aria-label="类型">
            <button
              type="button"
              className={`filter-chip ${filters.genre === null ? 'is-active' : ''}`}
              onClick={() => onUpdate({ genre: null })}
              aria-pressed={filters.genre === null}
            >
              全部
            </button>
            {genreOptions.map((genre) => {
              const active = filters.genre === genre;
              return (
                <button
                  type="button"
                  key={genre}
                  className={`filter-chip ${active ? 'is-active' : ''}`}
                  onClick={() => onUpdate({ genre: active ? null : genre })}
                  aria-pressed={active}
                >
                  {genre}
                  <span className="chip-count">{counts.genres[genre] ?? 0}</span>
                </button>
              );
            })}
            {genreTotal > 12 && (
              <button type="button" className="filter-more" onClick={onToggleGenreExpanded}>
                {genreExpanded ? '收起类型' : `更多类型 ${moreGenres || ''}`}
                <ChevronDown size={14} className={genreExpanded ? 'is-flipped' : ''} />
              </button>
            )}
          </div>
        </div>

        <div className="filter-row" data-filter="day">
          <span className="filter-label">放送日</span>
          <div className="filter-chips" role="group" aria-label="放送日">
            {DAY_OPTIONS.map((option) => {
              const count = counts.days[option.value] ?? 0;
              const active = filters.day === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-chip ${active ? 'is-active' : ''} ${count === 0 && !active ? 'is-zero' : ''}`}
                  onClick={() => onUpdate({ day: option.value })}
                  aria-pressed={active}
                >
                  {option.label}
                  <span className="chip-count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-row filter-row--last" data-filter="origin">
          <span className="filter-label">原作</span>
          <div className="filter-chips" role="group" aria-label="原作">
            {ORIGIN_OPTIONS.map((option) => {
              const active = filters.origin === option.value;
              return (
                <button
                  type="button"
                  key={option.value}
                  className={`filter-chip ${active ? 'is-active' : ''}`}
                  onClick={() => onUpdate({ origin: option.value })}
                  aria-pressed={active}
                >
                  {option.label}
                  <span className="chip-count">{counts.origins[option.value] || 0}</span>
                </button>
              );
            })}
            <span className="filter-row-separator" aria-hidden="true" />
            <button
              type="button"
              className={`filter-toggle ${filters.hasPv ? 'is-active' : ''}`}
              onClick={() => onUpdate({ hasPv: !filters.hasPv })}
              aria-pressed={filters.hasPv}
            >
              {filters.hasPv && <Check size={13} strokeWidth={2.8} />}
              有预告
            </button>
            <button
              type="button"
              className={`filter-toggle ${filters.hasPlatform ? 'is-active' : ''}`}
              onClick={() => onUpdate({ hasPlatform: !filters.hasPlatform })}
              aria-pressed={filters.hasPlatform}
            >
              {filters.hasPlatform && <Check size={13} strokeWidth={2.8} />}
              有正版入口
            </button>
          </div>
          <label className="sort-control">
            <span>排序</span>
            <span className="sort-select-wrap">
              <select value={filters.sort} onChange={(event) => onUpdate({ sort: event.target.value as SortKey })}>
                {SORT_OPTIONS.map((option) => (
                  <option value={option.value} key={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          </label>
        </div>
      </div>

      <div className="result-bar">
        <div className="result-copy">
          <strong>{total}</strong>
          <span> 部作品</span>
          {summaryParts.length > 0 && <em>· {summaryParts.join(' · ')}</em>}
        </div>
        {otherScopeCount > 0 && (
          <button type="button" className="other-season-link" onClick={onExpandScope}>
            全部年份 / 季度还有 <b>{otherScopeCount}</b> 部
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

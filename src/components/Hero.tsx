import { ArrowUpRight, ChevronLeft, ChevronRight, Play, Search, Sparkles, X } from 'lucide-react';
import type { RefObject } from 'react';
import { featuredNotes, quickPicks } from '../data/editorial';
import type { QuickPick } from '../data/editorial';
import { scheduleLong } from '../lib/anime';
import type { Anime, SeasonMeta } from '../types';

interface HeroProps {
  featured: Anime[];
  heroIndex: number;
  currentSeason: SeasonMeta;
  archiveLabel: string;
  query: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  stats: { total: number; pv: number; platform: number };
  onQueryChange: (value: string) => void;
  onSearchSubmit: () => void;
  onQuickPick: (pick: QuickPick) => void;
  onHeroChange: (index: number) => void;
  onOpenDetail: (item: Anime) => void;
  onPlay: (item: Anime) => void;
}

export function Hero({
  featured,
  heroIndex,
  currentSeason,
  archiveLabel,
  query,
  searchInputRef,
  stats,
  onQueryChange,
  onSearchSubmit,
  onQuickPick,
  onHeroChange,
  onOpenDetail,
  onPlay,
}: HeroProps) {
  if (!featured.length) return null;
  const current = featured[heroIndex % featured.length];
  const note = featuredNotes[current.id];
  const goPrevious = () => onHeroChange((heroIndex - 1 + featured.length) % featured.length);
  const goNext = () => onHeroChange((heroIndex + 1) % featured.length);

  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-glow hero-glow--one" aria-hidden="true" />
      <div className="hero-glow hero-glow--two" aria-hidden="true" />
      <div className="container hero-grid">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow">
            <span className="eyebrow-dot" />
            <span>
              {currentSeason.label} · {currentSeason.state}
            </span>
            <span className="eyebrow-rule" />
            <span>{archiveLabel}</span>
          </div>

          <h1 id="hero-title" className="hero-title">
            这一季，
            <br />
            <span className="hero-title-accent">从哪一部</span>开始？
          </h1>

          <p className="hero-lead">
            把新番档期、百科和正版观看入口，收进同一页。
            <br />
            少翻几个标签页，多留一点时间给故事。
          </p>

          <form
            className="hero-search"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              onSearchSubmit();
            }}
          >
            <Search className="hero-search-icon" size={22} strokeWidth={2.2} aria-hidden="true" />
            <input
              ref={searchInputRef}
              className="hero-search-input"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="搜索番名、声优或题材…"
              aria-label="搜索番名、声优或题材"
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => onQueryChange('')}
                aria-label="清空搜索"
              >
                <X size={17} />
              </button>
            ) : (
              <kbd className="search-kbd" aria-hidden="true">
                /
              </kbd>
            )}
            <button type="submit" className="hero-search-button">
              <span>开始找番</span>
              <ArrowUpRight size={18} strokeWidth={2.5} />
            </button>
          </form>

          <div className="quick-picks" aria-label="快速筛选">
            <span className="quick-picks-label">不知道看什么？</span>
            <div className="quick-picks-list">
              {quickPicks.map((pick) => (
                <button
                  type="button"
                  key={`${pick.kind}-${pick.value}`}
                  className="quick-pick"
                  onClick={() => onQuickPick(pick)}
                >
                  {pick.label}
                </button>
              ))}
            </div>
          </div>

          <div className="hero-footnote" aria-label="片库概览">
            <span>
              <strong>{stats.total}</strong> 部作品
            </span>
            <i />
            <span>
              <strong>{stats.pv}</strong> 支预告
            </span>
            <i />
            <span>
              <strong>{stats.platform}</strong> 部有正版入口
            </span>
          </div>
        </div>

        <div className="hero-stage" aria-roledescription="轮播" aria-label="本周焦点">
          <span className="stage-shape stage-shape--circle" aria-hidden="true" />
          <span className="stage-shape stage-shape--star" aria-hidden="true">
            ✦
          </span>
          <span className="stage-shape stage-shape--label" aria-hidden="true">
            PICK
            <br />
            OF THE
            <br />
            WEEK
          </span>

          <div className="stage-stamp">
            <Sparkles size={14} />
            本周焦点
          </div>

          <div className="stage-card">
            {current.cover ? (
              <img
                className="stage-cover"
                src={current.cover}
                alt={`${current.title} 封面`}
                fetchPriority="high"
                draggable={false}
              />
            ) : (
              <div className="cover-fallback cover-fallback--hero" aria-hidden="true">
                <span>番</span>
              </div>
            )}
            <div className="stage-shade" aria-hidden="true" />

            <div className="stage-top">
              <span className="stage-counter">
                {String(heroIndex + 1).padStart(2, '0')} <i>/</i> {String(featured.length).padStart(2, '0')}
              </span>
              <div className="stage-arrows">
                <button type="button" onClick={goPrevious} aria-label="上一部焦点作品">
                  <ChevronLeft size={19} />
                </button>
                <button type="button" onClick={goNext} aria-label="下一部焦点作品">
                  <ChevronRight size={19} />
                </button>
              </div>
            </div>

            <div className="stage-copy">
              <div className="stage-tags">
                {current.tags.slice(0, 3).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <h2 className="stage-title">{current.title}</h2>
              <p className="stage-blurb">{note?.blurb || '这一季值得留意的新作。'}</p>
              <div className="stage-meta">
                <span>{scheduleLong(current)}</span>
                <i />
                <span>{current.originLabel}</span>
              </div>
              <div className="stage-actions">
                <button type="button" className="stage-detail-button" onClick={() => onOpenDetail(current)}>
                  查看详情
                  <ArrowUpRight size={17} strokeWidth={2.4} />
                </button>
                {current.pv && (
                  <button type="button" className="stage-play-button" onClick={() => onPlay(current)}>
                    <Play size={15} fill="currentColor" />
                    看预告
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="stage-dots" aria-label="选择焦点作品">
            {featured.map((item, index) => (
              <button
                type="button"
                key={item.id}
                className={index === heroIndex ? 'is-active' : ''}
                onClick={() => onHeroChange(index)}
                aria-label={`查看第 ${index + 1} 部焦点作品：${item.title}`}
                aria-current={index === heroIndex ? 'true' : undefined}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

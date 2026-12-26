import { Bookmark, Play } from 'lucide-react';
import { getDayBadge, scheduleShort } from '../lib/anime';
import type { Anime, FollowEntry, FollowStatus } from '../types';
import { FollowControls } from './FollowControls';

interface AnimeCardProps {
  item: Anime;
  bookmarked: boolean;
  onOpen: (item: Anime) => void;
  onToggleBookmark: (item: Anime) => void;
  onPlay: (item: Anime) => void;
  follow?: FollowEntry | null;
  showFollowControls?: boolean;
  onSetFollowStatus?: (item: Anime, status: FollowStatus) => void;
  onSetFollowProgress?: (item: Anime, progress: number) => void;
}

export function AnimeCard({
  item,
  bookmarked,
  onOpen,
  onToggleBookmark,
  onPlay,
  follow,
  showFollowControls = false,
  onSetFollowStatus,
  onSetFollowProgress,
}: AnimeCardProps) {
  const dayLabel = getDayBadge(item);
  return (
    <article className="anime-card" data-anime-id={item.id}>
      <div className="card-cover-wrap">
        <button
          type="button"
          className="card-cover-button"
          onClick={() => onOpen(item)}
          aria-label={`查看《${item.title}》详情`}
        >
          {item.cover ? (
            <img className="card-cover" src={item.cover} alt="" loading="lazy" decoding="async" draggable={false} />
          ) : (
            <span className="cover-fallback" aria-hidden="true">
              <b>番</b>
              <small>{item.title}</small>
            </span>
          )}
          <span className="card-cover-shine" aria-hidden="true" />
        </button>

        <span className={`day-badge ${item.air.weekday ? '' : 'day-badge--other'}`}>{dayLabel}</span>

        <button
          type="button"
          className={`bookmark-button ${bookmarked ? 'is-active' : ''}`}
          onClick={() => onToggleBookmark(item)}
          aria-label={bookmarked ? `将《${item.title}》移出追番` : `将《${item.title}》加入追番`}
          aria-pressed={bookmarked}
          title={bookmarked ? '移出追番' : '加入追番'}
        >
          <Bookmark size={17} strokeWidth={2.1} fill={bookmarked ? 'currentColor' : 'none'} />
        </button>

        {item.pv && (
          <button
            type="button"
            className="card-play-button"
            onClick={() => onPlay(item)}
            aria-label={`播放《${item.title}》的官方预告`}
            title="播放预告"
          >
            <Play size={15} fill="currentColor" />
          </button>
        )}
      </div>

      <div className="card-body">
        <button type="button" className="card-title-button" onClick={() => onOpen(item)}>
          <h3 className="card-title">{item.title}</h3>
        </button>
        <div className="card-subline">
          <span>{item.originLabel}</span>
          <i />
          <span>{scheduleShort(item)}</span>
          {item.format !== 'tv' && (
            <>
              <i />
              <span>{item.formatLabel}</span>
            </>
          )}
        </div>
        <div className="card-tags" aria-label="题材">
          {item.tags.slice(0, 3).map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
          {!item.tags.length && <span>#未分类</span>}
        </div>
        {showFollowControls && follow && onSetFollowStatus && onSetFollowProgress && (
          <FollowControls
            item={item}
            entry={follow}
            onSetStatus={onSetFollowStatus}
            onSetProgress={onSetFollowProgress}
          />
        )}
      </div>
    </article>
  );
}

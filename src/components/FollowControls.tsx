import { ChevronDown } from 'lucide-react';
import { FOLLOW_STATUS_LABELS, FOLLOW_STATUS_ORDER, getEpisodeTotal } from '../lib/anime';
import type { Anime, FollowEntry, FollowStatus } from '../types';

interface FollowControlsProps {
  item: Anime;
  entry: FollowEntry;
  variant?: 'card' | 'detail';
  onSetStatus: (item: Anime, status: FollowStatus) => void;
  onSetProgress: (item: Anime, progress: number) => void;
}

const MANUAL_EPISODE_MAX = 9999;

export function FollowControls({
  item,
  entry,
  variant = 'card',
  onSetStatus,
  onSetProgress,
}: FollowControlsProps) {
  const total = getEpisodeTotal(item);
  const watching = entry.status === 'watching';
  const canWatch = total === null || total > 1;
  const progress =
    total === null
      ? Math.max(1, Math.floor(entry.progress) || 1)
      : Math.min(total, Math.max(1, Math.floor(entry.progress) || 1));

  return (
    <div className={`follow-controls follow-controls--${variant}`} data-follow-controls={item.id}>
      <div className="follow-status-options" role="group" aria-label={`《${item.title}》的观看状态`}>
        {FOLLOW_STATUS_ORDER.map((status) => {
          const disabled = status === 'watching' && !canWatch;
          return (
            <button
              key={status}
              type="button"
              className={`follow-status-option ${entry.status === status ? 'is-active' : ''}`}
              onClick={() => onSetStatus(item, status)}
              aria-pressed={entry.status === status}
              disabled={disabled}
              title={disabled ? '本条目只有 1 集，看完可直接标记为已看完' : undefined}
            >
              {FOLLOW_STATUS_LABELS[status]}
            </button>
          );
        })}
      </div>

      {watching && (
        <div className="follow-progress">
          <label className="follow-progress-label">
            <span>看到第</span>
            {total !== null ? (
              <span className="follow-progress-select-wrap">
                <select
                  className="follow-progress-control follow-progress-select"
                  value={progress}
                  aria-label={`《${item.title}》看到第几集`}
                  onChange={(event) => onSetProgress(item, Number(event.target.value))}
                >
                  {Array.from({ length: total }, (_, index) => index + 1).map((episode) => (
                    <option key={episode} value={episode}>
                      {episode}
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} aria-hidden="true" />
              </span>
            ) : (
              <input
                className="follow-progress-control follow-progress-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={MANUAL_EPISODE_MAX}
                step={1}
                value={progress}
                aria-label={`《${item.title}》看到第几集`}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next) && next >= 1) {
                    onSetProgress(item, Math.min(MANUAL_EPISODE_MAX, Math.floor(next)));
                  }
                }}
              />
            )}
            <span>集</span>
          </label>
          <span className="follow-progress-total">
            {total !== null ? `/ 共 ${total} 集` : '· 总集数未标注，可手动填写'}
          </span>
        </div>
      )}
    </div>
  );
}

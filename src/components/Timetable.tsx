import { compareByAirtime, scheduleLong, todayWeekday, WEEKDAYS } from '../lib/anime';
import type { Anime } from '../types';
import { AnimeCard } from './AnimeCard';

interface TimetableProps {
  items: Anime[];
  bookmarks: Set<string>;
  highlightToday: boolean;
  onOpen: (item: Anime) => void;
  onToggleBookmark: (item: Anime) => void;
  onPlay: (item: Anime) => void;
}

function slotLabel(item: Anime): string {
  if (item.air.time) return item.air.time;
  const raw = item.air.raw || '';
  const match = raw.match(/(早间|上午|午间|中午|下午|晚间|深夜|下午|傍晚)/);
  if (match) return match[1];
  if (item.air.web || raw.includes('网络')) return '网络';
  return '—';
}

export function Timetable({ items, bookmarks, highlightToday, onOpen, onToggleBookmark, onPlay }: TimetableProps) {
  const today = todayWeekday();
  const columns = WEEKDAYS.map((day) => ({
    ...day,
    items: items.filter((item) => item.air.weekday === day.value).sort(compareByAirtime),
  }));
  const other = items.filter((item) => item.air.weekday === null).sort(compareByAirtime);

  return (
    <div className="timetable-wrap">
      <div className="timetable-note">
        <span className="timetable-note-dot" />
        档期按来源标注的星期与 24 小时制时间展示；跨午夜场次保留来源的放送日归组。
        <span className="timetable-swipe-hint">左右滑动查看整周 →</span>
      </div>

      <div className="timetable-scroll">
        <div className="timetable" aria-label="每周放送时间表">
          {columns.map((column) => {
            const isToday = highlightToday && column.value === today;
            return (
              <section className={`day-column ${isToday ? 'is-today' : ''}`} key={column.value} data-day={column.label}>
                <div className="day-column-head">
                  <div className="day-name">
                    <strong>{column.label}</strong>
                    <span>{column.en}</span>
                    {isToday && <em>今天</em>}
                  </div>
                  <span className="day-count">{column.items.length}</span>
                </div>
                <div className="day-items">
                  {column.items.length === 0 && <div className="day-empty">今天没有放送</div>}
                  {column.items.map((item) => (
                    <button
                      type="button"
                      className="timeline-item"
                      key={item.id}
                      onClick={() => onOpen(item)}
                      title={`${item.title} · ${scheduleLong(item)}`}
                    >
                      <span className="timeline-cover">
                        {item.cover ? (
                          <img src={item.cover} alt="" loading="lazy" decoding="async" draggable={false} />
                        ) : (
                          <span aria-hidden="true">番</span>
                        )}
                      </span>
                      <span className="timeline-copy">
                        <span className="timeline-topline">
                          <span className="timeline-time">{slotLabel(item)}</span>
                          {bookmarks.has(item.id) && <span className="timeline-saved">已追</span>}
                        </span>
                        <strong className="timeline-title">{item.title}</strong>
                        <span className="timeline-tag">
                          {item.tags[0] || item.originLabel}
                          {item.pv && <i>预告</i>}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {other.length > 0 && (
        <div className="other-schedule">
          <div className="other-schedule-head">
            <div>
              <span className="eyebrow">ONLINE / TBA</span>
              <h3>网络放送 · 档期待定</h3>
            </div>
            <span>{other.length} 部作品</span>
          </div>
          <div className="card-grid card-grid--other">
            {other.map((item) => (
              <AnimeCard
                key={item.id}
                item={item}
                bookmarked={bookmarks.has(item.id)}
                onOpen={onOpen}
                onToggleBookmark={onToggleBookmark}
                onPlay={onPlay}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

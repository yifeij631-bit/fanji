import {
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Clock,
  ExternalLink,
  MonitorPlay,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useDialog } from '../hooks/useDialog';
import {
  girigiriSearchUrl,
  getPlatformInfo,
  getSeasonLabel,
  moegirlSearchUrl,
  scheduleLong,
  statusLabel,
} from '../lib/anime';
import { loadWikiSummary } from '../lib/wiki';
import type { Anime, FollowEntry, FollowStatus, SeasonMeta, WikiSummary } from '../types';
import { FollowControls } from './FollowControls';

interface DetailDrawerProps {
  item: Anime;
  seasons: SeasonMeta[];
  bookmarked: boolean;
  follow: FollowEntry | null;
  onClose: () => void;
  onToggleBookmark: (item: Anime) => void;
  onSetFollowStatus: (item: Anime, status: FollowStatus) => void;
  onSetFollowProgress: (item: Anime, progress: number) => void;
  onPlay: (item: Anime) => void;
}

type WikiState =
  | { status: 'loading' }
  | { status: 'ready'; data: WikiSummary }
  | { status: 'error' };

export function DetailDrawer({
  item,
  seasons,
  bookmarked,
  follow,
  onClose,
  onToggleBookmark,
  onSetFollowStatus,
  onSetFollowProgress,
  onPlay,
}: DetailDrawerProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const watchRef = useRef<HTMLElement>(null);
  const [wiki, setWiki] = useState<WikiState>({ status: 'loading' });
  const [wikiAttempt, setWikiAttempt] = useState(0);
  useDialog(dialogRef, onClose);

  useEffect(() => {
    let active = true;
    setWiki({ status: 'loading' });
    loadWikiSummary(item)
      .then((data) => {
        if (active) setWiki({ status: 'ready', data });
      })
      .catch(() => {
        if (active) setWiki({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [item, wikiAttempt]);

  const seasonLabel = getSeasonLabel(seasons, item.season);
  const seasonState = seasons.find((season) => season.key === item.season)?.state || statusLabel(item.status);
  const staffEntries = Object.entries(item.staff);
  const giri = item.girigiri;

  return (
    <div
      className="overlay drawer-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="detail-drawer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <div className="detail-hero">
          {item.cover ? (
            <img className="detail-hero-bg" src={item.cover} alt="" aria-hidden="true" draggable={false} />
          ) : (
            <div className="detail-hero-bg detail-hero-bg--fallback" aria-hidden="true" />
          )}
          <div className="detail-hero-shade" aria-hidden="true" />
          <button
            type="button"
            className="detail-close"
            onClick={onClose}
            aria-label="关闭详情"
            data-autofocus
          >
            <X size={20} />
          </button>

          <div className="detail-hero-content">
            <div className="detail-cover">
              {item.cover ? (
                <img src={item.cover} alt={`${item.title} 封面`} draggable={false} />
              ) : (
                <span className="cover-fallback" aria-hidden="true">
                  <b>番</b>
                </span>
              )}
            </div>
            <div className="detail-heading">
              <div className="detail-kicker">
                <span>{seasonLabel}</span>
                <i />
                <span>{seasonState}</span>
                {item.format !== 'tv' && (
                  <>
                    <i />
                    <span>{item.formatLabel}</span>
                  </>
                )}
                {item.episodes && (
                  <>
                    <i />
                    <span>{item.episodes}</span>
                  </>
                )}
              </div>
              <h2 id="detail-title" className="detail-title">
                {item.title}
              </h2>
              {item.titleJp && (
                <p className="detail-title-jp" lang="ja">
                  {item.titleJp}
                </p>
              )}
              <div className="detail-tags">
                {item.tags.map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
                <span className="detail-origin">{item.originNote || item.originLabel}</span>
              </div>
              <div className="detail-schedule">
                <Clock size={15} />
                <span>{scheduleLong(item)}</span>
                {item.air.note && <em>{item.air.note}</em>}
              </div>
            </div>
          </div>
        </div>

        <div className="detail-body">
          <div className="detail-action-row">
            {item.pv ? (
              <button type="button" className="primary-button detail-play" onClick={() => onPlay(item)}>
                <Play size={16} fill="currentColor" />
                播放预告
                <span>PV</span>
              </button>
            ) : (
              <span className="detail-no-pv-pill">暂未收录预告片</span>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() => watchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <MonitorPlay size={17} />
              正版观看
            </button>
            <button
              type="button"
              className={`bookmark-detail-button ${bookmarked ? 'is-active' : ''}`}
              onClick={() => onToggleBookmark(item)}
              aria-pressed={bookmarked}
            >
              <Bookmark size={17} fill={bookmarked ? 'currentColor' : 'none'} />
              {bookmarked ? '已追番' : '加入追番'}
            </button>
          </div>

          {follow && (
            <FollowControls
              item={item}
              entry={follow}
              variant="detail"
              onSetStatus={onSetFollowStatus}
              onSetProgress={onSetFollowProgress}
            />
          )}

          <section className="detail-section wiki-section" aria-labelledby="wiki-heading">
            <div className="detail-section-head">
              <h3 id="wiki-heading">
                <BookOpen size={17} />
                百科速览
              </h3>
              <span className="source-badge">萌娘百科 · 按需加载</span>
            </div>

            {wiki.status === 'loading' && (
              <div className="wiki-skeleton" role="status" aria-label="正在从萌娘百科加载摘要">
                <i />
                <i />
                <i />
              </div>
            )}

            {wiki.status === 'ready' && wiki.data.status === 'found' && (
              <div className="wiki-found">
                <p className="wiki-extract">{wiki.data.extract}</p>
                <div className="wiki-meta">
                  <a href={wiki.data.url} target="_blank" rel="noopener noreferrer">
                    查看「{wiki.data.title}」条目
                    <ExternalLink size={13} />
                  </a>
                  <span>摘要来自萌娘百科，版权归原作者及贡献者所有</span>
                </div>
              </div>
            )}

            {wiki.status === 'ready' && wiki.data.status === 'missing' && (
              <div className="wiki-missing">
                <p>暂未在萌娘百科匹配到对应条目。可以直接站内搜索这个番名。</p>
                <a href={wiki.data.searchUrl} target="_blank" rel="noopener noreferrer">
                  去萌娘百科搜「{item.title}」
                  <ArrowUpRight size={15} />
                </a>
              </div>
            )}

            {wiki.status === 'error' && (
              <div className="wiki-missing">
                <p>百科摘要暂时没连上。预告和正版入口不受影响。</p>
                <div className="wiki-error-actions">
                  <button type="button" onClick={() => setWikiAttempt((value) => value + 1)}>
                    <RefreshCw size={14} />
                    重试
                  </button>
                  <a href={moegirlSearchUrl(item.title)} target="_blank" rel="noopener noreferrer">
                    直接去萌娘百科
                    <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
            )}
          </section>

          <section className="detail-section watch-section" ref={watchRef} aria-labelledby="watch-heading">
            <div className="detail-section-head">
              <h3 id="watch-heading">
                <MonitorPlay size={17} />
                正版观看
              </h3>
              <span className="section-hint">地区版权不同，以平台实际片库为准</span>
            </div>

            {item.streams.length > 0 ? (
              <div className="platform-list">
                {item.streams.map((stream) => {
                  const platform = getPlatformInfo(stream.platform);
                  return (
                    <a
                      className="platform-link"
                      key={`${stream.platform}-${stream.url}`}
                      href={stream.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="platform-mark" style={{ background: platform.color }}>
                        {platform.mark}
                      </span>
                      <span className="platform-name">
                        <strong>{platform.name}</strong>
                        {stream.area && <small>{stream.area}</small>}
                      </span>
                      <ExternalLink size={15} />
                    </a>
                  );
                })}
              </div>
            ) : (
              <div className="no-platform">
                <p>来源暂未标注这部作品的正版流媒体入口。</p>
                {item.officialUrl && (
                  <a href={item.officialUrl} target="_blank" rel="noopener noreferrer">
                    查看动画官网
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
            )}

            {item.pv && (
              <button type="button" className="preview-row" onClick={() => onPlay(item)}>
                <span className="preview-row-icon">
                  <Play size={17} fill="currentColor" />
                </span>
                <span className="preview-row-copy">
                  <strong>官方预告片</strong>
                  <small>官方 PV · 点击播放</small>
                </span>
                <span className="preview-row-cta">
                  播放
                  <ArrowUpRight size={15} />
                </span>
              </button>
            )}

            {giri ? (
              <div className="external-search-card">
                <div className="external-search-copy">
                  <span className="external-search-label">第三方外链 · 新窗口</span>
                  <strong>
                    {giri.kind === 'exact' ? '去 GiriGiri 找这部作品' : '去 GiriGiri 搜相关作品'}
                  </strong>
                  <small>
                    {giri.kind === 'exact'
                      ? `已匹配到 GiriGiri 的标题「${giri.matchedTitle ?? giri.query}」。点击会在新窗口搜索该标题；该站并非版权方平台，番迹不内嵌、不解析其片源。`
                      : `GiriGiri 暂无完全对应的条目，将用「${giri.query}」搜索相关结果；该站并非版权方平台，番迹不内嵌、不解析其片源。`}
                  </small>
                </div>
                <a
                  className="external-search-link"
                  href={girigiriSearchUrl(giri.query)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  aria-label={
                    giri.kind === 'exact'
                      ? `在新窗口打开 GiriGiri，搜索《${giri.matchedTitle ?? giri.query}》`
                      : `在新窗口打开 GiriGiri，搜索「${giri.query}」`
                  }
                >
                  前往 GiriGiri
                  <ArrowUpRight size={15} />
                </a>
              </div>
            ) : (
              <div className="external-search-card external-search-card--unavailable">
                <div className="external-search-copy">
                  <span className="external-search-label">第三方外链 · 暂不可用</span>
                  <strong>GiriGiri 暂未搜到对应条目</strong>
                  <small>这部作品暂时没有可用的 GiriGiri 搜索词，所以不放一个会跳到空结果的按钮。</small>
                </div>
              </div>
            )}

            <p className="watch-scope-note">
              试用品仅内嵌预告片，正片请前往上方正版平台。未接入未授权聚合站的视频解析与片源。
            </p>
          </section>

          {(staffEntries.length > 0 || item.cast.length > 0) && (
            <section className="detail-section credits-section" aria-labelledby="credits-heading">
              <div className="detail-section-head">
                <h3 id="credits-heading">制作 &amp; 声优</h3>
              </div>
              {staffEntries.length > 0 && (
                <dl className="staff-list">
                  {staffEntries.map(([role, names]) => (
                    <div key={role}>
                      <dt>{role}</dt>
                      <dd>{names}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {item.cast.length > 0 && (
                <div className="cast-block">
                  <span className="meta-label">声优</span>
                  <p>{item.cast.join(' / ')}</p>
                </div>
              )}
            </section>
          )}

          <div className="detail-external-links">
            {item.officialUrl && (
              <a href={item.officialUrl} target="_blank" rel="noopener noreferrer">
                动画官网
                <ExternalLink size={14} />
              </a>
            )}
            <a href={moegirlSearchUrl(item.title)} target="_blank" rel="noopener noreferrer">
              在萌娘百科搜索
              <ExternalLink size={14} />
            </a>
          </div>
          <p className="detail-data-note">档期与官方链接整理自 yuc.wiki · 長門番堂，已做字段清洗与标签整理。</p>
        </div>
      </aside>
    </div>
  );
}

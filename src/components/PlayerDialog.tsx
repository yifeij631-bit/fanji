import { ExternalLink, Info, MonitorPlay, Play, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useDialog } from '../hooks/useDialog';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { getPlatformInfo, previewEmbedUrl } from '../lib/anime';
import type { Anime } from '../types';

interface PlayerDialogProps {
  item: Anime;
  onClose: () => void;
}

export function PlayerDialog({ item, onClose }: PlayerDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const compact = useMediaQuery('(max-width: 500px)');
  useDialog(dialogRef, onClose);

  if (!item.pv) return null;

  return (
    <div
      className="overlay player-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="player-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="player-title">
        <div className="player-head">
          <div className="player-heading">
            <span className="player-eyebrow">OFFICIAL PREVIEW · 官方预告片</span>
            <h2 id="player-title">{item.title}</h2>
          </div>
          <button type="button" className="player-close" onClick={onClose} aria-label="关闭播放器" data-autofocus>
            <X size={21} />
          </button>
        </div>

        {compact ? (
          <>
            <div className="player-mobile-stage">
              {item.cover && <img className="player-mobile-bg" src={item.cover} alt="" aria-hidden="true" />}
              <div className="player-mobile-shade" aria-hidden="true" />
              <div className="player-mobile-content">
                <span>OFFICIAL PREVIEW</span>
                <strong>官方预告片</strong>
                <a href={item.pv.url} target="_blank" rel="noopener noreferrer">
                  <Play size={15} fill="currentColor" />
                  在哔哩哔哩播放
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
            <p className="player-mobile-hint">
              窄屏下由哔哩哔哩客户端或网页播放官方预告；桌面端会在本页内嵌播放。
            </p>
          </>
        ) : (
          <div className="player-frame">
            {!frameLoaded && (
              <div className="iframe-loader" role="status">
                <span />
                正在准备预告片…
              </div>
            )}
            <iframe
              src={previewEmbedUrl(item.pv)}
              title={`${item.title} 官方预告片`}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setFrameLoaded(true)}
            />
          </div>
        )}

        <div className="player-foot">
          <div className="player-note">
            <Info size={15} />
            <span>
              {compact
                ? '手机端由哔哩哔哩播放预告片，正片请前往正版平台观看。'
                : '这里播放的是来源收录的官方预告片，正片请前往正版平台观看。'}
            </span>
          </div>
          <a
            className="player-external"
            href={item.pv.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.pv.provider === 'youtube' ? '在 YouTube 打开' : '在哔哩哔哩打开'}
            <ExternalLink size={14} />
          </a>
        </div>

        <div className="player-platforms">
          <span className="player-platforms-title">
            <MonitorPlay size={15} />
            {item.streams.length > 0 ? '正片入口' : '正片平台暂未收录'}
          </span>
          {item.streams.length > 0 ? (
            <div className="player-platform-links">
              {item.streams.map((stream) => {
                const platform = getPlatformInfo(stream.platform);
                return (
                  <a
                    key={`${stream.platform}-${stream.url}`}
                    href={stream.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <i style={{ background: platform.color }}>{platform.mark}</i>
                    {platform.name}
                    {stream.area && <small>{stream.area}</small>}
                    <ExternalLink size={12} />
                  </a>
                );
              })}
            </div>
          ) : (
            <span className="player-platform-empty">可以先收藏，等有正版入口时再回来看看。</span>
          )}
        </div>
      </div>
    </div>
  );
}

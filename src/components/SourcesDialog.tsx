import { BookOpen, Database, ExternalLink, Info, ShieldAlert, X } from 'lucide-react';
import { useRef } from 'react';
import { useDialog } from '../hooks/useDialog';
import type { DataAttribution } from '../types';

interface SourcesDialogProps {
  source: DataAttribution;
  sourceBuiltAt: string | null;
  archiveStats: { yearRange: string; seasons: number; total: number };
  onClose: () => void;
}

export function SourcesDialog({ source, sourceBuiltAt, archiveStats, onClose }: SourcesDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(dialogRef, onClose);
  const snapshotDate = sourceBuiltAt ? sourceBuiltAt.slice(0, 10) : '2026-12-21';

  return (
    <div
      className="overlay sources-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sources-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="sources-title">
        <div className="sources-head">
          <div>
            <span className="eyebrow">DATA &amp; BOUNDARIES</span>
            <h2 id="sources-title">内容从哪来，边界在哪</h2>
          </div>
          <button type="button" className="sources-close" onClick={onClose} aria-label="关闭数据说明" data-autofocus>
            <X size={20} />
          </button>
        </div>

        <p className="sources-intro">
          围绕你给的三个网址：两处接入；一处参考公开筛选分类并提供普通外链，不接片源。原因写在下面。
        </p>

        <div className="sources-grid">
          <article className="source-card source-card--yuc">
            <div className="source-card-top">
              <span className="source-index">01</span>
              <span className="source-status source-status--on">
                <i />
                已接入
              </span>
            </div>
            <div className="source-icon">
              <Database size={20} />
            </div>
            <h3>
              yuc.wiki <small>長門番堂</small>
            </h3>
            <p>
              {archiveStats.yearRange} 共 {archiveStats.seasons} 个季度、{archiveStats.total} 部去重番剧的档期、制作与声优、官方预告链接、正版平台入口。试用品对这些字段做清洗、去重，并归一出年份、版本与类型。
            </p>
            <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">
              {source.sourceUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
              <ExternalLink size={13} />
            </a>
            <footer>
              作者 {source.author} · {source.license} · 数据快照 {snapshotDate}
            </footer>
          </article>

          <article className="source-card source-card--wiki">
            <div className="source-card-top">
              <span className="source-index">02</span>
              <span className="source-status source-status--on">
                <i />
                已接入 · 实时
              </span>
            </div>
            <div className="source-icon">
              <BookOpen size={20} />
            </div>
            <h3>
              萌娘百科 <small>中文 ACG 百科</small>
            </h3>
            <p>打开作品详情时，按需调用公开 API 获取条目摘要与直达链接。匿名接口只开放标题检索，所以试用品不提供站内全文搜索。</p>
            <a href="https://zh.moegirl.org.cn/" target="_blank" rel="noopener noreferrer">
              zh.moegirl.org.cn
              <ExternalLink size={13} />
            </a>
            <footer>摘要版权归原作者及贡献者所有 · 仅展示引言摘录并回链原条目</footer>
          </article>

          <article className="source-card source-card--giri">
            <div className="source-card-top">
              <span className="source-index">03</span>
              <span className="source-status source-status--off">
                <i />
                分类参考 + 外链
              </span>
            </div>
            <div className="source-icon">
              <ShieldAlert size={20} />
            </div>
            <h3>
              ani.girigirilove.com <small>GiriGiri</small>
            </h3>
            <p>参考其公开分类页的筛选字段：年份、季度、类型、版本、原作。详情页提供带标注的普通外链，已按 GiriGiri 站内标题匹配；找不到时不给空跳按钮。该站并非版权方运营的平台，因此不嵌入、不解析、不导入其视频目录或播放。</p>
            <span className="source-domain">ani.girigirilove.com</span>
            <footer>播放仍只走官方预告与正版平台；GiriGiri 按钮只是普通外链，不内嵌或解析片源。拿到可核验授权或官方接口后再评估播放接入。</footer>
          </article>
        </div>

        <div className="scope-callout">
          <span className="scope-icon">
            <Info size={18} />
          </span>
          <div>
            <strong>「播放」在这个试用品里做了什么</strong>
            <p>
              内嵌来源收录的官方预告片；正片通过 yuc.wiki 标注的正版平台外链前往。不提供未授权视频解析、下载或防盗链绕过，地区版权与实际可看性以平台为准。
            </p>
          </div>
        </div>

        <div className="sources-foot">
          <span>档期与平台信息可能随官方调整而变化。本页为产品试用品，不构成观看授权或实时片库承诺。</span>
          <button type="button" onClick={onClose}>
            知道了
          </button>
        </div>
      </div>
    </div>
  );
}

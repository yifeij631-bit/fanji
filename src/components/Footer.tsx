import { ArrowUpRight } from 'lucide-react';
import { Brand } from './Brand';

interface FooterProps {
  onOpenSources: () => void;
  archiveStats: { yearRange: string; seasons: number; total: number };
}

export function Footer({ onOpenSources, archiveStats }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div className="footer-brand-block">
            <Brand light />
            <p>把想看的故事，排进自己的时间表。</p>
            <span className="footer-edition">试用品 v0.4.0 · EDITION 04 · 2026.12</span>
          </div>

          <div className="footer-columns">
            <div className="footer-column">
              <span className="footer-kicker">这个试用品能做什么</span>
              <p>
                {archiveStats.yearRange} 共 {archiveStats.seasons} 个季度、{archiveStats.total} 部去重番剧的搜索与筛选、放送表、本机追番、百科速览、预告与正版入口。
              </p>
            </div>
            <div className="footer-column">
              <span className="footer-kicker">数据与版权</span>
              <p>
                档期与平台信息整理自{' '}
                <a href="https://yuc.wiki/" target="_blank" rel="noopener noreferrer">
                  yuc.wiki
                </a>
                （長門有C，CC BY-NC-SA 4.0），并做字段清洗。封面、预告与百科摘要版权归各原权利方所有。
              </p>
              <button type="button" className="footer-source-button" onClick={onOpenSources}>
                查看内容来源与边界
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 番迹 FANJI · 产品试用品</span>
          <div>
            <a href="https://yuc.wiki/" target="_blank" rel="noopener noreferrer">
              yuc.wiki
            </a>
            <a href="https://zh.moegirl.org.cn/" target="_blank" rel="noopener noreferrer">
              萌娘百科
            </a>
            <a
              href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY-NC-SA 4.0
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

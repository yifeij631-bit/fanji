import { Bookmark, CalendarDays, Compass, Database, Search } from 'lucide-react';
import type { ViewMode } from '../types';
import { Brand } from './Brand';

interface HeaderProps {
  bookmarkCount: number;
  view: ViewMode;
  libraryActive: boolean;
  onHome: () => void;
  onSchedule: () => void;
  onLibrary: () => void;
  onSearchFocus: () => void;
  onOpenSources: () => void;
}

export function Header({
  bookmarkCount,
  view,
  libraryActive,
  onHome,
  onSchedule,
  onLibrary,
  onSearchFocus,
  onOpenSources,
}: HeaderProps) {
  const discoverActive = !libraryActive && view === 'grid';
  const scheduleActive = !libraryActive && view === 'schedule';

  return (
    <header className="site-header">
      <div className="container header-inner">
        <button type="button" className="brand-button" onClick={onHome} aria-label="番迹 · 回到发现页">
          <Brand />
        </button>

        <nav className="desktop-nav" aria-label="主导航">
          <button
            type="button"
            className={`nav-link ${discoverActive ? 'is-active' : ''}`}
            onClick={onHome}
            aria-current={discoverActive ? 'page' : undefined}
          >
            <Compass size={16} strokeWidth={2.2} />
            发现
          </button>
          <button
            type="button"
            className={`nav-link ${scheduleActive ? 'is-active' : ''}`}
            onClick={onSchedule}
            aria-current={scheduleActive ? 'page' : undefined}
          >
            <CalendarDays size={16} strokeWidth={2.2} />
            放送表
          </button>
          <button
            type="button"
            className={`nav-link ${libraryActive ? 'is-active' : ''}`}
            onClick={onLibrary}
            aria-current={libraryActive ? 'page' : undefined}
          >
            <Bookmark size={16} strokeWidth={2.2} />
            我的追番
            {bookmarkCount > 0 && <span className="nav-count">{bookmarkCount}</span>}
          </button>
        </nav>

        <div className="header-tools">
          <button type="button" className="icon-button header-search" onClick={onSearchFocus} aria-label="搜索番剧">
            <Search size={19} strokeWidth={2.1} />
          </button>
          <button type="button" className="source-button" onClick={onOpenSources} aria-label="数据说明">
            <Database size={15} strokeWidth={2.1} />
            <span>数据说明</span>
          </button>
        </div>
      </div>
    </header>
  );
}

interface MobileNavProps {
  view: ViewMode;
  libraryActive: boolean;
  bookmarkCount: number;
  onHome: () => void;
  onSchedule: () => void;
  onLibrary: () => void;
}

export function MobileNav({ view, libraryActive, bookmarkCount, onHome, onSchedule, onLibrary }: MobileNavProps) {
  const discoverActive = !libraryActive && view === 'grid';
  const scheduleActive = !libraryActive && view === 'schedule';
  return (
    <nav className="mobile-nav" aria-label="移动端主导航">
      <button type="button" className={discoverActive ? 'is-active' : ''} onClick={onHome}>
        <Compass size={21} />
        <span>发现</span>
      </button>
      <button type="button" className={scheduleActive ? 'is-active' : ''} onClick={onSchedule}>
        <CalendarDays size={21} />
        <span>放送表</span>
      </button>
      <button type="button" className={libraryActive ? 'is-active' : ''} onClick={onLibrary}>
        <span className="mobile-icon-wrap">
          <Bookmark size={21} />
          {bookmarkCount > 0 && <i>{bookmarkCount > 99 ? '99+' : bookmarkCount}</i>}
        </span>
        <span>我的追番</span>
      </button>
    </nav>
  );
}

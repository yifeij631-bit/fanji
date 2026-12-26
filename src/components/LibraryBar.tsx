import { FOLLOW_STATUS_LABELS } from '../lib/anime';
import type { LibraryStatusFilter } from '../types';

export interface LibraryStatusCounts {
  all: number;
  plan: number;
  watching: number;
  completed: number;
}

interface LibraryBarProps {
  counts: LibraryStatusCounts;
  selected: LibraryStatusFilter;
  onSelect: (status: LibraryStatusFilter) => void;
}

const TABS: { value: LibraryStatusFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'watching', label: FOLLOW_STATUS_LABELS.watching },
  { value: 'plan', label: FOLLOW_STATUS_LABELS.plan },
  { value: 'completed', label: FOLLOW_STATUS_LABELS.completed },
];

export function LibraryBar({ counts, selected, onSelect }: LibraryBarProps) {
  return (
    <section className="library-bar" aria-label="我的追番状态">
      <div className="library-bar-title">
        <span className="library-bar-kicker">MY LIBRARY</span>
        <strong>观看状态</strong>
      </div>
      <div className="library-tabs" role="tablist" aria-label="按观看状态筛选我的追番">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected === tab.value}
            className={`library-tab ${selected === tab.value ? 'is-active' : ''}`}
            onClick={() => onSelect(tab.value)}
          >
            <span>{tab.label}</span>
            <b>{counts[tab.value]}</b>
          </button>
        ))}
      </div>
      <p className="library-bar-tip">
        <span aria-hidden="true">↳</span>
        在卡片下方更新状态；标为「未看完」可选看到第几集
      </p>
    </section>
  );
}

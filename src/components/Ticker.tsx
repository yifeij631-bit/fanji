interface TickerProps {
  seasonLabel: string;
  seasonState: string;
  seasonTotal: number;
  seasonPv: number;
  platformTotal: number;
}

export function Ticker({ seasonLabel, seasonState, seasonTotal, seasonPv, platformTotal }: TickerProps) {
  const phrases = [
    `${seasonLabel} · ${seasonState}`,
    `${seasonTotal} 部作品`,
    `${seasonPv} 支官方预告`,
    `${platformTotal} 部有正版入口`,
    '搜索 · 筛选 · 追番',
    '把想看的故事，排进自己的时间表',
  ];

  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {[0, 1].map((group) => (
          <div className="ticker-group" key={group}>
            {phrases.map((phrase) => (
              <span className="ticker-item" key={`${group}-${phrase}`}>
                {phrase}
                <i>✦</i>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

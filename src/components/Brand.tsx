interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 38 }: BrandMarkProps) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="番迹标志"
    >
      <rect width="48" height="48" rx="14" fill="#ef5b3f" />
      <path d="M19 13.6 35.5 24 19 34.4Z" fill="#fff9ec" />
      <circle cx="36.5" cy="11.5" r="4.6" fill="#d9f36a" stroke="#171a1d" strokeWidth="2.2" />
    </svg>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`brand ${light ? 'brand--light' : ''}`}>
      <BrandMark />
      <span className="brand-type">
        <span className="brand-cn">番迹</span>
        <span className="brand-en">FANJI</span>
      </span>
    </span>
  );
}

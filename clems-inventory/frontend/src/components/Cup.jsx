import { useId } from 'react';

export default function Cup({ pct = 0, low = false, size = 64 }) {
  const clipId = useId().replace(/:/g, '');
  const p = Math.max(0, Math.min(1, pct));
  const body = 'M10 12H46V36a16 16 0 0 1-16 16H26a16 16 0 0 1-16-16Z';
  return (
    <svg className={`cup ${low ? 'low' : ''}`} width={size} height={size} viewBox="0 0 64 64" role="img"
         aria-label={`${Math.round(p * 100)}% of full stock`}>
      <defs><clipPath id={clipId}><path d={body} /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        <rect className="cup-bg" x="8" y="10" width="40" height="44" />
        <g className="cup-fill" style={{ transform: `translateY(${(1 - p) * 40}px)` }}>
          <rect className="cup-coffee" x="8" y="14" width="40" height="44" />
          <rect className="cup-crema" x="8" y="12" width="40" height="3.5" />
        </g>
      </g>
      <path className="cup-line" d={body} />
      <path className="cup-line" d="M46 20h3a6.5 6.5 0 0 1 0 13h-3" fill="none" />
      <path className="cup-line" d="M13 58h34" />
    </svg>
  );
}

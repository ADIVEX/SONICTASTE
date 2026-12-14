import React from 'react';

interface ArtworkProps {
  id: string;
  title: string;
  palette?: string[];
  artworkUrl?: string | null;
  className?: string;
  rounded?: 'md' | 'lg' | 'xl' | '2xl' | 'full';
  variant?: 'album' | 'artist' | 'playlist' | 'liked';
}

function hashId(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function Artwork({
  id,
  title,
  palette = ['#8b5cf6', '#3b82f6', '#0f172a'],
  artworkUrl,
  className = 'w-full h-full',
  rounded = 'xl',
  variant = 'album',
}: ArtworkProps) {
  const [imgError, setImgError] = React.useState(false);
  const [c1, c2, c3] = palette;
  const h = hashId(id);
  const angle = (h % 360);
  const cx1 = 20 + (h % 60);
  const cy1 = 20 + ((h >> 4) % 60);
  const cx2 = 30 + ((h >> 8) % 50);
  const cy2 = 30 + ((h >> 12) % 50);
  const gradId = `grad-${id.replace(/[^a-zA-Z0-9]/g, '')}-${variant}`;

  const roundedClass = {
    md: 'rounded-md',
    lg: 'rounded-lg',
    xl: 'rounded-xl',
    '2xl': 'rounded-2xl',
    full: 'rounded-full',
  }[rounded];

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 bg-[#12121f] ${roundedClass} ${className}`}
    >
      {artworkUrl && !imgError ? (
        <img
          src={artworkUrl}
          alt={title}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <svg viewBox="0 0 200 200" className="w-full h-full object-cover block" aria-label={title}>
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform={`rotate(${angle}, 0.5, 0.5)`}>
            <stop offset="0%" stopColor={c1} />
            <stop offset="55%" stopColor={c2} />
            <stop offset="100%" stopColor={c3 || '#090912'} />
          </linearGradient>
        </defs>
        <rect width="200" height="200" fill={`url(#${gradId})`} />

        {/* Atmospheric glow orbs */}
        <circle cx={cx1 * 1.8} cy={cy1 * 1.8} r="75" fill={c1} opacity="0.35" />
        <circle cx={cx2 * 1.9} cy={cy2 * 1.9} r="60" fill={c2} opacity="0.3" />

        {/* Variant-specific sonic geometry */}
        {variant === 'liked' ? (
          <path
            d="M100 148 C100 148 48 114 48 76 C48 56 64 44 80 44 C91 44 97 50 100 56 C103 50 109 44 120 44 C136 44 152 56 152 76 C152 114 100 148 100 148 Z"
            fill="white"
            opacity="0.92"
          />
        ) : variant === 'artist' ? (
          <g opacity="0.24" stroke="white" strokeWidth="2.5" fill="none">
            <circle cx="100" cy="100" r="34" />
            <circle cx="100" cy="100" r="56" />
            <circle cx="100" cy="100" r="78" />
          </g>
        ) : variant === 'playlist' ? (
          <g opacity="0.28" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round">
            <path d="M35 125 Q70 70 100 105 T165 80" />
            <path d="M35 145 Q70 90 100 125 T165 100" opacity="0.6" />
          </g>
        ) : (
          <g opacity="0.22" fill="none" stroke="white" strokeWidth="2">
            <circle cx="100" cy="100" r="64" />
            <circle cx="100" cy="100" r="42" />
            <circle cx="100" cy="100" r="14" fill="white" opacity="0.35" />
          </g>
        )}
      </svg>
      )}
    </div>
  );
}

import React from 'react';
import { Play } from 'lucide-react';
import { Artwork } from './Artwork';

interface MediaCardProps {
  id: string;
  title: string;
  subtitle: string;
  palette: string[];
  artworkUrl?: string | null;
  variant?: 'album' | 'artist' | 'playlist';
  badge?: string;
  onClick: () => void;
  onPlay?: (e: React.MouseEvent) => void;
}

export function MediaCard({
  id,
  title,
  subtitle,
  palette,
  artworkUrl,
  variant = 'album',
  badge,
  onClick,
  onPlay,
}: MediaCardProps) {
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      className="group relative flex flex-col p-3.5 rounded-2xl bg-[#12121d]/80 hover:bg-[#1a1a2b] border border-white/[0.04] hover:border-purple-500/30 transition-all duration-300 cursor-pointer shadow-lg shadow-black/30 hover:shadow-purple-950/30"
    >
      <div className="relative aspect-square w-full mb-3.5">
        <Artwork
          id={id}
          title={title}
          palette={palette}
          artworkUrl={artworkUrl}
          variant={variant}
          rounded={variant === 'artist' ? 'full' : 'xl'}
          className="w-full h-full shadow-xl shadow-black/50 transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {badge && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-black/70 backdrop-blur-md text-purple-200 border border-purple-400/30">
            {badge}
          </span>
        )}
        {onPlay && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlay(e);
            }}
            aria-label={`Play ${title}`}
            className="absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 text-white flex items-center justify-center shadow-lg shadow-purple-600/40 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:scale-105 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-white ml-0.5" />
          </button>
        )}
      </div>

      <h3
        className={`font-semibold text-[15px] text-white truncate group-hover:text-purple-200 transition-colors ${
          variant === 'artist' ? 'text-center' : ''
        }`}
      >
        {title}
      </h3>
      <p
        className={`text-xs text-slate-400 truncate mt-1 ${
          variant === 'artist' ? 'text-center' : ''
        }`}
      >
        {subtitle}
      </p>
    </div>
  );
}

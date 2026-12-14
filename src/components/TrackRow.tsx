import React, { useState } from 'react';
import { Heart, ListPlus, MoreHorizontal, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { formatDuration } from '../api/client';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { Track } from '../types';
import { Artwork } from './Artwork';

interface TrackRowProps {
  track: Track;
  index: number;
  queueList: Track[];
  onNavigateArtist?: (artistId: string) => void;
  onNavigateAlbum?: (albumId: string) => void;
  onRemoveFromPlaylist?: (trackId: string) => void;
  showAlbum?: boolean;
}

export function TrackRow({
  track,
  index,
  queueList,
  onNavigateArtist,
  onNavigateAlbum,
  onRemoveFromPlaylist,
  showAlbum = true,
}: TrackRowProps) {
  const { currentTrack, isPlaying, playTrack, addToQueue } = usePlayer();
  const { isLiked, toggleLike, playlists, addTrackToPlaylist } = useLibrary();
  const [menuOpen, setMenuOpen] = useState(false);

  const isActive = currentTrack?.id === track.id;
  const liked = isLiked(track.id);

  return (
    <div
      className={`group relative grid items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
        showAlbum
          ? 'grid-cols-[28px_1fr_auto] md:grid-cols-[32px_minmax(0,2fr)_minmax(0,1.2fr)_auto]'
          : 'grid-cols-[28px_1fr_auto] md:grid-cols-[32px_1fr_auto]'
      } ${
        isActive
          ? 'bg-purple-500/15 border border-purple-500/25'
          : 'hover:bg-white/[0.05] border border-transparent'
      }`}
    >
      {/* Index / Play toggle */}
      <div className="flex items-center justify-center w-7">
        {isActive && isPlaying ? (
          <>
            <div className="flex items-end gap-0.5 h-3.5 group-hover:hidden">
              <span className="w-0.5 h-full bg-purple-400 rounded-full animate-eq-1 origin-bottom" />
              <span className="w-0.5 h-full bg-blue-400 rounded-full animate-eq-2 origin-bottom" />
              <span className="w-0.5 h-full bg-purple-400 rounded-full animate-eq-3 origin-bottom" />
            </div>
            <button
              type="button"
              onClick={() => playTrack(track, queueList)}
              className="hidden group-hover:flex items-center justify-center text-white cursor-pointer"
              aria-label={`Pause ${track.title}`}
            >
              <Pause className="w-4 h-4 fill-white" />
            </button>
          </>
        ) : (
          <>
            <span
              className={`text-xs font-medium tabular-nums group-hover:hidden ${
                isActive ? 'text-purple-400' : 'text-slate-500'
              }`}
            >
              {index + 1}
            </span>
            <button
              type="button"
              onClick={() => playTrack(track, queueList)}
              className="hidden group-hover:flex items-center justify-center text-white cursor-pointer"
              aria-label={`Play ${track.title}`}
            >
              <Play className="w-4 h-4 fill-white" />
            </button>
          </>
        )}
      </div>

      {/* Artwork + Title + Artist */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => playTrack(track, queueList)}
          aria-label={isActive && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="relative w-10 h-10 shrink-0 group/art cursor-pointer"
        >
          <Artwork
            id={track.albumId}
            title={track.albumTitle}
            palette={track.palette}
            artworkUrl={track.artworkUrl}
            rounded="md"
            className="w-10 h-10"
          />
          <div className="absolute inset-0 rounded-md bg-black/50 opacity-0 group-hover/art:opacity-100 group-hover:opacity-100 flex items-center justify-center transition-opacity">
            {isActive && isPlaying ? (
              <Pause className="w-4 h-4 fill-white text-white" />
            ) : (
              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
            )}
          </div>
        </button>
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => playTrack(track, queueList)}
            className={`block text-left text-sm font-medium truncate hover:underline cursor-pointer ${
              isActive ? 'text-purple-300' : 'text-white'
            }`}
          >
            {track.title}
          </button>
          <button
            type="button"
            onClick={() => onNavigateArtist?.(track.artistId)}
            className="block text-left text-xs text-slate-400 hover:text-white truncate transition-colors cursor-pointer"
          >
            {track.artistName}
          </button>
        </div>
      </div>

      {/* Album column */}
      {showAlbum && (
        <div className="hidden md:block min-w-0">
          <button
            type="button"
            onClick={() => onNavigateAlbum?.(track.albumId)}
            className="text-xs text-slate-400 hover:text-white truncate block max-w-full transition-colors cursor-pointer"
          >
            {track.albumTitle}
          </button>
        </div>
      )}

      {/* Actions + Duration */}
      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => toggleLike(track)}
          aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          className={`p-1.5 rounded-full transition-all cursor-pointer ${
            liked
              ? 'text-purple-400 opacity-100'
              : 'text-slate-400 hover:text-white opacity-70 sm:opacity-0 group-hover:opacity-100'
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-purple-400' : ''}`} />
        </button>

        {track.duration <= 30 && (
          <span
            title="30-second preview from Apple Music catalog"
            className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white/[0.06] text-slate-400"
          >
            30s
          </span>
        )}
        <span className="text-xs text-slate-400 tabular-nums w-10 text-right">
          {formatDuration(track.duration)}
        </span>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Track options"
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 bottom-full mb-1 z-40 w-56 rounded-xl bg-[#181828] border border-white/10 shadow-2xl p-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    addToQueue(track);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-200 hover:bg-white/10 cursor-pointer"
                >
                  <ListPlus className="w-4 h-4 text-blue-400" />
                  Add to Queue
                </button>

                {playlists.length > 0 && (
                  <div className="mt-1 pt-1 border-t border-white/10">
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Add to Playlist
                    </div>
                    {playlists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => {
                          addTrackToPlaylist(pl.id, track.id);
                          setMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-slate-200 hover:bg-purple-500/20 truncate cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                        <span className="truncate">{pl.name}</span>
                      </button>
                    ))}
                  </div>
                )}

                {onRemoveFromPlaylist && (
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFromPlaylist(track.id);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 mt-1 border-t border-white/10 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Remove from Playlist
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

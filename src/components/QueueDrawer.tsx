import React from 'react';
import { ListMusic, Play, X } from 'lucide-react';
import { formatDuration } from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { Artwork } from './Artwork';

export function QueueDrawer() {
  const { queue, currentIndex, currentTrack, queueOpen, setQueueOpen, playTrack } = usePlayer();

  if (!queueOpen) return null;

  return (
    <aside className="fixed right-0 top-0 bottom-20 w-80 max-w-full bg-[#0e0e18]/98 backdrop-blur-2xl border-l border-white/[0.08] z-40 flex flex-col shadow-2xl">
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2">
          <ListMusic className="w-5 h-5 text-purple-400" />
          <h2 className="font-display font-bold text-base text-white">Play Queue</h2>
        </div>
        <button
          type="button"
          onClick={() => setQueueOpen(false)}
          aria-label="Close queue"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {currentTrack && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-400 mb-2">
              Now Playing
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/25">
              <Artwork
                id={currentTrack.albumId}
                title={currentTrack.albumTitle}
                palette={currentTrack.palette}
                artworkUrl={currentTrack.artworkUrl}
                rounded="md"
                className="w-11 h-11"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">{currentTrack.title}</div>
                <div className="text-xs text-slate-400 truncate">{currentTrack.artistName}</div>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {formatDuration(currentTrack.duration)}
              </span>
            </div>
          </div>
        )}

        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Up Next ({Math.max(0, queue.length - currentIndex - 1)})
          </div>
          {queue.length <= currentIndex + 1 ? (
            <p className="text-xs text-slate-500 py-4">
              End of queue. Play an album or playlist to queue more tracks.
            </p>
          ) : (
            <div className="space-y-1">
              {queue.slice(currentIndex + 1).map((track, idx) => (
                <button
                  key={`${track.id}-${idx}`}
                  type="button"
                  onClick={() => playTrack(track, queue)}
                  className="w-full group flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.05] text-left transition-colors cursor-pointer"
                >
                  <div className="relative w-9 h-9 shrink-0">
                    <Artwork
                      id={track.albumId}
                      title={track.albumTitle}
                      palette={track.palette}
                      artworkUrl={track.artworkUrl}
                      rounded="md"
                      className="w-full h-full"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-md transition-opacity">
                      <Play className="w-3.5 h-3.5 fill-white text-white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">{track.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{track.artistName}</div>
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {formatDuration(track.duration)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

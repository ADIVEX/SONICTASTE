import React from 'react';
import {
  AudioWaveform,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from '../api/client';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { AppView } from '../types';
import { Artwork } from './Artwork';

interface PlayerBarProps {
  onNavigate: (view: AppView) => void;
}

export function PlayerBar({ onNavigate }: PlayerBarProps) {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    queueOpen,
    setQueueOpen,
    eqOpen,
    setEqOpen,
    eqEnabled,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();

  const { isLiked, toggleLike } = useLibrary();

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const volPct = (isMuted ? 0 : volume) * 100;
  const liked = currentTrack ? isLiked(currentTrack.id) : false;

  return (
    <footer className="shrink-0 bg-[#0b0b13]/95 backdrop-blur-2xl border-t border-white/[0.08] px-3 sm:px-6 py-2.5 z-30">
      <div className="max-w-[1600px] mx-auto grid grid-cols-[1fr_auto] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1fr)] items-center gap-3">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3 min-w-0">
          {currentTrack ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'album', id: currentTrack.albumId })}
                className="shrink-0 cursor-pointer"
              >
                <Artwork
                  id={currentTrack.albumId}
                  title={currentTrack.albumTitle}
                  palette={currentTrack.palette}
                  artworkUrl={currentTrack.artworkUrl}
                  rounded="lg"
                  className="w-12 h-12 shadow-lg shadow-black/60"
                />
              </button>
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'album', id: currentTrack.albumId })}
                  className="block text-sm font-semibold text-white truncate hover:underline text-left cursor-pointer"
                >
                  {currentTrack.title}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'artist', id: currentTrack.artistId })}
                  className="block text-xs text-slate-400 hover:text-white truncate text-left transition-colors cursor-pointer"
                >
                  {currentTrack.artistName}
                </button>
              </div>
              <button
                type="button"
                onClick={() => toggleLike(currentTrack)}
                aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                className={`p-1.5 rounded-full transition-colors shrink-0 cursor-pointer ${
                  liked ? 'text-purple-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-purple-400' : ''}`} />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 text-slate-500">
              <div className="w-12 h-12 rounded-lg bg-[#151524] border border-white/[0.06] flex items-center justify-center">
                <ListMusic className="w-5 h-5 text-slate-600" />
              </div>
              <div className="text-xs">
                <div className="text-slate-300 font-medium">No track playing</div>
                <div className="text-slate-500">Pick any song to start streaming</div>
              </div>
            </div>
          )}
        </div>

        {/* Center: Playback Controls + Seek Bar */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Toggle shuffle"
              className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors cursor-pointer ${
                shuffle ? 'text-purple-400 bg-purple-500/15' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              disabled={!currentTrack}
              aria-label="Previous track"
              className="p-1.5 text-slate-300 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 text-white flex items-center justify-center shadow-lg shadow-purple-600/35 hover:scale-105 active:scale-95 disabled:opacity-40 transition-all cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-white" />
              ) : (
                <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              disabled={!currentTrack}
              aria-label="Next track"
              className="p-1.5 text-slate-300 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-blue-400 bg-blue-500/15'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setEqOpen(!eqOpen)}
              aria-label="Open Spatial Equalizer"
              className={`md:hidden p-1.5 rounded-full transition-colors cursor-pointer ${
                eqOpen || eqEnabled ? 'text-purple-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <AudioWaveform className="w-4 h-4" />
            </button>
          </div>

          {/* Seek Bar */}
          <div className="hidden md:flex items-center gap-2.5 w-full max-w-lg">
            <span className="text-[11px] text-slate-400 tabular-nums w-9 text-right">
              {formatDuration(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.25}
              value={Math.min(currentTime, duration || 100)}
              disabled={!currentTrack}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Seek track position"
              style={{
                background: `linear-gradient(to right, #8b5cf6 0%, #3b82f6 ${progressPct}%, rgba(255,255,255,0.12) ${progressPct}%)`,
              }}
              className="sw-range flex-1 h-1 rounded-full"
            />
            <span className="text-[11px] text-slate-400 tabular-nums w-9">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Right: Equalizer + Queue + Volume */}
        <div className="hidden md:flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setEqOpen(!eqOpen)}
            aria-label="Open Spatial Equalizer"
            title="Spatial Equalizer"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              eqOpen || eqEnabled
                ? 'text-purple-300 bg-purple-500/15 border border-purple-500/30'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <AudioWaveform className="w-4 h-4" />
            <span>EQ</span>
          </button>

          <button
            type="button"
            onClick={() => setQueueOpen(!queueOpen)}
            aria-label="Toggle queue"
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              queueOpen
                ? 'text-purple-400 bg-purple-500/15'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 w-28">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-slate-500" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              style={{
                background: `linear-gradient(to right, #8b5cf6 0%, #3b82f6 ${volPct}%, rgba(255,255,255,0.12) ${volPct}%)`,
              }}
              className="sw-range flex-1 h-1 rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Mobile Thin Progress Bar */}
      {currentTrack && (
        <div className="md:hidden mt-2 flex items-center gap-2">
          <span className="text-[10px] text-slate-400 tabular-nums">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Seek track position"
            style={{
              background: `linear-gradient(to right, #8b5cf6 0%, #3b82f6 ${progressPct}%, rgba(255,255,255,0.12) ${progressPct}%)`,
            }}
            className="sw-range flex-1 h-1 rounded-full"
          />
          <span className="text-[10px] text-slate-400 tabular-nums">
            {formatDuration(duration)}
          </span>
        </div>
      )}
    </footer>
  );
}

import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Play } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Artwork } from '../components/Artwork';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { Album, AppView, Track } from '../types';

interface AlbumPageProps {
  albumId: string;
  onNavigate: (view: AppView) => void;
}

export function AlbumPage({ albumId, onNavigate }: AlbumPageProps) {
  const { savedAlbumIds, toggleSaveAlbum } = useLibrary();
  const { playTrack } = usePlayer();
  const [album, setAlbum] = useState<Album | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ album: Album; tracks: Track[] }>(`/api/albums/${albumId}`)
      .then((res) => {
        setAlbum(res.album);
        setTracks(res.tracks);
      })
      .finally(() => setLoading(false));
  }, [albumId]);

  if (loading || !album) {
    return (
      <div className="p-8 animate-pulse space-y-6">
        <div className="h-44 rounded-3xl bg-white/[0.04]" />
        <div className="h-56 rounded-2xl bg-white/[0.04]" />
      </div>
    );
  }

  const isSaved = savedAlbumIds.has(album.id);

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-8 max-w-[1440px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#191432] via-[#111224] to-[#0a0a12] border border-white/[0.07]">
        <Artwork
          id={album.id}
          title={album.title}
          palette={album.palette}
          artworkUrl={album.artworkUrl}
          variant="album"
          rounded="2xl"
          className="w-40 h-40 sm:w-48 sm:h-48 shadow-2xl shadow-black/60"
        />
        <div className="flex-1 min-w-0 space-y-3">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-blue-300">
            Album • {album.genre}
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight truncate">
            {album.title}
          </h1>
          <div className="text-sm text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'artist', id: album.artistId })}
              className="font-semibold text-white hover:underline cursor-pointer"
            >
              {album.artistName}
            </button>{' '}
            • {album.releaseYear} • {tracks.length} tracks
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={() => playTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-sm font-semibold shadow-lg shadow-purple-600/30 hover:scale-[1.03] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Play Album
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleSaveAlbum(album.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                  : 'bg-white/[0.07] hover:bg-white/[0.12] border-white/10 text-white'
              }`}
            >
              {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {isSaved ? 'Saved in Library' : 'Save Album'}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            queueList={tracks}
            showAlbum={false}
            onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
          />
        ))}
      </div>
    </div>
  );
}

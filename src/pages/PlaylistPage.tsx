import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Artwork } from '../components/Artwork';
import { PlaylistModal } from '../components/PlaylistModal';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { AppView, Playlist, Track } from '../types';

interface PlaylistPageProps {
  playlistId: string;
  onNavigate: (view: AppView) => void;
}

export function PlaylistPage({ playlistId, onNavigate }: PlaylistPageProps) {
  const { user } = useAuth();
  const { renamePlaylist, deletePlaylist, addTrackToPlaylist, removeTrackFromPlaylist } = useLibrary();
  const { playTrack } = usePlayer();

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [renameOpen, setRenameOpen] = useState(false);

  // Quick-add search for custom playlists
  const [addQuery, setAddQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Track[]>([]);

  const loadPlaylist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ playlist: Playlist; tracks: Track[] }>(
        `/api/playlists/${playlistId}`
      );
      setPlaylist(res.playlist);
      setTracks(res.tracks);
    } finally {
      setLoading(false);
    }
  }, [playlistId]);

  useEffect(() => {
    loadPlaylist();
  }, [loadPlaylist]);

  useEffect(() => {
    if (!playlist || playlist.isSystem) return;
    const params = new URLSearchParams();
    if (addQuery.trim()) params.set('q', addQuery.trim());
    apiFetch<{ tracks: Track[] }>(`/api/search?${params.toString()}`)
      .then((res) => setSuggestions(res.tracks.slice(0, 6)))
      .catch(() => {});
  }, [addQuery, playlist?.id, playlist?.isSystem]);

  if (loading || !playlist) {
    return (
      <div className="p-8 animate-pulse space-y-6">
        <div className="h-44 rounded-3xl bg-white/[0.04]" />
        <div className="h-64 rounded-2xl bg-white/[0.04]" />
      </div>
    );
  }

  const isOwner = Boolean(user && !playlist.isSystem && playlist.ownerId === user.id);
  const existingIds = new Set(tracks.map((t) => t.id));

  const handleDelete = async () => {
    await deletePlaylist(playlist.id);
    onNavigate({ name: 'library', tab: 'playlists' });
  };

  const handleAddTrack = async (trackId: string) => {
    await addTrackToPlaylist(playlist.id, trackId);
    await loadPlaylist();
  };

  const handleRemoveTrack = async (trackId: string) => {
    await removeTrackFromPlaylist(playlist.id, trackId);
    await loadPlaylist();
  };

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-8 max-w-[1440px] mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#191432] via-[#111224] to-[#0a0a12] border border-white/[0.07]">
        <Artwork
          id={playlist.id}
          title={playlist.name}
          palette={playlist.palette}
          variant="playlist"
          rounded="2xl"
          className="w-40 h-40 sm:w-48 sm:h-48 shadow-2xl shadow-black/60"
        />
        <div className="flex-1 min-w-0 space-y-3">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-purple-300">
            {playlist.isSystem ? 'Curated Playlist' : 'Custom Playlist'}
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight truncate">
            {playlist.name}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">{playlist.description}</p>
          <div className="text-xs text-slate-400">
            By <span className="text-white font-medium">{playlist.ownerName}</span> • {tracks.length}{' '}
            {tracks.length === 1 ? 'song' : 'songs'}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={() => playTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-sm font-semibold shadow-lg shadow-purple-600/30 hover:scale-[1.03] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Play All
              </button>
            )}

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setRenameOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Rename
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tracklist */}
      {tracks.length === 0 ? (
        <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-10 text-center text-sm text-slate-400">
          This playlist is empty. Add songs below to start listening!
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueList={tracks}
              onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
              onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
              onRemoveFromPlaylist={isOwner ? handleRemoveTrack : undefined}
            />
          ))}
        </div>
      )}

      {/* Quick Add Songs for Owner */}
      {isOwner && (
        <section className="rounded-2xl bg-[#11111d]/90 border border-white/[0.06] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Add songs to this playlist
              </h2>
              <p className="text-xs text-slate-400">Search SonicWave&apos;s catalog and add with one click</p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={addQuery}
                onChange={(e) => setAddQuery(e.target.value)}
                placeholder="Find songs to add..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#090911] border border-white/10 focus:border-purple-500 focus:outline-none text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            {suggestions.map((t) => {
              const alreadyAdded = existingIds.has(t.id);
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Artwork
                      id={t.albumId}
                      title={t.albumTitle}
                      palette={t.palette}
                      rounded="md"
                      className="w-9 h-9"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{t.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {t.artistName} • {t.albumTitle}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => handleAddTrack(t.id)}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      alreadyAdded
                        ? 'bg-white/[0.05] text-slate-500 cursor-default'
                        : 'bg-purple-500/20 hover:bg-purple-500 text-purple-200 hover:text-white border border-purple-500/40'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {alreadyAdded ? 'Added' : 'Add'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <PlaylistModal
        open={renameOpen}
        mode="rename"
        initialName={playlist.name}
        initialDescription={playlist.description}
        onClose={() => setRenameOpen(false)}
        onSubmit={async (name, desc) => {
          await renamePlaylist(playlist.id, name, desc);
          await loadPlaylist();
        }}
      />
    </div>
  );
}

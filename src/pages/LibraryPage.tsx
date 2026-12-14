import React, { useState } from 'react';
import { Disc3, Heart, ListMusic, Play, Plus, Users } from 'lucide-react';
import { formatListeners } from '../api/client';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { AppView } from '../types';

interface LibraryPageProps {
  initialTab?: 'liked' | 'playlists' | 'albums' | 'artists';
  onNavigate: (view: AppView) => void;
  onOpenCreatePlaylist: () => void;
}

export function LibraryPage({
  initialTab = 'liked',
  onNavigate,
  onOpenCreatePlaylist,
}: LibraryPageProps) {
  const { user, openAuthModal } = useAuth();
  const { likedTracks, playlists, savedAlbums, followedArtists } = useLibrary();
  const { playTrack } = usePlayer();
  const [tab, setTab] = useState<'liked' | 'playlists' | 'albums' | 'artists'>(initialTab);

  if (!user) {
    return (
      <div className="px-6 py-16 max-w-lg mx-auto text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center mx-auto shadow-xl shadow-purple-600/30">
          <Heart className="w-8 h-8 text-white fill-white" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Your Personal Music Library</h1>
        <p className="text-sm text-slate-400">
          Sign in or create a free SonicWave account to save liked songs, build custom playlists, and follow your favorite artists.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-sm font-semibold hover:brightness-110 shadow-lg shadow-purple-600/30 cursor-pointer"
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="px-6 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-white text-sm font-semibold cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'liked' as const, label: `Liked Songs (${likedTracks.length})`, icon: Heart },
    { id: 'playlists' as const, label: `Playlists (${playlists.length})`, icon: ListMusic },
    { id: 'albums' as const, label: `Saved Albums (${savedAlbums.length})`, icon: Disc3 },
    { id: 'artists' as const, label: `Artists (${followedArtists.length})`, icon: Users },
  ];

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">Your Library</h1>
        <button
          type="button"
          onClick={onOpenCreatePlaylist}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-semibold hover:brightness-110 shadow-md shadow-purple-600/30 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Playlist
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white shadow-md shadow-purple-600/25'
                  : 'bg-[#141422] text-slate-300 hover:bg-[#1c1c30] hover:text-white border border-white/[0.06]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Liked Songs */}
      {tab === 'liked' && (
        <section className="space-y-4">
          {likedTracks.length > 0 && (
            <div className="flex items-center justify-between p-5 rounded-2xl bg-gradient-to-r from-purple-600/25 via-indigo-600/20 to-blue-600/20 border border-purple-500/25">
              <div>
                <h2 className="font-display text-lg font-bold text-white">Liked Songs</h2>
                <p className="text-xs text-slate-300">{likedTracks.length} saved tracks</p>
              </div>
              <button
                type="button"
                onClick={() => playTrack(likedTracks[0], likedTracks)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-semibold shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Play All
              </button>
            </div>
          )}

          {likedTracks.length === 0 ? (
            <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-10 text-center text-sm text-slate-400">
              Songs you like will appear here. Click the heart icon on any track!
            </div>
          ) : (
            <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
              {likedTracks.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  index={idx}
                  queueList={likedTracks}
                  onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                  onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Playlists */}
      {tab === 'playlists' && (
        <section>
          {playlists.length === 0 ? (
            <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">You haven&apos;t created any playlists yet.</p>
              <button
                type="button"
                onClick={onOpenCreatePlaylist}
                className="px-5 py-2 rounded-full bg-purple-500 text-white text-xs font-semibold cursor-pointer"
              >
                Create Your First Playlist
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {playlists.map((pl) => (
                <MediaCard
                  key={pl.id}
                  id={pl.id}
                  title={pl.name}
                  subtitle={`${pl.trackCount} ${pl.trackCount === 1 ? 'track' : 'tracks'}`}
                  palette={pl.palette}
                  variant="playlist"
                  onClick={() => onNavigate({ name: 'playlist', id: pl.id })}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Albums */}
      {tab === 'albums' && (
        <section>
          {savedAlbums.length === 0 ? (
            <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-10 text-center text-sm text-slate-400">
              No saved albums yet. Open any album and click &quot;Save Album&quot;.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {savedAlbums.map((al) => (
                <MediaCard
                  key={al.id}
                  id={al.id}
                  title={al.title}
                  subtitle={`${al.artistName} • ${al.releaseYear}`}
                  palette={al.palette}
                  variant="album"
                  onClick={() => onNavigate({ name: 'album', id: al.id })}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Followed Artists */}
      {tab === 'artists' && (
        <section>
          {followedArtists.length === 0 ? (
            <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-10 text-center text-sm text-slate-400">
              You aren&apos;t following any artists yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {followedArtists.map((ar) => (
                <MediaCard
                  key={ar.id}
                  id={ar.id}
                  title={ar.name}
                  subtitle={`${formatListeners(ar.monthlyListeners)} listeners`}
                  palette={ar.palette}
                  variant="artist"
                  onClick={() => onNavigate({ name: 'artist', id: ar.id })}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

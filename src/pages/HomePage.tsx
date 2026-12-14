import React, { useEffect, useState } from 'react';
import { Flame, Play, Sparkles } from 'lucide-react';
import { apiFetch, formatListeners } from '../api/client';
import { Artwork } from '../components/Artwork';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import type { Album, AppView, Artist, Playlist, Track } from '../types';

interface HomeData {
  recentlyPlayed: Track[];
  recommendedForYou: Track[];
  becauseYouListened: {
    seedArtist: string;
    seedTrackTitle: string;
    tracks: Track[];
  } | null;
  trending: Track[];
  popularArtists: Artist[];
  recommendedPlaylists: Playlist[];
  newReleases: Album[];
  featuredAlbums: Album[];
}

interface HomePageProps {
  onNavigate: (view: AppView) => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useAuth();
  const { playTrack, currentTrack } = usePlayer();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch<HomeData>('/api/home')
        .then(setData)
        .finally(() => setLoading(false));
    }, currentTrack ? 400 : 0);
    return () => clearTimeout(timer);
  }, [user?.id, currentTrack?.id]);

  const playAlbum = async (albumId: string) => {
    const res = await apiFetch<{ tracks: Track[] }>(`/api/albums/${albumId}`);
    if (res.tracks.length > 0) playTrack(res.tracks[0], res.tracks);
  };

  const playPlaylist = async (playlistId: string) => {
    const res = await apiFetch<{ tracks: Track[] }>(`/api/playlists/${playlistId}`);
    if (res.tracks.length > 0) playTrack(res.tracks[0], res.tracks);
  };

  const playArtist = async (artistId: string) => {
    const res = await apiFetch<{ tracks: Track[] }>(`/api/artists/${artistId}`);
    if (res.tracks.length > 0) playTrack(res.tracks[0], res.tracks);
  };

  if (loading || !data) {
    return (
      <div className="p-6 md:p-8 space-y-8 animate-pulse">
        <div className="h-40 rounded-3xl bg-white/[0.04]" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-56 rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-10 max-w-[1440px] mx-auto">
      {/* Personalized Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1b1236] via-[#10132b] to-[#0a0b14] border border-purple-500/20 p-6 sm:p-8 shadow-2xl shadow-purple-950/30">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-purple-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-blue-600/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/25 text-[11px] font-semibold text-purple-300 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              SonicWave Curated Experience
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
              {getGreeting()}
              {user ? `, ${user.name.split(' ')[0]}` : ''}
            </h1>
            <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
              Dive into high-fidelity electronic, synthwave, lo-fi, and neo-soul soundscapes crafted for every moment.
            </p>
          </div>

          {data.trending[0] && (
            <button
              type="button"
              onClick={() => playTrack(data.trending[0], data.trending)}
              className="self-start md:self-auto inline-flex items-center gap-3 px-6 py-3 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-sm font-semibold shadow-xl shadow-purple-600/35 hover:scale-[1.03] active:scale-95 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              Play Trending Mix
            </button>
          )}
        </div>
      </section>

      {/* Recently Played */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-white">Recently Played</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.recentlyPlayed.slice(0, 6).map((track) => (
            <div
              key={track.id}
              onClick={() => playTrack(track, data.recentlyPlayed)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  playTrack(track, data.recentlyPlayed);
                }
              }}
              className="group flex items-center gap-3.5 p-2 rounded-2xl bg-[#131320]/90 hover:bg-[#1c1c30] border border-white/[0.05] hover:border-purple-500/30 transition-all cursor-pointer"
            >
              <Artwork
                id={track.albumId}
                title={track.albumTitle}
                palette={track.palette}
                artworkUrl={track.artworkUrl}
                rounded="xl"
                className="w-14 h-14 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">{track.title}</div>
                <div className="text-xs text-slate-400 truncate">{track.artistName}</div>
              </div>
              <div className="w-9 h-9 mr-1 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all shadow-lg shadow-purple-600/30">
                <Play className="w-4 h-4 fill-white text-white ml-0.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recommended For You (Personalized from listening history) */}
      {data.recommendedForYou.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">Recommended For You</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Tailored from your listening history and favorite genres
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
            {data.recommendedForYou.slice(0, 8).map((track) => (
              <MediaCard
                key={track.id}
                id={track.albumId}
                title={track.title}
                subtitle={`${track.artistName} • ${track.genre}`}
                palette={track.palette}
                artworkUrl={track.artworkUrl}
                variant="album"
                onClick={() => playTrack(track, data.recommendedForYou)}
                onPlay={() => playTrack(track, data.recommendedForYou)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Because You Listened To */}
      {data.becauseYouListened && data.becauseYouListened.tracks.length > 0 && (
        <section>
          <div className="mb-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-400">
              Because you listened to {data.becauseYouListened.seedTrackTitle}
            </span>
            <h2 className="font-display text-xl font-bold text-white">
              More like {data.becauseYouListened.seedArtist}
            </h2>
          </div>
          <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
            {data.becauseYouListened.tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueList={data.becauseYouListened!.tracks}
                onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
              />
            ))}
          </div>
        </section>
      )}

      {/* Trending Music */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <Flame className="w-5 h-5 text-purple-400" />
          <h2 className="font-display text-xl font-bold text-white">Trending Now</h2>
        </div>
        <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
          {data.trending.slice(0, 6).map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueList={data.trending}
              onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
              onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
            />
          ))}
        </div>
      </section>

      {/* Recommended Playlists */}
      <section>
        <h2 className="font-display text-xl font-bold text-white mb-4">Recommended Playlists</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {data.recommendedPlaylists.map((pl) => (
            <MediaCard
              key={pl.id}
              id={pl.id}
              title={pl.name}
              subtitle={pl.description}
              palette={pl.palette}
              variant="playlist"
              onClick={() => onNavigate({ name: 'playlist', id: pl.id })}
              onPlay={() => playPlaylist(pl.id)}
            />
          ))}
        </div>
      </section>

      {/* Popular Artists */}
      <section>
        <h2 className="font-display text-xl font-bold text-white mb-4">Popular Artists</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {data.popularArtists.slice(0, 6).map((artist) => (
            <MediaCard
              key={artist.id}
              id={artist.id}
              title={artist.name}
              subtitle={`${formatListeners(artist.monthlyListeners)} listeners`}
              palette={artist.palette}
              artworkUrl={artist.artworkUrl}
              variant="artist"
              onClick={() => onNavigate({ name: 'artist', id: artist.id })}
              onPlay={() => playArtist(artist.id)}
            />
          ))}
        </div>
      </section>

      {/* New Releases */}
      <section>
        <h2 className="font-display text-xl font-bold text-white mb-4">New Releases</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {data.newReleases.map((album) => (
            <MediaCard
              key={album.id}
              id={album.id}
              title={album.title}
              subtitle={`${album.artistName} • ${album.releaseYear}`}
              palette={album.palette}
              artworkUrl={album.artworkUrl}
              variant="album"
              badge="New"
              onClick={() => onNavigate({ name: 'album', id: album.id })}
              onPlay={() => playAlbum(album.id)}
            />
          ))}
        </div>
      </section>

      {/* Featured Albums */}
      <section className="pb-4">
        <h2 className="font-display text-xl font-bold text-white mb-4">Featured Albums</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {data.featuredAlbums.map((album) => (
            <MediaCard
              key={album.id}
              id={album.id}
              title={album.title}
              subtitle={`${album.artistName} • ${album.genre}`}
              palette={album.palette}
              artworkUrl={album.artworkUrl}
              variant="album"
              onClick={() => onNavigate({ name: 'album', id: album.id })}
              onPlay={() => playAlbum(album.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

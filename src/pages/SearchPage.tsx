import React, { useEffect, useState } from 'react';
import { Disc, Search, Sparkles, X } from 'lucide-react';
import { apiFetch, formatListeners } from '../api/client';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import type { Album, AppView, Artist, Playlist, Track } from '../types';

interface SearchResponse {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  genres: string[];
  suggestions: string[];
}

interface SearchPageProps {
  query: string;
  onQueryChange: (q: string) => void;
  onNavigate: (view: AppView) => void;
}

const GENRE_GRADIENTS: Record<string, string> = {
  Synthwave: 'from-purple-600 to-blue-600',
  'Deep House': 'from-cyan-600 to-indigo-700',
  'Lo-Fi Chill': 'from-fuchsia-600 to-purple-700',
  Electronic: 'from-blue-600 to-emerald-600',
  Ambient: 'from-indigo-600 to-sky-700',
  'Neo-Soul': 'from-pink-600 to-purple-700',
  Cyberpunk: 'from-violet-700 to-cyan-600',
  'Indie Pop': 'from-sky-500 to-purple-600',
};

export function SearchPage({ query, onQueryChange, onNavigate }: SearchPageProps) {
  const { playTrack } = usePlayer();
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (selectedGenre) params.set('genre', selectedGenre);
      apiFetch<SearchResponse>(`/api/search?${params.toString()}`)
        .then(setResults)
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [query, selectedGenre]);

  const hasFilter = Boolean(query.trim() || selectedGenre);

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-8 max-w-[1440px] mx-auto">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
          Search & Discover
        </h1>

        {/* Search Suggestions */}
        {results && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 flex items-center gap-1 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              Try:
            </span>
            {results.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSelectedGenre('');
                  onQueryChange(s);
                }}
                className="px-3 py-1 rounded-full bg-[#151524] hover:bg-purple-500/20 border border-white/[0.07] hover:border-purple-500/40 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange('');
                  setSelectedGenre('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/25 cursor-pointer"
              >
                <X className="w-3 h-3" />
                Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Genre Browsing */}
      {results && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold text-white">Browse by Genre</h2>
            {selectedGenre && (
              <button
                type="button"
                onClick={() => setSelectedGenre('')}
                className="text-xs text-purple-400 hover:underline cursor-pointer"
              >
                Show all genres
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {results.genres.map((g) => {
              const active = selectedGenre === g;
              const grad = GENRE_GRADIENTS[g] || 'from-purple-600 to-blue-600';
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGenre(active ? '' : g)}
                  className={`relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br ${grad} text-left transition-all cursor-pointer ${
                    active
                      ? 'ring-2 ring-white scale-[1.02] shadow-lg shadow-purple-500/30'
                      : 'opacity-85 hover:opacity-100 hover:scale-[1.02]'
                  }`}
                >
                  <Disc className="w-10 h-10 text-white/20 absolute -bottom-2 -right-2" />
                  <span className="relative z-10 text-sm font-bold text-white block">{g}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Results */}
      {loading && !results && (
        <div className="py-12 text-center text-sm text-slate-400">Searching SonicWave...</div>
      )}

      {results && (
        <div className="space-y-8">
          {/* Songs */}
          <section>
            <h2 className="font-display text-lg font-bold text-white mb-3">
              {hasFilter ? `Songs (${results.tracks.length})` : 'Popular Songs'}
            </h2>
            {results.tracks.length === 0 ? (
              <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-8 text-center">
                <Search className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-400">No matching tracks found.</p>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
                {results.tracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={idx}
                    queueList={results.tracks}
                    onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                    onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Artists */}
          {results.artists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-white mb-3">Artists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {results.artists.map((artist) => (
                  <MediaCard
                    key={artist.id}
                    id={artist.id}
                    title={artist.name}
                    subtitle={`${formatListeners(artist.monthlyListeners)} listeners`}
                    palette={artist.palette}
                    artworkUrl={artist.artworkUrl}
                    variant="artist"
                    onClick={() => onNavigate({ name: 'artist', id: artist.id })}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Albums */}
          {results.albums.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-white mb-3">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {results.albums.map((album) => (
                  <MediaCard
                    key={album.id}
                    id={album.id}
                    title={album.title}
                    subtitle={`${album.artistName} • ${album.releaseYear}`}
                    palette={album.palette}
                    artworkUrl={album.artworkUrl}
                    variant="album"
                    onClick={() => onNavigate({ name: 'album', id: album.id })}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Playlists */}
          {results.playlists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-white mb-3">Playlists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {results.playlists.map((pl) => (
                  <MediaCard
                    key={pl.id}
                    id={pl.id}
                    title={pl.name}
                    subtitle={pl.description}
                    palette={pl.palette}
                    variant="playlist"
                    onClick={() => onNavigate({ name: 'playlist', id: pl.id })}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

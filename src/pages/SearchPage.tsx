import React, { useEffect, useState } from 'react';
import { BadgeCheck, ChevronDown, Disc, Loader2, Play, Search, X } from 'lucide-react';
import { apiFetch, formatListeners } from '../api/client';
import { Artwork } from '../components/Artwork';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import type { Album, AppView, Artist, Playlist, Track } from '../types';

interface TopArtistResult extends Artist {
  popularTracks: Track[];
  collaborations: Track[];
  albums: Album[];
  relatedArtists: Artist[];
}

interface SearchResponse {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  topArtist: TopArtistResult | null;
  totalTracks: number;
  totalResults: number;
  page: number;
  hasMore: boolean;
  genres: string[];
  suggestions: string[];
}

interface SearchPageProps {
  query: string;
  onQueryChange: (q: string) => void;
  onNavigate: (view: AppView) => void;
}

const GENRE_GRADIENTS: Record<string, string> = {
  'Bollywood Romantic': 'from-pink-600 to-purple-700',
  'Bollywood Hits': 'from-purple-600 to-blue-600',
  Punjabi: 'from-cyan-600 to-indigo-700',
  Tamil: 'from-blue-600 to-violet-700',
  Telugu: 'from-amber-600 to-purple-700',
  'Hindi Indie': 'from-indigo-600 to-sky-700',
  'Evergreen Classics': 'from-amber-500 to-rose-600',
  Qawwali: 'from-violet-700 to-amber-600',
  Ghazals: 'from-fuchsia-600 to-indigo-700',
  Bhajans: 'from-orange-500 to-purple-700',
  Marathi: 'from-orange-600 to-pink-600',
  Garba: 'from-rose-500 to-purple-600',
};

export function SearchPage({ query, onQueryChange, onNavigate }: SearchPageProps) {
  const { playTrack } = usePlayer();
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [page, setPage] = useState(1);
  const [fullOnly, setFullOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setPage(1);
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (selectedGenre) params.set('genre', selectedGenre);
      params.set('page', '1');
      params.set('limit', '25');
      apiFetch<SearchResponse>(`/api/search?${params.toString()}`)
        .then((res) => {
          setResults(res);
          setTracks(res.tracks);
        })
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [query, selectedGenre]);

  const loadMore = async () => {
    if (!results?.hasMore || loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (selectedGenre) params.set('genre', selectedGenre);
      params.set('page', String(nextPage));
      params.set('limit', '25');
      const res = await apiFetch<SearchResponse>(`/api/search?${params.toString()}`);
      setResults(res);
      setTracks((prev) => [...prev, ...res.tracks]);
      setPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  const hasFilter = Boolean(query.trim() || selectedGenre);
  const displayedTracks = fullOnly ? tracks.filter((t) => t.duration > 35) : tracks;

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-8 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            Search & Discover
          </h1>
          {results && hasFilter && (
            <p className="text-xs text-slate-400 mt-1">
              {results.totalResults} matching results found
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFullOnly((f) => !f)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              fullOnly
                ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                : 'bg-[#141422] border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            {fullOnly ? 'Full Tracks Only: ON' : 'Full Tracks Only'}
          </button>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('');
                setSelectedGenre('');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Genre Browsing */}
      {results && !hasFilter && (
        <section>
          <h2 className="font-display text-lg font-bold text-white mb-3">Browse by Genre</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {results.genres.map((g) => {
              const grad = GENRE_GRADIENTS[g] || 'from-purple-600 to-blue-600';
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSelectedGenre(g)}
                  className={`relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br ${grad} text-left opacity-90 hover:opacity-100 hover:scale-[1.02] transition-all cursor-pointer`}
                >
                  <Disc className="w-10 h-10 text-white/20 absolute -bottom-2 -right-2" />
                  <span className="relative z-10 text-sm font-bold text-white block">{g}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="flex items-center gap-2.5 py-6 text-sm text-purple-300">
          <Loader2 className="w-4 h-4 animate-spin" />
          Searching artists, albums, and songs...
        </div>
      )}

      {results && !loading && (
        <div className="space-y-8">
          {/* Top Artist Profile Hero */}
          {results.topArtist && (
            <section className="rounded-3xl bg-gradient-to-br from-[#191432] via-[#111224] to-[#0a0a12] border border-purple-500/25 p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div
                  onClick={() => onNavigate({ name: 'artist', id: results.topArtist!.id })}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onNavigate({ name: 'artist', id: results.topArtist!.id });
                  }}
                  className="flex items-center gap-4 cursor-pointer group"
                >
                  <Artwork
                    id={results.topArtist.id}
                    title={results.topArtist.name}
                    palette={results.topArtist.palette}
                    artworkUrl={results.topArtist.artworkUrl}
                    variant="artist"
                    rounded="full"
                    className="w-20 h-20 sm:w-24 sm:h-24 shadow-xl"
                  />
                  <div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-300">
                      <BadgeCheck className="w-3.5 h-3.5 text-blue-400" />
                      Top Artist Match
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white group-hover:text-purple-300 transition-colors">
                      {results.topArtist.name}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {results.topArtist.genre} • {formatListeners(results.topArtist.monthlyListeners)} monthly listeners
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {results.topArtist.popularTracks.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        playTrack(results.topArtist!.popularTracks[0], results.topArtist!.popularTracks)
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-xs font-semibold shadow-lg cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Play Top Songs
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'artist', id: results.topArtist!.id })}
                    className="px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white cursor-pointer"
                  >
                    View Full Catalogue
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Songs */}
          <section>
            <h2 className="font-display text-lg font-bold text-white mb-3">
              {hasFilter ? `Songs (${displayedTracks.length}${fullOnly ? ' full' : ` of ${results.totalTracks}`})` : 'Popular Songs'}
            </h2>
            {displayedTracks.length === 0 ? (
              <div className="rounded-2xl bg-[#11111d] border border-white/[0.05] p-8 text-center">
                <Search className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-400">
                  {fullOnly
                    ? 'No full-length tracks matched this search. Turn off "Full Tracks Only" to see 30s previews.'
                    : `No matching tracks found for "${query || selectedGenre}".`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
                  {displayedTracks.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      queueList={displayedTracks}
                      onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                      onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
                    />
                  ))}
                </div>

                {results.hasMore && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#161626] hover:bg-[#1f1f35] border border-white/10 text-xs font-semibold text-white cursor-pointer"
                    >
                      {loadingMore ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      Load More Songs ({results.totalTracks - tracks.length} remaining)
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Artists */}
          {results.artists.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-white mb-3">
                Artists ({results.artists.length})
              </h2>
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

          {/* Albums & Singles */}
          {results.albums.length > 0 && (
            <section>
              <h2 className="font-display text-lg font-bold text-white mb-3">
                Albums & Singles ({results.albums.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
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
              <h2 className="font-display text-lg font-bold text-white mb-3">
                Playlists ({results.playlists.length})
              </h2>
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

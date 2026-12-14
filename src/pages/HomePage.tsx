import React, { useEffect, useState } from 'react';
import { Flame, Loader2, Music2, Play, Radio, Sparkles } from 'lucide-react';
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
  trendingIndia: Track[];
  top50India: Track[];
  latestBollywood: Track[];
  punjabiHits: Track[];
  southIndianTrending: Track[];
  hindiRomantic: Track[];
  bollywood90s: Track[];
  nostalgia2000s: Track[];
  indieIndia: Track[];
  devotionalCollection: Track[];
  viralReels: Track[];
  oldIsGold: Track[];
}

interface HomePageProps {
  onNavigate: (view: AppView) => void;
}

const INDIAN_MOODS = [
  'Love',
  'Heartbreak',
  'Happiness',
  'Motivation',
  'Relaxation',
  'Late Night Vibes',
  'Workout',
  'Road Trip',
  'Rainy Day',
  'Nostalgia',
  'Celebration',
  'Spiritual',
];

const REGIONAL_LANGUAGES = [
  'Hindi',
  'Punjabi',
  'Tamil',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
  'Bhojpuri',
  'Gujarati',
  'Odia',
  'Assamese',
];

const CULTURAL_CATEGORIES = [
  'Indian Classical',
  'Carnatic',
  'Hindustani Classical',
  'Bhajans',
  'Devotional',
  'Sufi',
  'Ghazals',
  'Folk',
  'Garba',
  'Bhangra',
  'Qawwali',
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function TrackShelf({
  title,
  subtitle,
  tracks,
  onPlay,
}: {
  title: string;
  subtitle?: string;
  tracks: Track[];
  onPlay: (track: Track, list: Track[]) => void;
}) {
  if (!tracks || tracks.length === 0) return null;
  return (
    <section>
      <div className="mb-4">
        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {tracks.slice(0, 6).map((track) => (
          <MediaCard
            key={track.id}
            id={track.albumId}
            title={track.title}
            subtitle={`${track.artistName}${track.language ? ` • ${track.language}` : ''}`}
            palette={track.palette}
            artworkUrl={track.artworkUrl}
            variant="album"
            onClick={() => onPlay(track, tracks)}
            onPlay={() => onPlay(track, tracks)}
          />
        ))}
      </div>
    </section>
  );
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { user } = useAuth();
  const { playTrack, currentTrack } = usePlayer();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedMood, setSelectedMood] = useState<string>('Love');
  const [moodTracks, setMoodTracks] = useState<Track[]>([]);
  const [moodLoading, setMoodLoading] = useState(false);

  const [selectedLanguage, setSelectedLanguage] = useState<string>('Hindi');
  const [regionalTracks, setRegionalTracks] = useState<Track[]>([]);
  const [regionalLoading, setRegionalLoading] = useState(false);

  const [selectedCulture, setSelectedCulture] = useState<string>('');
  const [cultureTracks, setCultureTracks] = useState<Track[]>([]);
  const [cultureLoading, setCultureLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch<HomeData>('/api/home')
        .then(setData)
        .finally(() => setLoading(false));
    }, currentTrack ? 400 : 0);
    return () => clearTimeout(timer);
  }, [user?.id, currentTrack?.id]);

  useEffect(() => {
    setMoodLoading(true);
    apiFetch<{ tracks: Track[] }>(`/api/discover/mood?mood=${encodeURIComponent(selectedMood)}`)
      .then((res) => setMoodTracks(res.tracks))
      .catch(() => setMoodTracks([]))
      .finally(() => setMoodLoading(false));
  }, [selectedMood]);

  useEffect(() => {
    setRegionalLoading(true);
    apiFetch<{ tracks: Track[] }>(
      `/api/discover/regional?language=${encodeURIComponent(selectedLanguage)}`
    )
      .then((res) => setRegionalTracks(res.tracks))
      .catch(() => setRegionalTracks([]))
      .finally(() => setRegionalLoading(false));
  }, [selectedLanguage]);

  useEffect(() => {
    if (!selectedCulture) {
      setCultureTracks([]);
      return;
    }
    setCultureLoading(true);
    apiFetch<{ tracks: Track[] }>(
      `/api/discover/regional?category=${encodeURIComponent(selectedCulture)}`
    )
      .then((res) => setCultureTracks(res.tracks))
      .catch(() => setCultureTracks([]))
      .finally(() => setCultureLoading(false));
  }, [selectedCulture]);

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
        <div className="h-36 rounded-3xl bg-white/[0.04]" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 rounded-2xl bg-white/[0.04]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-10 max-w-[1440px] mx-auto">
      {/* Welcome Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1b1236] via-[#10132b] to-[#0a0b14] border border-purple-500/20 p-6 sm:p-8 shadow-2xl shadow-purple-950/30">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-purple-600/20 blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            {getGreeting()}
            {user ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-sm text-slate-300 mt-1.5 max-w-2xl">
            Bollywood, Punjabi, South Indian, Indie India, and timeless classics—curated for every mood and language.
          </p>
        </div>
      </section>

      {/* Recently Played */}
      <section>
        <h2 className="font-display text-xl font-bold text-white mb-4">Recently Played</h2>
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
                <div className="text-xs text-slate-400 truncate">
                  {track.artistName}
                  {track.language ? ` • ${track.language}` : ''}
                </div>
              </div>
              <div className="w-9 h-9 mr-1 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all shadow-lg shadow-purple-600/30">
                <Play className="w-4 h-4 fill-white text-white ml-0.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mood-Based Music Recommendations */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h2 className="font-display text-xl font-bold text-white">Moods Across India</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {INDIAN_MOODS.map((mood) => {
            const active = selectedMood === mood;
            return (
              <button
                key={mood}
                type="button"
                onClick={() => setSelectedMood(mood)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white shadow-md shadow-purple-600/25'
                    : 'bg-[#141422] text-slate-300 hover:bg-[#1c1c30] border border-white/[0.06]'
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>
        {moodLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-purple-300">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading {selectedMood} songs...
          </div>
        ) : moodTracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {moodTracks.slice(0, 6).map((track) => (
              <MediaCard
                key={track.id}
                id={track.albumId}
                title={track.title}
                subtitle={`${track.artistName}${track.language ? ` • ${track.language}` : ''}`}
                palette={track.palette}
                artworkUrl={track.artworkUrl}
                variant="album"
                onClick={() => playTrack(track, moodTracks)}
                onPlay={() => playTrack(track, moodTracks)}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-2">No songs found for {selectedMood}.</p>
        )}
      </section>

      {/* Regional Music for You (12 Indian Languages) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-blue-400" />
          <h2 className="font-display text-xl font-bold text-white">Regional Music for You</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {REGIONAL_LANGUAGES.map((lang) => {
            const active = selectedLanguage === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => setSelectedLanguage(lang)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-md'
                    : 'bg-[#141422] text-slate-300 hover:bg-[#1c1c30] border border-white/[0.06]'
                }`}
              >
                {lang}
              </button>
            );
          })}
        </div>
        {regionalLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-blue-300">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading {selectedLanguage} music...
          </div>
        ) : regionalTracks.length > 0 ? (
          <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
            {regionalTracks.slice(0, 5).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueList={regionalTracks}
                onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
              />
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-2">No {selectedLanguage} tracks found yet.</p>
        )}
      </section>

      {/* Recommended For You & Because You Listened To */}
      <TrackShelf
        title="Recommended For You"
        subtitle="Tailored from your listening history and favorite genres"
        tracks={data.recommendedForYou}
        onPlay={playTrack}
      />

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

      {/* Trending in India & Top 50 India */}
      <TrackShelf
        title="Trending in India"
        subtitle="Most played across India right now"
        tracks={data.trendingIndia}
        onPlay={playTrack}
      />

      <section>
        <div className="flex items-center gap-2 mb-4">
          <Flame className="w-5 h-5 text-purple-400" />
          <h2 className="font-display text-xl font-bold text-white">Top 50 India</h2>
        </div>
        <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
          {data.top50India.slice(0, 6).map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueList={data.top50India}
              onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
              onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
            />
          ))}
        </div>
      </section>

      {/* Dedicated Indian Discovery Shelves */}
      <TrackShelf title="Latest Bollywood Releases" tracks={data.latestBollywood} onPlay={playTrack} />
      <TrackShelf title="Punjabi Hits" tracks={data.punjabiHits} onPlay={playTrack} />
      <TrackShelf
        title="South Indian Trending"
        subtitle="Tamil, Telugu, Malayalam & Kannada hits"
        tracks={data.southIndianTrending}
        onPlay={playTrack}
      />
      <TrackShelf title="Hindi Romantic Collection" tracks={data.hindiRomantic} onPlay={playTrack} />
      <TrackShelf title="90s Bollywood Classics" tracks={data.bollywood90s} onPlay={playTrack} />
      <TrackShelf title="2000s Nostalgia" tracks={data.nostalgia2000s} onPlay={playTrack} />
      <TrackShelf title="Indie India" tracks={data.indieIndia} onPlay={playTrack} />
      <TrackShelf title="Viral Reels & Trending Songs" tracks={data.viralReels} onPlay={playTrack} />
      <TrackShelf title="Devotional Collection" tracks={data.devotionalCollection} onPlay={playTrack} />
      <TrackShelf title="Old Is Gold" tracks={data.oldIsGold} onPlay={playTrack} />

      {/* Indian Traditional & Cultural Explorer */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Music2 className="w-5 h-5 text-purple-400" />
          <h2 className="font-display text-xl font-bold text-white">
            Indian Traditional & Cultural
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {CULTURAL_CATEGORIES.map((cat) => {
            const active = selectedCulture === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCulture(active ? '' : cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white shadow-md'
                    : 'bg-[#141422] text-slate-300 hover:bg-[#1c1c30] border border-white/[0.06]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
        {cultureLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-purple-300">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading {selectedCulture} music...
          </div>
        ) : cultureTracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {cultureTracks.slice(0, 6).map((track) => (
              <MediaCard
                key={track.id}
                id={track.albumId}
                title={track.title}
                subtitle={`${track.artistName} • ${track.genre}`}
                palette={track.palette}
                artworkUrl={track.artworkUrl}
                variant="album"
                onClick={() => playTrack(track, cultureTracks)}
                onPlay={() => playTrack(track, cultureTracks)}
              />
            ))}
          </div>
        ) : selectedCulture ? (
          <p className="text-xs text-slate-400 py-2">No tracks found for {selectedCulture}.</p>
        ) : null}
      </section>

      {/* Curated Playlists */}
      <section>
        <h2 className="font-display text-xl font-bold text-white mb-4">Curated Playlists</h2>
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
      <section className="pb-4">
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
    </div>
  );
}

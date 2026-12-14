import React, { useEffect, useState } from 'react';
import { BadgeCheck, Play, UserCheck, UserPlus } from 'lucide-react';
import { apiFetch, formatListeners } from '../api/client';
import { Artwork } from '../components/Artwork';
import { MediaCard } from '../components/MediaCard';
import { TrackRow } from '../components/TrackRow';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { Album, AppView, Artist, Track } from '../types';

interface ArtistPageProps {
  artistId: string;
  onNavigate: (view: AppView) => void;
}

export function ArtistPage({ artistId, onNavigate }: ArtistPageProps) {
  const { followedArtistIds, toggleFollowArtist } = useLibrary();
  const { playTrack } = usePlayer();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [collaborations, setCollaborations] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [relatedArtists, setRelatedArtists] = useState<Artist[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAllTracks, setShowAllTracks] = useState(false);

  useEffect(() => {
    setLoading(true);
    setShowAllTracks(false);
    apiFetch<{
      artist: Artist;
      tracks: Track[];
      collaborations?: Track[];
      albums: Album[];
      relatedArtists?: Artist[];
    }>(`/api/artists/${artistId}`)
      .then((res) => {
        setArtist(res.artist);
        setTracks(res.tracks);
        setCollaborations(res.collaborations || []);
        setAlbums(res.albums);
        setRelatedArtists(res.relatedArtists || []);
      })
      .finally(() => setLoading(false));
  }, [artistId]);

  if (loading || !artist) {
    return (
      <div className="p-8 animate-pulse space-y-6">
        <div className="h-44 rounded-3xl bg-white/[0.04]" />
        <div className="h-56 rounded-2xl bg-white/[0.04]" />
      </div>
    );
  }

  const isFollowing = followedArtistIds.has(artist.id);
  const visibleTracks = showAllTracks ? tracks : tracks.slice(0, 15);

  return (
    <div className="px-4 sm:px-6 md:px-8 py-6 space-y-8 max-w-[1440px] mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#191432] via-[#111224] to-[#0a0a12] border border-white/[0.07]">
        <Artwork
          id={artist.id}
          title={artist.name}
          palette={artist.palette}
          artworkUrl={artist.artworkUrl}
          variant="artist"
          rounded="full"
          className="w-36 h-36 sm:w-44 sm:h-44 shadow-2xl shadow-black/60"
        />
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300">
            <BadgeCheck className="w-4 h-4 text-blue-400" />
            Verified Artist • {artist.genre}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            {artist.name}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">{artist.bio}</p>
          <div className="text-xs text-slate-400">
            {formatListeners(artist.monthlyListeners)} monthly listeners • {tracks.length} songs
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {tracks.length > 0 && (
              <button
                type="button"
                onClick={() => playTrack(tracks[0], tracks)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white text-sm font-semibold shadow-lg shadow-purple-600/30 hover:scale-[1.03] transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Play Top Tracks
              </button>
            )}

            <button
              type="button"
              onClick={() => toggleFollowArtist(artist.id)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                isFollowing
                  ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                  : 'bg-white/[0.07] hover:bg-white/[0.12] border-white/10 text-white'
              }`}
            >
              {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </div>

      {/* Popular & All Songs */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-bold text-white">
            Songs ({tracks.length})
          </h2>
          {tracks.length > 15 && (
            <button
              type="button"
              onClick={() => setShowAllTracks((s) => !s)}
              className="text-xs font-semibold text-purple-300 hover:text-white cursor-pointer"
            >
              {showAllTracks ? 'Show Top 15' : `Show All ${tracks.length} Songs`}
            </button>
          )}
        </div>
        <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
          {visibleTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              queueList={tracks}
              onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
            />
          ))}
        </div>
      </section>

      {/* Featured Appearances & Collaborations */}
      {collaborations.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-bold text-white mb-4">
            Featured & Collaborations ({collaborations.length})
          </h2>
          <div className="rounded-2xl bg-[#0e0e18]/90 border border-white/[0.05] p-2 sm:p-3">
            {collaborations.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueList={collaborations}
                onNavigateArtist={(id) => onNavigate({ name: 'artist', id })}
                onNavigateAlbum={(id) => onNavigate({ name: 'album', id })}
              />
            ))}
          </div>
        </section>
      )}

      {/* Discography */}
      {albums.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-bold text-white mb-4">
            Albums & Singles ({albums.length})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {albums.map((album) => (
              <MediaCard
                key={album.id}
                id={album.id}
                title={album.title}
                subtitle={`${album.releaseYear} • ${album.genre}`}
                palette={album.palette}
                artworkUrl={album.artworkUrl}
                variant="album"
                onClick={() => onNavigate({ name: 'album', id: album.id })}
              />
            ))}
          </div>
        </section>
      )}

      {/* Related Artists */}
      {relatedArtists.length > 0 && (
        <section className="pb-4">
          <h2 className="font-display text-xl font-bold text-white mb-4">Related Artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            {relatedArtists.map((ra) => (
              <MediaCard
                key={ra.id}
                id={ra.id}
                title={ra.name}
                subtitle={`${formatListeners(ra.monthlyListeners)} listeners`}
                palette={ra.palette}
                artworkUrl={ra.artworkUrl}
                variant="artist"
                onClick={() => onNavigate({ name: 'artist', id: ra.id })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

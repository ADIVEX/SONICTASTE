import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import type { Album, Artist, Playlist, Track } from '../types';
import { useAuth } from './AuthContext';

interface LibraryContextValue {
  likedTracks: Track[];
  likedIds: Set<string>;
  playlists: Playlist[];
  savedAlbums: Album[];
  savedAlbumIds: Set<string>;
  followedArtists: Artist[];
  followedArtistIds: Set<string>;
  refreshLibrary: () => Promise<void>;
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => Promise<void>;
  toggleSaveAlbum: (albumId: string) => Promise<boolean>;
  toggleFollowArtist: (artistId: string) => Promise<boolean>;
  createPlaylist: (name: string, description?: string) => Promise<Playlist | null>;
  renamePlaylist: (id: string, name: string, description?: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const { user, openAuthModal } = useAuth();
  const [likedTracks, setLikedTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [savedAlbums, setSavedAlbums] = useState<Album[]>([]);
  const [followedArtists, setFollowedArtists] = useState<Artist[]>([]);

  const refreshLibrary = useCallback(async () => {
    if (!user) {
      setLikedTracks([]);
      setPlaylists([]);
      setSavedAlbums([]);
      setFollowedArtists([]);
      return;
    }
    try {
      const data = await apiFetch<{
        likedTracks: Track[];
        playlists: Playlist[];
        savedAlbums: Album[];
        followedArtists: Artist[];
      }>('/api/library');
      setLikedTracks(data.likedTracks);
      setPlaylists(data.playlists);
      setSavedAlbums(data.savedAlbums);
      setFollowedArtists(data.followedArtists);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const likedIds = new Set(likedTracks.map((t) => t.id));
  const savedAlbumIds = new Set(savedAlbums.map((a) => a.id));
  const followedArtistIds = new Set(followedArtists.map((a) => a.id));

  const isLiked = (trackId: string) => likedIds.has(trackId);

  const toggleLike = async (track: Track) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    const currentlyLiked = likedIds.has(track.id);
    if (currentlyLiked) {
      setLikedTracks((prev) => prev.filter((t) => t.id !== track.id));
      await apiFetch(`/api/library/likes/${track.id}`, { method: 'DELETE' });
    } else {
      setLikedTracks((prev) => [track, ...prev]);
      await apiFetch(`/api/library/likes/${track.id}`, { method: 'POST' });
    }
  };

  const toggleSaveAlbum = async (albumId: string): Promise<boolean> => {
    if (!user) {
      openAuthModal('login');
      return false;
    }
    const currentlySaved = savedAlbumIds.has(albumId);
    await apiFetch(`/api/library/albums/${albumId}`, {
      method: currentlySaved ? 'DELETE' : 'POST',
    });
    await refreshLibrary();
    return !currentlySaved;
  };

  const toggleFollowArtist = async (artistId: string): Promise<boolean> => {
    if (!user) {
      openAuthModal('login');
      return false;
    }
    const currentlyFollowing = followedArtistIds.has(artistId);
    await apiFetch(`/api/library/artists/${artistId}`, {
      method: currentlyFollowing ? 'DELETE' : 'POST',
    });
    await refreshLibrary();
    return !currentlyFollowing;
  };

  const createPlaylist = async (name: string, description = ''): Promise<Playlist | null> => {
    if (!user) {
      openAuthModal('login');
      return null;
    }
    const res = await apiFetch<{ playlist: Playlist }>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
    await refreshLibrary();
    return res.playlist;
  };

  const renamePlaylist = async (id: string, name: string, description?: string) => {
    await apiFetch(`/api/playlists/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name, description }),
    });
    await refreshLibrary();
  };

  const deletePlaylist = async (id: string) => {
    await apiFetch(`/api/playlists/${id}`, { method: 'DELETE' });
    await refreshLibrary();
  };

  const addTrackToPlaylist = async (playlistId: string, trackId: string) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    await apiFetch(`/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ trackId }),
    });
    await refreshLibrary();
  };

  const removeTrackFromPlaylist = async (playlistId: string, trackId: string) => {
    await apiFetch(`/api/playlists/${playlistId}/tracks/${trackId}`, { method: 'DELETE' });
    await refreshLibrary();
  };

  return (
    <LibraryContext.Provider
      value={{
        likedTracks,
        likedIds,
        playlists,
        savedAlbums,
        savedAlbumIds,
        followedArtists,
        followedArtistIds,
        refreshLibrary,
        isLiked,
        toggleLike,
        toggleSaveAlbum,
        toggleFollowArtist,
        createPlaylist,
        renamePlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}

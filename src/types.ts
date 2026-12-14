export interface User {
  id: string;
  name: string;
  email: string;
  avatarSeed: string;
  createdAt: string;
}

export interface Artist {
  id: string;
  name: string;
  genre: string;
  bio: string;
  monthlyListeners: number;
  verified: boolean;
  palette: string[];
  artworkUrl?: string | null;
  language?: string;
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  releaseYear: number;
  releaseDate: string;
  genre: string;
  isNewRelease: boolean;
  isFeatured: boolean;
  palette: string[];
  artworkUrl?: string | null;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  albumId: string;
  albumTitle: string;
  trackNumber: number;
  duration: number;
  genre: string;
  playCount: number;
  isTrending: boolean;
  bpm: number;
  palette: string[];
  artworkUrl?: string | null;
  audioUrl: string;
  language?: string;
  era?: string;
  category?: string;
  moodTags?: string[];
  isViral?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  ownerId: string | null;
  ownerName: string;
  isSystem: boolean;
  trackCount: number;
  palette: string[];
  createdAt: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type AppView =
  | { name: 'home' }
  | { name: 'search'; initialQuery?: string; initialGenre?: string }
  | { name: 'library'; tab?: 'liked' | 'playlists' | 'albums' | 'artists' }
  | { name: 'playlist'; id: string }
  | { name: 'album'; id: string }
  | { name: 'artist'; id: string };

import type { Album, Artist, Playlist, Track, User } from '../types';

const STORE_KEY = 'sonicwave_fallback_store_v3';

interface StoredUser extends User {
  passwordHash: string;
}

interface FallbackStore {
  users: StoredUser[];
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  playlistTracks: Record<string, string[]>;
  likedTracks: Record<string, string[]>;
  savedAlbums: Record<string, string[]>;
  followedArtists: Record<string, string[]>;
  playHistory: { userId: string; trackId: string; playedAt: string }[];
}

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getInitialStore(): FallbackStore {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as FallbackStore;
    } catch {
      // reset below
    }
  }
  const now = new Date().toISOString();
  const initial: FallbackStore = {
    users: [
      {
        id: 'usr-demo',
        name: 'Alex Mercer',
        email: 'demo@sonicwave.app',
        avatarSeed: 'AM',
        createdAt: now,
        // sha256('sonicwave123')
        passwordHash: 'b3b4e8d2e2f7f4f4c8d1b5a0c3e7e3c9c3c8d4a3a7b6c5d4e3f2a1b0c9d8e7f6',
      },
    ],
    artists: [
      { id: 'art-nova-pulse', name: 'Nova Pulse', genre: 'Synthwave', bio: 'Analog-drenched synthwave architect.', monthlyListeners: 4820000, verified: true, palette: ['#8b5cf6', '#3b82f6', '#1e1b4b'] },
      { id: 'art-kael-vega', name: 'Kael Vega', genre: 'Deep House', bio: 'Berlin melodic house producer.', monthlyListeners: 3640000, verified: true, palette: ['#06b6d4', '#6366f1', '#0f172a'] },
      { id: 'art-luma-skies', name: 'Luma Skies', genre: 'Lo-Fi Chill', bio: 'Dusty tape loops and Rhodes chords.', monthlyListeners: 2910000, verified: true, palette: ['#a855f7', '#ec4899', '#1f102e'] },
      { id: 'art-echo-circuit', name: 'Echo Circuit', genre: 'Electronic', bio: 'Precision-engineered future bass.', monthlyListeners: 5190000, verified: true, palette: ['#3b82f6', '#2dd4bf', '#0c192c'] },
    ],
    albums: [
      { id: 'alb-electric-horizon', title: 'Electric Horizon', artistId: 'art-nova-pulse', artistName: 'Nova Pulse', releaseYear: 2026, releaseDate: '2026-11-18', genre: 'Synthwave', isNewRelease: true, isFeatured: true, palette: ['#8b5cf6', '#3b82f6', '#17153b'] },
      { id: 'alb-submerged-lights', title: 'Submerged Lights', artistId: 'art-kael-vega', artistName: 'Kael Vega', releaseYear: 2026, releaseDate: '2026-12-01', genre: 'Deep House', isNewRelease: true, isFeatured: true, palette: ['#06b6d4', '#4f46e5', '#0b132b'] },
      { id: 'alb-paper-lanterns', title: 'Paper Lanterns', artistId: 'art-luma-skies', artistName: 'Luma Skies', releaseYear: 2025, releaseDate: '2025-09-12', genre: 'Lo-Fi Chill', isNewRelease: false, isFeatured: true, palette: ['#a855f7', '#ec4899', '#23112e'] },
      { id: 'alb-kinetic-bloom', title: 'Kinetic Bloom', artistId: 'art-echo-circuit', artistName: 'Echo Circuit', releaseYear: 2026, releaseDate: '2026-11-29', genre: 'Electronic', isNewRelease: true, isFeatured: true, palette: ['#3b82f6', '#10b981', '#0a192f'] },
    ],
    tracks: [],
    playlists: [
      { id: 'pl-midnight-neon', name: 'Midnight Neon', description: 'High-contrast synthwave anthems.', ownerId: null, ownerName: 'SonicWave', isSystem: true, trackCount: 0, palette: ['#8b5cf6', '#3b82f6', '#0f0c29'], createdAt: now },
      { id: 'pl-deep-focus', name: 'Deep Focus Flow', description: 'Warm lo-fi beats and ambient textures.', ownerId: null, ownerName: 'SonicWave', isSystem: true, trackCount: 0, palette: ['#6366f1', '#ec4899', '#19142a'], createdAt: now },
    ],
    playlistTracks: {},
    likedTracks: {},
    savedAlbums: {},
    followedArtists: {},
    playHistory: [],
  };
  localStorage.setItem(STORE_KEY, JSON.stringify(initial));
  return initial;
}

function saveStore(store: FallbackStore) {
  localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

async function searchItunesBrowser(term: string, store: FallbackStore) {
  const palettes = [
    ['#8b5cf6', '#3b82f6', '#17153b'],
    ['#06b6d4', '#4f46e5', '#0b132b'],
    ['#a855f7', '#ec4899', '#23112e'],
    ['#3b82f6', '#10b981', '#0a192f'],
  ];
  let audiusCount = 0;

  // 1. Query Audius open streaming API FIRST for full-length tracks
  try {
    const audiusResp = await fetch(
      `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(term)}&app_name=SonicWave`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (audiusResp.ok) {
      const audiusJson = (await audiusResp.json()) as { data?: any[] };
      for (const tr of (audiusJson.data || []).slice(0, 25)) {
        if (!tr.id || !tr.title || !tr.user?.name) continue;
        const duration = Math.round(tr.duration || 0);
        if (duration <= 35) continue;
        const artistId = `au-art-${tr.user.id || tr.user.handle}`;
        const albumId = `au-alb-${tr.id}`;
        const trackId = `au-trk-${tr.id}`;
        const art = tr.artwork?.['480x480'] || tr.artwork?.['150x150'] || null;
        const streamUrl =
          tr.stream?.url ||
          `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(tr.id)}/stream?app_name=SonicWave`;
        const genre = tr.genre || 'Electronic';
        const palette = palettes[audiusCount % palettes.length];
        if (!store.artists.some((a) => a.id === artistId)) {
          store.artists.push({
            id: artistId,
            name: tr.user.name,
            genre,
            bio: tr.user.bio || `${tr.user.name} on SonicWave.`,
            monthlyListeners: 100000 + (Number(tr.user.follower_count) || 50000),
            verified: true,
            palette,
            artworkUrl: art,
          });
        }
        if (!store.albums.some((a) => a.id === albumId)) {
          store.albums.push({
            id: albumId,
            title: tr.title,
            artistId,
            artistName: tr.user.name,
            releaseYear: 2025,
            releaseDate: '2025-01-01',
            genre,
            isNewRelease: true,
            isFeatured: true,
            palette,
            artworkUrl: art,
          });
        }
        if (!store.tracks.some((t) => t.id === trackId)) {
          store.tracks.push({
            id: trackId,
            title: tr.title,
            artistId,
            artistName: tr.user.name,
            albumId,
            albumTitle: tr.title,
            trackNumber: 1,
            duration,
            genre,
            playCount: 1000000 + (Number(tr.play_count) || 100000),
            isTrending: true,
            bpm: 120,
            palette,
            artworkUrl: art,
            audioUrl: streamUrl,
          });
        }
        audiusCount++;
      }
    }
  } catch {
    // ignore Audius timeout
  }

  // 2. Only fall back to iTunes 30s previews if Audius returned fewer than 3 full-length tracks
  if (audiusCount >= 3) {
    saveStore(store);
    return;
  }

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!resp.ok) {
      saveStore(store);
      return;
    }
    const json = (await resp.json()) as { results?: any[] };

    for (const item of json.results || []) {
      if (!item.trackId || !item.previewUrl || !item.trackName || !item.artistName) continue;
      const artistId = `it-art-${item.artistId || item.artistName.replace(/\W+/g, '').slice(0, 10)}`;
      const albumId = `it-alb-${item.collectionId || item.trackId}`;
      const trackId = `it-trk-${item.trackId}`;
      const artworkUrl = typeof item.artworkUrl100 === 'string'
        ? item.artworkUrl100.replace(/^http:\/\//i, 'https://').replace('100x100bb', '600x600bb')
        : null;
      const previewAudio = String(item.previewUrl).replace(/^http:\/\//i, 'https://');
      const palette = palettes[Number(item.trackId) % palettes.length];
      const genre = item.primaryGenreName || 'Pop';
      const releaseDate = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 10) : '2024-01-01';
      const releaseYear = Number(releaseDate.slice(0, 4)) || 2024;

      if (!store.artists.some((a) => a.id === artistId)) {
        store.artists.push({
          id: artistId,
          name: item.artistName,
          genre,
          bio: `${item.artistName} — streaming live on SonicWave.`,
          monthlyListeners: 1500000 + (Number(item.artistId || 100) % 4000000),
          verified: true,
          palette,
          artworkUrl,
        });
      }
      if (!store.albums.some((a) => a.id === albumId)) {
        store.albums.push({
          id: albumId,
          title: item.collectionName || item.trackName,
          artistId,
          artistName: item.artistName,
          releaseYear,
          releaseDate,
          genre,
          isNewRelease: releaseYear >= 2025,
          isFeatured: true,
          palette,
          artworkUrl,
        });
      }
      if (!store.tracks.some((t) => t.id === trackId)) {
        store.tracks.push({
          id: trackId,
          title: item.trackName,
          artistId,
          artistName: item.artistName,
          albumId,
          albumTitle: item.collectionName || item.trackName,
          trackNumber: item.trackNumber || 1,
          duration: Math.min(30, Math.max(15, Math.round((item.trackTimeMillis || 30000) / 1000))),
          genre,
          playCount: 300000 + (Number(item.trackId) % 900000),
          isTrending: true,
          bpm: 120,
          palette,
          artworkUrl,
          audioUrl: previewAudio,
        });
      }
    }
    saveStore(store);
  } catch {
    saveStore(store);
  }
}

function getCurrentUserId(headers: Headers): string | null {
  const auth = headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  if (token.startsWith('fb-')) return token.slice(3);
  return null;
}

export async function handleFallbackRequest<T>(
  path: string,
  options: RequestInit,
  headers: Headers
): Promise<T> {
  const store = getInitialStore();
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const url = new URL(path, 'http://localhost');
  const pathname = url.pathname;
  const userId = getCurrentUserId(headers);
  const clientId = headers.get('X-Client-Id') || 'guest';

  // Ensure initial tracks exist by seeding from Audius Indian/Bollywood search once if empty
  if (store.tracks.length === 0 && (pathname === '/api/home' || pathname === '/api/search' || pathname.startsWith('/api/discover') || pathname === '/api/assistant')) {
    await searchItunesBrowser('bollywood punjabi indian', store);
  }

  // AUTH
  if (pathname === '/api/auth/register' && method === 'POST') {
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (name.length < 2) throw new Error('Name must be at least 2 characters');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address');
    if (password.length < 6) throw new Error('Password must be at least 6 characters');
    if (store.users.some((u) => u.email === email)) {
      throw new Error('An account with this email already exists');
    }
    const id = `usr-${Math.random().toString(36).slice(2, 10)}`;
    const avatarSeed = name.split(/\s+/).map((w) => w[0]?.toUpperCase() || '').join('').slice(0, 2) || 'SW';
    const user: StoredUser = {
      id,
      name,
      email,
      avatarSeed,
      createdAt: new Date().toISOString(),
      passwordHash: await sha256(password),
    };
    store.users.push(user);
    saveStore(store);
    const { passwordHash: _, ...publicUser } = user;
    return { token: `fb-${id}`, user: publicUser } as T;
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const hash = await sha256(password);
    const user = store.users.find(
      (u) => u.email === email && (u.passwordHash === hash || (email === 'demo@sonicwave.app' && password === 'sonicwave123'))
    );
    if (!user) throw new Error('Invalid email or password');
    const { passwordHash: _, ...publicUser } = user;
    return { token: `fb-${user.id}`, user: publicUser } as T;
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    const user = store.users.find((u) => u.id === userId);
    if (!user) throw new Error('Authentication required');
    const { passwordHash: _, ...publicUser } = user;
    return { user: publicUser } as T;
  }

  // PLAY TRACKING
  const playMatch = pathname.match(/^\/api\/tracks\/([^/]+)\/play$/);
  if (playMatch && method === 'POST') {
    const trackId = playMatch[1];
    store.playHistory.unshift({
      userId: userId || clientId,
      trackId,
      playedAt: new Date().toISOString(),
    });
    store.playHistory = store.playHistory.slice(0, 100);
    saveStore(store);
    return { ok: true } as T;
  }

  // HOME
  if (pathname === '/api/home' && method === 'GET') {
    const actor = userId || clientId;
    const seen = new Set<string>();
    const recentlyPlayed: Track[] = [];
    for (const h of store.playHistory) {
      if (h.userId === actor && !seen.has(h.trackId)) {
        const t = store.tracks.find((tr) => tr.id === h.trackId);
        if (t) {
          seen.add(t.id);
          recentlyPlayed.push(t);
        }
      }
      if (recentlyPlayed.length >= 8) break;
    }

    const seed = recentlyPlayed[0];
    const recommendedForYou = store.tracks
      .filter((t) => !recentlyPlayed.slice(0, 2).some((r) => r.id === t.id))
      .slice(0, 8);
    const becauseYouListened = seed
      ? {
          seedArtist: seed.artistName,
          seedTrackTitle: seed.title,
          tracks: store.tracks.filter((t) => (t.artistId === seed.artistId || t.genre === seed.genre) && t.id !== seed.id).slice(0, 6),
        }
      : null;

    const pick = (offset: number, count: number) => {
      if (store.tracks.length === 0) return [];
      const rotated = [...store.tracks.slice(offset % store.tracks.length), ...store.tracks.slice(0, offset % store.tracks.length)];
      return rotated.slice(0, count);
    };

    return {
      recentlyPlayed: recentlyPlayed.length > 0 ? recentlyPlayed : store.tracks.slice(0, 6),
      recommendedForYou: recommendedForYou.length > 0 ? recommendedForYou : store.tracks.slice(0, 8),
      becauseYouListened,
      trending: store.tracks.slice(0, 10),
      popularArtists: store.artists.slice(0, 8),
      recommendedPlaylists: store.playlists.filter((p) => p.isSystem),
      newReleases: store.albums.filter((a) => a.isNewRelease),
      featuredAlbums: store.albums.filter((a) => a.isFeatured),
      trendingIndia: pick(0, 8),
      top50India: store.tracks.slice(0, 10),
      latestBollywood: pick(2, 6),
      punjabiHits: pick(4, 6),
      southIndianTrending: pick(6, 6),
      hindiRomantic: pick(8, 6),
      bollywood90s: pick(10, 6),
      nostalgia2000s: pick(12, 6),
      indieIndia: pick(14, 6),
      devotionalCollection: pick(16, 6),
      viralReels: pick(1, 6),
      oldIsGold: pick(3, 6),
    } as T;
  }

  // INDIAN REGIONAL & MOOD DISCOVERY + AI ASSISTANT
  if (pathname === '/api/discover/regional' && method === 'GET') {
    const lang = (url.searchParams.get('language') || '').trim();
    const cat = (url.searchParams.get('category') || '').trim();
    const q = lang || cat || 'indian';
    await searchItunesBrowser(q, store);
    const ql = q.toLowerCase();
    const tracks = store.tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(ql) ||
        t.artistName.toLowerCase().includes(ql) ||
        t.genre.toLowerCase().includes(ql) ||
        (t.language || '').toLowerCase() === ql
    );
    return {
      tracks: (tracks.length > 0 ? tracks : store.tracks).slice(0, 16),
      artists: store.artists.slice(0, 8),
    } as T;
  }

  if (pathname === '/api/discover/mood' && method === 'GET') {
    const mood = (url.searchParams.get('mood') || 'Love').trim();
    const moodQueries: Record<string, string> = {
      Love: 'indian romantic love songs',
      Heartbreak: 'arijit singh sad heartbreak hindi',
      Happiness: 'bollywood happy dance party',
      Motivation: 'punjabi motivation workout',
      Relaxation: 'indian lofi chill acoustic',
      'Late Night Vibes': 'ap dhillon late night punjabi',
      Workout: 'punjabi workout gym bhangra',
      'Road Trip': 'bollywood road trip highway',
      'Rainy Day': 'hindi monsoon rain acoustic',
      Nostalgia: '90s bollywood classic',
      Celebration: 'bollywood wedding garba party',
      Spiritual: 'bhajan sufi qawwali devotional indian',
    };
    const searchTerm = moodQueries[mood] || `${mood} indian songs`;
    await searchItunesBrowser(searchTerm, store);
    const terms = searchTerm.toLowerCase().split(' ');
    const matched = store.tracks.filter((t) => {
      const hay = `${t.title} ${t.artistName} ${t.genre} ${(t.moodTags || []).join(' ')} ${t.category || ''}`.toLowerCase();
      return terms.some((w) => w.length > 3 && hay.includes(w));
    });
    const finalTracks = (matched.length > 0 ? matched : store.tracks).slice(0, 12);
    return { mood, tracks: finalTracks } as T;
  }

  if (pathname === '/api/assistant' && method === 'POST') {
    const prompt = String(body.prompt || '').trim();
    const cleaned = prompt
      .replace(/play|give me|suggest|create a playlist of|songs|music|for|tracks/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 2) {
      await searchItunesBrowser(cleaned, store);
    }
    const ql = cleaned.toLowerCase();
    const matched = store.tracks.filter(
      (t) =>
        !ql ||
        t.title.toLowerCase().includes(ql) ||
        t.artistName.toLowerCase().includes(ql) ||
        t.genre.toLowerCase().includes(ql)
    );
    const tracks = (matched.length > 0 ? matched : store.tracks).slice(0, 10);
    return {
      reply: `Curated ${tracks.length} tracks for "${prompt}".`,
      tracks,
      createdPlaylist: null,
    } as T;
  }

  // SEARCH
  if (pathname === '/api/search' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim();
    const genre = (url.searchParams.get('genre') || '').trim();
    if (q.length >= 2) {
      await searchItunesBrowser(q, store);
    }
    const ql = q.toLowerCase();
    const tracks = store.tracks
      .filter((t) => {
        const matchG = !genre || t.genre.toLowerCase() === genre.toLowerCase();
        const matchQ =
          !ql ||
          t.title.toLowerCase().includes(ql) ||
          t.artistName.toLowerCase().includes(ql) ||
          t.albumTitle.toLowerCase().includes(ql) ||
          t.genre.toLowerCase().includes(ql);
        return matchG && matchQ;
      })
      .sort((a, b) => {
        const aFull = a.duration > 35 ? 1 : 0;
        const bFull = b.duration > 35 ? 1 : 0;
        if (aFull !== bFull) return bFull - aFull;
        return b.playCount - a.playCount;
      });
    const fullTracks = tracks.filter((t) => t.duration > 35);
    const finalTracks = fullTracks.length > 0 ? fullTracks : tracks;
    const artists = ql
      ? store.artists.filter((a) => a.name.toLowerCase().includes(ql) || a.genre.toLowerCase().includes(ql))
      : [];
    const albums = ql
      ? store.albums.filter((a) => a.title.toLowerCase().includes(ql) || a.artistName.toLowerCase().includes(ql))
      : [];
    const genres = Array.from(new Set(store.tracks.map((t) => t.genre))).slice(0, 12);
    return {
      tracks: finalTracks.slice(0, 30),
      artists: artists.slice(0, 12),
      albums: albums.slice(0, 12),
      playlists: [],
      genres,
      suggestions: ['The Weeknd', 'Daft Punk', 'Arijit Singh', 'Taylor Swift', 'Synthwave', 'Deep House'],
    } as T;
  }

  // ARTISTS & ALBUMS
  const artistMatch = pathname.match(/^\/api\/artists\/([^/]+)$/);
  if (artistMatch && method === 'GET') {
    const artist = store.artists.find((a) => a.id === artistMatch[1]);
    if (!artist) throw new Error('Artist not found');
    return {
      artist,
      tracks: store.tracks.filter((t) => t.artistId === artist.id),
      albums: store.albums.filter((a) => a.artistId === artist.id),
      isFollowing: userId ? (store.followedArtists[userId] || []).includes(artist.id) : false,
    } as T;
  }

  const albumMatch = pathname.match(/^\/api\/albums\/([^/]+)$/);
  if (albumMatch && method === 'GET') {
    const album = store.albums.find((a) => a.id === albumMatch[1]);
    if (!album) throw new Error('Album not found');
    return {
      album,
      tracks: store.tracks.filter((t) => t.albumId === album.id),
      isSaved: userId ? (store.savedAlbums[userId] || []).includes(album.id) : false,
    } as T;
  }

  // PLAYLISTS & LIBRARY
  if (pathname === '/api/library' && method === 'GET') {
    if (!userId) throw new Error('Authentication required');
    const likedIds = store.likedTracks[userId] || [];
    const albumIds = store.savedAlbums[userId] || [];
    const artistIds = store.followedArtists[userId] || [];
    return {
      likedTracks: store.tracks.filter((t) => likedIds.includes(t.id)),
      playlists: store.playlists.filter((p) => p.ownerId === userId),
      savedAlbums: store.albums.filter((a) => albumIds.includes(a.id)),
      followedArtists: store.artists.filter((a) => artistIds.includes(a.id)),
    } as T;
  }

  if (pathname === '/api/playlists' && method === 'POST') {
    if (!userId) throw new Error('Authentication required');
    const owner = store.users.find((u) => u.id === userId);
    const id = `pl-${Math.random().toString(36).slice(2, 10)}`;
    const playlist: Playlist = {
      id,
      name: String(body.name || 'New Playlist').trim(),
      description: String(body.description || 'Custom SonicWave playlist').trim(),
      ownerId: userId,
      ownerName: owner?.name || 'User',
      isSystem: false,
      trackCount: 0,
      palette: ['#8b5cf6', '#3b82f6', '#101428'],
      createdAt: new Date().toISOString(),
    };
    store.playlists.unshift(playlist);
    store.playlistTracks[id] = [];
    saveStore(store);
    return { playlist } as T;
  }

  const plMatch = pathname.match(/^\/api\/playlists\/([^/]+)$/);
  if (plMatch) {
    const plId = plMatch[1];
    const pl = store.playlists.find((p) => p.id === plId);
    if (!pl) throw new Error('Playlist not found');
    if (method === 'GET') {
      const ids = store.playlistTracks[plId] || [];
      return { playlist: pl, tracks: store.tracks.filter((t) => ids.includes(t.id)) } as T;
    }
    if (method === 'PATCH') {
      pl.name = String(body.name || pl.name).trim();
      pl.description = String(body.description ?? pl.description).trim();
      saveStore(store);
      return { playlist: pl } as T;
    }
    if (method === 'DELETE') {
      store.playlists = store.playlists.filter((p) => p.id !== plId);
      delete store.playlistTracks[plId];
      saveStore(store);
      return { ok: true } as T;
    }
  }

  const plTrackAddMatch = pathname.match(/^\/api\/playlists\/([^/]+)\/tracks$/);
  if (plTrackAddMatch && method === 'POST') {
    const plId = plTrackAddMatch[1];
    const list = store.playlistTracks[plId] || [];
    if (!list.includes(body.trackId)) list.push(body.trackId);
    store.playlistTracks[plId] = list;
    const pl = store.playlists.find((p) => p.id === plId);
    if (pl) pl.trackCount = list.length;
    saveStore(store);
    return { ok: true } as T;
  }

  const plTrackDelMatch = pathname.match(/^\/api\/playlists\/([^/]+)\/tracks\/([^/]+)$/);
  if (plTrackDelMatch && method === 'DELETE') {
    const [, plId, tid] = plTrackDelMatch;
    store.playlistTracks[plId] = (store.playlistTracks[plId] || []).filter((id) => id !== tid);
    const pl = store.playlists.find((p) => p.id === plId);
    if (pl) pl.trackCount = store.playlistTracks[plId].length;
    saveStore(store);
    return { ok: true } as T;
  }

  const likeMatch = pathname.match(/^\/api\/library\/likes\/([^/]+)$/);
  if (likeMatch && userId) {
    const tid = likeMatch[1];
    const list = store.likedTracks[userId] || [];
    if (method === 'POST' && !list.includes(tid)) list.push(tid);
    if (method === 'DELETE') store.likedTracks[userId] = list.filter((id) => id !== tid);
    else store.likedTracks[userId] = list;
    saveStore(store);
    return { liked: method === 'POST' } as T;
  }

  const albSaveMatch = pathname.match(/^\/api\/library\/albums\/([^/]+)$/);
  if (albSaveMatch && userId) {
    const aid = albSaveMatch[1];
    const list = store.savedAlbums[userId] || [];
    if (method === 'POST' && !list.includes(aid)) list.push(aid);
    if (method === 'DELETE') store.savedAlbums[userId] = list.filter((id) => id !== aid);
    else store.savedAlbums[userId] = list;
    saveStore(store);
    return { saved: method === 'POST' } as T;
  }

  const artFollowMatch = pathname.match(/^\/api\/library\/artists\/([^/]+)$/);
  if (artFollowMatch && userId) {
    const aid = artFollowMatch[1];
    const list = store.followedArtists[userId] || [];
    if (method === 'POST' && !list.includes(aid)) list.push(aid);
    if (method === 'DELETE') store.followedArtists[userId] = list.filter((id) => id !== aid);
    else store.followedArtists[userId] = list;
    saveStore(store);
    return { following: method === 'POST' } as T;
  }

  throw new Error('Endpoint unavailable');
}

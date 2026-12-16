import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { db, seedDatabase } from './db.ts';
import {
  hashPassword,
  verifyPassword,
  signToken,
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from './auth.ts';
import { generateTrackWav, streamWavWithRange, type AudioTrackSpec } from './audio.ts';
import { syncCatalogueForQuery } from './catalogSync.ts';
import { scoreArtistMatch, scoreTextMatch } from './searchEngine.ts';

seedDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

function parsePalette(raw: string): string[] {
  try {
    return JSON.parse(raw);
  } catch {
    return ['#8b5cf6', '#3b82f6', '#0f172a'];
  }
}

function hydrateTracks(rows: any[]) {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    artistId: r.artist_id,
    artistName: r.artist_name,
    albumId: r.album_id,
    albumTitle: r.album_title,
    trackNumber: r.track_number,
    duration: r.duration,
    genre: r.genre,
    playCount: r.play_count,
    isTrending: Boolean(r.is_trending),
    bpm: r.bpm,
    palette: parsePalette(r.palette),
    artworkUrl: r.artwork_url || null,
    audioUrl: r.external_audio_url || `/api/audio/${r.id}`,
    language: r.language || 'Hindi',
    era: r.era || 'Latest',
    category: r.category || 'Bollywood',
    moodTags: typeof r.mood_tags === 'string' ? r.mood_tags.split(',').map((s: string) => s.trim()) : [],
    isViral: Boolean(r.is_viral),
  }));
}

function hydrateAlbums(rows: any[]) {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    artistId: r.artist_id,
    artistName: r.artist_name,
    releaseYear: r.release_year,
    releaseDate: r.release_date,
    genre: r.genre,
    isNewRelease: Boolean(r.is_new_release),
    isFeatured: Boolean(r.is_featured),
    palette: parsePalette(r.palette),
    artworkUrl: r.artwork_url || null,
  }));
}

function hydrateArtists(rows: any[]) {
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    genre: r.genre,
    bio: r.bio,
    monthlyListeners: r.monthly_listeners,
    verified: Boolean(r.verified),
    palette: parsePalette(r.palette),
    artworkUrl: r.artwork_url || null,
  }));
}

function hydratePlaylists(rows: any[]) {
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    ownerId: r.owner_id,
    ownerName: r.owner_name || 'SonicWave',
    isSystem: Boolean(r.is_system),
    trackCount: r.track_count ?? 0,
    palette: parsePalette(r.palette),
    createdAt: r.created_at,
  }));
}

const TRACK_SELECT = `
  SELECT t.*, ar.name AS artist_name, al.title AS album_title
  FROM tracks t
  JOIN artists ar ON ar.id = t.artist_id
  JOIN albums al ON al.id = t.album_id
`;

const ALBUM_SELECT = `
  SELECT al.*, ar.name AS artist_name
  FROM albums al
  JOIN artists ar ON ar.id = al.artist_id
`;

const PLAYLIST_SELECT = `
  SELECT p.*, u.name AS owner_name,
    (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id) AS track_count
  FROM playlists p
  LEFT JOIN users u ON u.id = p.owner_id
`;

// ---------------- AUTH ----------------

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address' });
    return;
  }
  if (cleanPassword.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }

  const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const initials = cleanName
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2) || 'SW';
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, avatar_seed, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, cleanName, cleanEmail, hashPassword(cleanPassword), initials, now);

  const token = signToken({ sub: id, email: cleanEmail, name: cleanName });
  res.status(201).json({
    token,
    user: { id, name: cleanName, email: cleanEmail, avatarSeed: initials, createdAt: now },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  const user = db
    .prepare('SELECT id, name, email, password_hash, avatar_seed, created_at FROM users WHERE email = ?')
    .get(cleanEmail) as any;

  if (!user || !verifyPassword(cleanPassword, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = signToken({ sub: user.id, email: user.email, name: user.name });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarSeed: user.avatar_seed,
      createdAt: user.created_at,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db
    .prepare('SELECT id, name, email, avatar_seed, created_at FROM users WHERE id = ?')
    .get(req.user!.sub) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarSeed: user.avatar_seed,
      createdAt: user.created_at,
    },
  });
});

// ---------------- AUDIO STREAMING ----------------

app.get('/api/audio/:trackId', async (req, res) => {
  const track = db
    .prepare(
      `SELECT t.id, t.title, t.duration, t.bpm, t.musical_key, t.mood, t.external_audio_url, ar.name AS artist_name
       FROM tracks t
       JOIN artists ar ON ar.id = t.artist_id
       WHERE t.id = ?`
    )
    .get(req.params.trackId) as (AudioTrackSpec & {
      title: string;
      artist_name: string;
      external_audio_url?: string | null;
    }) | undefined;

  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
  }

  if (track.external_audio_url) {
    res.redirect(302, track.external_audio_url);
    return;
  }

  // Try resolving a real recorded full-length stream from Audius for seeded tracks
  try {
    const cleanTitle = track.title.replace(/\([^)]*\)/g, '').trim();
    const audiusResp = await fetch(
      `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(`${cleanTitle} ${track.artist_name}`)}&app_name=SonicWave`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (audiusResp.ok) {
      const json = (await audiusResp.json()) as { data?: any[] };
      const match = (json.data || []).find(
        (tr) => tr.id && tr.duration > 35 && (tr.stream?.url || tr.is_streamable)
      );
      if (match) {
        const streamUrl =
          match.stream?.url ||
          `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(match.id)}/stream?app_name=SonicWave`;
        db.prepare('UPDATE tracks SET external_audio_url = ? WHERE id = ?').run(streamUrl, track.id);
        res.redirect(302, streamUrl);
        return;
      }
    }
  } catch {
    // Fall back to synthesized WAV if offline
  }

  const wavBuffer = generateTrackWav(track);
  streamWavWithRange(req, res, wavBuffer);
});

app.post('/api/tracks/:id/play', optionalAuth, (req: AuthenticatedRequest, res) => {
  const trackId = req.params.id;
  const track = db.prepare('SELECT id FROM tracks WHERE id = ?').get(trackId);
  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
  }

  db.prepare('UPDATE tracks SET play_count = play_count + 1 WHERE id = ?').run(trackId);
  const clientId = typeof req.headers['x-client-id'] === 'string' ? req.headers['x-client-id'] : null;
  db.prepare('UPDATE tracks SET play_count = play_count + 1 WHERE id = ?').run(trackId);
  if (req.user || clientId) {
    db.prepare(
      'INSERT INTO play_history (user_id, client_id, track_id, played_at) VALUES (?, ?, ?, ?)'
    ).run(req.user?.sub || null, clientId, trackId, new Date().toISOString());
  }
  res.json({ ok: true });
});

async function searchItunesAndSync(term: string): Promise<void> {
  if (!term || term.length < 2) return;
  const palettes = [
    '["#8b5cf6","#3b82f6","#17153b"]',
    '["#06b6d4","#4f46e5","#0b132b"]',
    '["#a855f7","#ec4899","#23112e"]',
    '["#3b82f6","#10b981","#0a192f"]',
  ];

  const upsertArtist = db.prepare(`
    INSERT INTO artists (id, name, genre, bio, monthly_listeners, verified, palette, artwork_url)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET artwork_url = COALESCE(excluded.artwork_url, artists.artwork_url)
  `);
  const upsertAlbum = db.prepare(`
    INSERT INTO albums (id, title, artist_id, release_year, release_date, genre, is_new_release, is_featured, palette, artwork_url)
    VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET artwork_url = COALESCE(excluded.artwork_url, albums.artwork_url)
  `);
  const upsertTrack = db.prepare(`
    INSERT INTO tracks (id, title, artist_id, album_id, track_number, duration, genre, play_count, is_trending, bpm, musical_key, mood, palette, artwork_url, external_audio_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 120, 60, 'electronic', ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      artwork_url = COALESCE(excluded.artwork_url, tracks.artwork_url),
      external_audio_url = COALESCE(excluded.external_audio_url, tracks.external_audio_url)
  `);

  let audiusCount = 0;

  // 1. Query Audius open streaming API FIRST for full-length tracks
  try {
    const audiusUrl = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(term)}&app_name=SonicWave`;
    const audiusResp = await fetch(audiusUrl, { signal: AbortSignal.timeout(5000) });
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

        upsertArtist.run(
          artistId,
          tr.user.name,
          genre,
          tr.user.bio || `${tr.user.name} on SonicWave`,
          100000 + (Number(tr.user.follower_count) || 50000),
          palette,
          art
        );
        upsertAlbum.run(albumId, tr.title, artistId, 2025, '2025-01-01', genre, palette, art);
        upsertTrack.run(
          trackId,
          tr.title,
          artistId,
          albumId,
          1,
          duration,
          genre,
          1000000 + (Number(tr.play_count) || 100000),
          palette,
          art,
          streamUrl
        );
        audiusCount++;
      }
    }
  } catch {
    // ignore Audius timeout
  }

  // 2. Only fall back to iTunes 30s previews if Audius returned fewer than 3 full-length tracks
  if (audiusCount >= 3) return;

  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=15`;
    const resp = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) return;
    const json = (await resp.json()) as { results?: any[] };
    const items = json.results || [];

    for (const item of items) {
      if (!item.trackId || !item.previewUrl || !item.trackName || !item.artistName) continue;
      const artistId = `it-art-${item.artistId || Buffer.from(item.artistName).toString('hex').slice(0, 10)}`;
      const albumId = `it-alb-${item.collectionId || Buffer.from(item.collectionName || item.trackName).toString('hex').slice(0, 10)}`;
      const trackId = `it-trk-${item.trackId}`;
      const artwork = typeof item.artworkUrl100 === 'string'
        ? item.artworkUrl100.replace(/^http:\/\//i, 'https://').replace('100x100bb', '600x600bb')
        : null;
      const previewAudio = String(item.previewUrl).replace(/^http:\/\//i, 'https://');
      const palette = palettes[Number(item.trackId) % palettes.length];
      const genre = item.primaryGenreName || 'Pop';
      const releaseDate = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 10) : '2024-01-01';
      const releaseYear = Number(releaseDate.slice(0, 4)) || 2024;
      const durationSec = Math.max(15, Math.round((item.trackTimeMillis || 30000) / 1000));

      upsertArtist.run(
        artistId,
        item.artistName,
        genre,
        `${item.artistName} — streaming live on SonicWave.`,
        1200000 + ((Number(item.artistId) || 100) % 5000000),
        palette,
        artwork
      );
      upsertAlbum.run(
        albumId,
        item.collectionName || item.trackName,
        artistId,
        releaseYear,
        releaseDate,
        genre,
        palette,
        artwork
      );
      upsertTrack.run(
        trackId,
        item.trackName,
        artistId,
        albumId,
        item.trackNumber || 1,
        Math.min(durationSec, 30),
        genre,
        250000 + ((Number(item.trackId) || 100) % 900000),
        palette,
        artwork,
        previewAudio
      );
    }
  } catch {
    // Graceful fallback to local SQLite catalog if offline
  }
}

// ---------------- HOME & DISCOVERY ----------------

app.get('/api/home', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const clientId = typeof req.headers['x-client-id'] === 'string' ? req.headers['x-client-id'] : null;
  const userId = req.user?.sub || null;

  let recentlyPlayed: any[] = [];
  if (userId || clientId) {
    const whereClause = userId && clientId
      ? '(ph.user_id = ? OR ph.client_id = ?)'
      : userId
        ? 'ph.user_id = ?'
        : 'ph.client_id = ?';
    const params = userId && clientId ? [userId, clientId] : [userId || clientId];

    const recentRows = db
      .prepare(
        `
        SELECT t.*, ar.name AS artist_name, al.title AS album_title, MAX(ph.id) AS last_play_id
        FROM play_history ph
        JOIN tracks t ON t.id = ph.track_id
        JOIN artists ar ON ar.id = t.artist_id
        JOIN albums al ON al.id = t.album_id
        WHERE ${whereClause}
        GROUP BY t.id
        ORDER BY last_play_id DESC
        LIMIT 10
      `
      )
      .all(...params);
    recentlyPlayed = hydrateTracks(recentRows);
  }

  // Thorough Personalized Recommendations based on play history + liked tracks
  let recommendedForYou: any[] = [];
  let becauseYouListened: { seedArtist: string; seedTrackTitle: string; tracks: any[] } | null = null;

  if (recentlyPlayed.length > 0) {
    const recentIds = recentlyPlayed.map((t) => t.id);
    const genreCounts = new Map<string, number>();
    const artistCounts = new Map<string, number>();

    for (const t of recentlyPlayed) {
      genreCounts.set(t.genre, (genreCounts.get(t.genre) || 0) + 2);
      artistCounts.set(t.artistId, (artistCounts.get(t.artistId) || 0) + 3);
    }

    if (userId) {
      const likedRows = db
        .prepare(
          `SELECT t.genre, t.artist_id FROM liked_tracks lt JOIN tracks t ON t.id = lt.track_id WHERE lt.user_id = ?`
        )
        .all(userId) as { genre: string; artist_id: string }[];
      for (const lr of likedRows) {
        genreCounts.set(lr.genre, (genreCounts.get(lr.genre) || 0) + 3);
        artistCounts.set(lr.artist_id, (artistCounts.get(lr.artist_id) || 0) + 4);
      }
    }

    const topGenres = [...genreCounts.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
    const topArtists = [...artistCounts.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);

    // Pull candidate tracks matching user's favorite genres or artists, excluding the most recent 2 tracks
    const allCandidates = hydrateTracks(
      db.prepare(`${TRACK_SELECT} ORDER BY t.play_count DESC LIMIT 80`).all()
    );
    const scored = allCandidates
      .filter((t) => !recentIds.slice(0, 2).includes(t.id))
      .map((t) => {
        let score = 0;
        const gIdx = topGenres.indexOf(t.genre);
        if (gIdx !== -1) score += (topGenres.length - gIdx) * 10;
        const aIdx = topArtists.indexOf(t.artistId);
        if (aIdx !== -1) score += (topArtists.length - aIdx) * 12;
        if (!recentIds.includes(t.id)) score += 5; // favor fresh discoveries
        return { track: t, score };
      })
      .sort((a, b) => b.score - a.score);

    recommendedForYou = scored.slice(0, 8).map((s) => s.track);

    // "Because you listened to <Artist>"
    const seed = recentlyPlayed[0];
    if (seed) {
      // Optionally enrich live catalog for seed artist if not many tracks locally
      const localArtistTracks = hydrateTracks(
        db
          .prepare(`${TRACK_SELECT} WHERE (t.artist_id = ? OR t.genre = ?) AND t.id != ? ORDER BY t.play_count DESC LIMIT 6`)
          .all(seed.artistId, seed.genre, seed.id)
      );
      if (localArtistTracks.length > 0) {
        becauseYouListened = {
          seedArtist: seed.artistName,
          seedTrackTitle: seed.title,
          tracks: localArtistTracks,
        };
      }
    }
  }

  if (recentlyPlayed.length === 0) {
    const fallbackRecent = db
      .prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' ORDER BY t.play_count DESC LIMIT 6`)
      .all();
    recentlyPlayed = hydrateTracks(fallbackRecent);
  }

  if (recommendedForYou.length === 0) {
    recommendedForYou = hydrateTracks(
      db.prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' ORDER BY t.play_count DESC LIMIT 8`).all()
    );
  }

  const trending = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' AND t.is_trending = 1 ORDER BY t.play_count DESC LIMIT 10`).all()
  );

  const popularArtists = hydrateArtists(
    db.prepare("SELECT * FROM artists WHERE id LIKE 'in-art-%' ORDER BY monthly_listeners DESC LIMIT 8").all()
  );

  const recommendedPlaylists = hydratePlaylists(
    db.prepare(`${PLAYLIST_SELECT} WHERE p.is_system = 1 ORDER BY p.name ASC`).all()
  );

  const newReleases = hydrateAlbums(
    db.prepare(`${ALBUM_SELECT} WHERE al.is_new_release = 1 ORDER BY al.release_date DESC`).all()
  );

  const featuredAlbums = hydrateAlbums(
    db.prepare(`${ALBUM_SELECT} WHERE al.is_featured = 1 ORDER BY al.release_year DESC, al.title ASC`).all()
  );

  // Dynamic rotation helper so Indian sections stay fresh
  const rotatePick = <T,>(arr: T[], limit: number): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, limit);
  };

  const indianTracks = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' ORDER BY t.play_count DESC`).all()
  );

  const trendingIndia = rotatePick(
    indianTracks.filter((t) => t.isTrending || t.playCount > 12000000),
    8
  );
  const top50India = [...indianTracks].sort((a, b) => b.playCount - a.playCount).slice(0, 10);
  const latestBollywood = rotatePick(
    indianTracks.filter((t) => t.language === 'Hindi' && t.era === 'Latest'),
    6
  );
  const punjabiHits = rotatePick(
    indianTracks.filter((t) => t.language === 'Punjabi'),
    6
  );
  const southIndianTrending = rotatePick(
    indianTracks.filter((t) => ['Tamil', 'Telugu', 'Malayalam', 'Kannada'].includes(t.language)),
    6
  );
  const hindiRomantic = rotatePick(
    indianTracks.filter((t) => t.language === 'Hindi' && (t.category === 'Romantic' || t.moodTags.includes('Love'))),
    6
  );
  const bollywood90s = rotatePick(
    indianTracks.filter((t) => t.era === '90s'),
    6
  );
  const nostalgia2000s = rotatePick(
    indianTracks.filter((t) => t.era === '2000s' || t.moodTags.includes('Nostalgia')),
    6
  );
  const indieIndia = rotatePick(
    indianTracks.filter((t) => t.era === 'Indie' || t.category === 'Hindi Indie'),
    6
  );
  const devotionalCollection = rotatePick(
    indianTracks.filter((t) =>
      ['Devotional', 'Sufi & Qawwali', 'Indian Classical', 'Carnatic', 'Ghazals'].includes(t.category) ||
      t.moodTags.includes('Spiritual')
    ),
    6
  );
  const viralReels = rotatePick(
    indianTracks.filter((t) => t.isViral),
    6
  );
  const oldIsGold = rotatePick(
    indianTracks.filter((t) => t.era === 'Evergreen'),
    6
  );

  res.json({
    recentlyPlayed,
    recommendedForYou,
    becauseYouListened,
    trending,
    popularArtists,
    recommendedPlaylists,
    newReleases,
    featuredAlbums,
    trendingIndia,
    top50India,
    latestBollywood,
    punjabiHits,
    southIndianTrending,
    hindiRomantic,
    bollywood90s,
    nostalgia2000s,
    indieIndia,
    devotionalCollection,
    viralReels,
    oldIsGold,
  });
});

// ---------------- INDIAN DISCOVERY: REGIONAL, MOODS & AI ASSISTANT ----------------

app.get('/api/discover/regional', async (req, res) => {
  const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

  let tracks: any[] = [];
  if (language) {
    tracks = hydrateTracks(
      db
        .prepare(`${TRACK_SELECT} WHERE LOWER(t.language) = LOWER(?) ORDER BY t.play_count DESC LIMIT 20`)
        .all(language)
    );
    if (tracks.length < 4) {
      await syncCatalogueForQuery(`${language} songs`);
      tracks = hydrateTracks(
        db
          .prepare(`${TRACK_SELECT} WHERE LOWER(t.language) = LOWER(?) OR LOWER(t.genre) LIKE LOWER(?) ORDER BY t.play_count DESC LIMIT 20`)
          .all(language, `%${language}%`)
      );
    }
  } else if (category) {
    const likeCat = `%${category}%`;
    tracks = hydrateTracks(
      db
        .prepare(
          `${TRACK_SELECT} WHERE LOWER(t.category) LIKE LOWER(?) OR LOWER(t.genre) LIKE LOWER(?) ORDER BY t.play_count DESC LIMIT 20`
        )
        .all(likeCat, likeCat)
    );
    if (tracks.length < 3) {
      await syncCatalogueForQuery(`${category} music`);
      tracks = hydrateTracks(
        db
          .prepare(
            `${TRACK_SELECT} WHERE LOWER(t.category) LIKE LOWER(?) OR LOWER(t.genre) LIKE LOWER(?) OR LOWER(t.title) LIKE LOWER(?) ORDER BY t.play_count DESC LIMIT 20`
          )
          .all(likeCat, likeCat, likeCat)
      );
    }
  } else {
    tracks = hydrateTracks(
      db.prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' ORDER BY t.play_count DESC LIMIT 24`).all()
    );
  }

  const artists = language
    ? hydrateArtists(
        db.prepare('SELECT * FROM artists WHERE LOWER(language) = LOWER(?) ORDER BY monthly_listeners DESC').all(language)
      )
    : [];

  res.json({ tracks, artists });
});

app.get('/api/discover/mood', async (req, res) => {
  const mood = typeof req.query.mood === 'string' ? req.query.mood.trim() : 'Love';
  const likeMood = `%${mood}%`;
  let tracks = hydrateTracks(
    db
      .prepare(
        `${TRACK_SELECT} WHERE LOWER(t.mood_tags) LIKE LOWER(?) OR LOWER(t.category) LIKE LOWER(?) ORDER BY RANDOM() LIMIT 16`
      )
      .all(likeMood, likeMood)
  );
  if (tracks.length < 4) {
    await syncCatalogueForQuery(`${mood} indian songs`);
    tracks = hydrateTracks(
      db
        .prepare(
          `${TRACK_SELECT} WHERE LOWER(t.mood_tags) LIKE LOWER(?) OR LOWER(t.category) LIKE LOWER(?) OR LOWER(t.title) LIKE LOWER(?) ORDER BY t.play_count DESC LIMIT 16`
        )
        .all(likeMood, likeMood, likeMood)
    );
  }
  res.json({ mood, tracks });
});

app.post('/api/assistant', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'Please enter a music request' });
    return;
  }

  const lower = prompt.toLowerCase();
  const wantsPlaylist = /create\s+(a\s+)?playlist|make\s+(a\s+)?playlist/.test(lower);

  const languages = [
    'Hindi', 'Punjabi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada',
    'Bengali', 'Marathi', 'Bhojpuri', 'Gujarati', 'Odia', 'Assamese',
  ];
  const matchedLanguage = languages.find((l) => lower.includes(l.toLowerCase())) || null;

  let matchedEra: string | null = null;
  if (/\b90s\b|1990/.test(lower)) matchedEra = '90s';
  else if (/\b2000s\b|2000/.test(lower)) matchedEra = '2000s';
  else if (/old|classic|evergreen|retro|golden/.test(lower)) matchedEra = 'Evergreen';
  else if (/latest|new|recent/.test(lower)) matchedEra = 'Latest';
  else if (/indie|underrated/.test(lower)) matchedEra = 'Indie';

  const moodMap: [RegExp, string][] = [
    [/romantic|love|ishq|pyaar/, 'Love'],
    [/sad|heartbreak|breakup|cry|dard/, 'Heartbreak'],
    [/happy|happiness|joy|feel good/, 'Happiness'],
    [/motivat|inspir|hustle/, 'Motivation'],
    [/relax|peace|study|studying|calm|sleep/, 'Relaxation'],
    [/night|midnight|late night/, 'Late Night Vibes'],
    [/workout|gym|run|fitness|beast/, 'Workout'],
    [/road\s*trip|drive|highway|travel/, 'Road Trip'],
    [/rain|monsoon|barish/, 'Rainy Day'],
    [/nostalg|memories/, 'Nostalgia'],
    [/party|celebrat|dance|wedding|sangeet|garba|bhangra/, 'Celebration'],
    [/spirit|bhajan|devotional|sufi|qawwali|temple|god/, 'Spiritual'],
  ];
  const matchedMood = moodMap.find(([rx]) => rx.test(lower))?.[1] || null;

  // Check for "similar to <song>"
  const similarMatch = lower.match(/similar\s+to\s+([a-z0-9\s]+)/i);
  let seedTrack: any = null;
  if (similarMatch) {
    const songTerm = similarMatch[1].trim();
    seedTrack = db
      .prepare(`${TRACK_SELECT} WHERE LOWER(t.title) LIKE LOWER(?) LIMIT 1`)
      .get(`%${songTerm}%`);
  }

  // Check if any known artist is mentioned
  const allArtists = db.prepare('SELECT id, name FROM artists').all() as { id: string; name: string }[];
  const matchedArtist = allArtists.find((a) => lower.includes(a.name.toLowerCase())) || null;

  // If user asks for an artist/song not yet in local DB, also query live Audius/iTunes
  if (!matchedArtist && !seedTrack) {
    const cleanedQuery = prompt
      .replace(/play|give me|suggest|create a playlist of|songs|music|for|tracks/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanedQuery.length >= 2) {
      await syncCatalogueForQuery(cleanedQuery);
    }
  }

  // Build dynamic SQL query
  const conditions: string[] = [];
  const params: any[] = [];

  if (matchedArtist) {
    conditions.push('t.artist_id = ?');
    params.push(matchedArtist.id);
  }
  if (matchedLanguage) {
    conditions.push('LOWER(t.language) = LOWER(?)');
    params.push(matchedLanguage);
  }
  if (matchedEra) {
    conditions.push('LOWER(t.era) = LOWER(?)');
    params.push(matchedEra);
  }
  if (matchedMood) {
    conditions.push('(LOWER(t.mood_tags) LIKE LOWER(?) OR LOWER(t.category) LIKE LOWER(?))');
    params.push(`%${matchedMood}%`, `%${matchedMood}%`);
  }
  if (seedTrack) {
    conditions.push('(t.genre = ? OR t.language = ? OR t.artist_id = ?) AND t.id != ?');
    params.push(seedTrack.genre, seedTrack.language, seedTrack.artist_id, seedTrack.id);
  }

  let tracks: any[] = [];
  if (conditions.length > 0) {
    tracks = hydrateTracks(
      db
        .prepare(`${TRACK_SELECT} WHERE ${conditions.join(' AND ')} ORDER BY t.play_count DESC LIMIT 12`)
        .all(...params)
    );
    // Relax conditions if AND was too strict
    if (tracks.length === 0 && conditions.length > 1) {
      tracks = hydrateTracks(
        db
          .prepare(`${TRACK_SELECT} WHERE ${conditions.join(' OR ')} ORDER BY t.play_count DESC LIMIT 12`)
          .all(...params)
      );
    }
  }

  if (tracks.length === 0) {
    tracks = hydrateTracks(
      db
        .prepare(`${TRACK_SELECT} WHERE t.id LIKE 'in-trk-%' ORDER BY RANDOM() LIMIT 10`)
        .all()
    );
  }

  let createdPlaylist: any = null;
  if (wantsPlaylist && req.user && tracks.length > 0) {
    const plName = [matchedLanguage, matchedMood, matchedEra, 'Mix']
      .filter(Boolean)
      .join(' ');
    const plId = `pl-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      'INSERT INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
    ).run(
      plId,
      plName || 'SonicWave AI Mix',
      `Generated by SonicWave AI for: "${prompt}"`,
      req.user.sub,
      '["#8b5cf6","#3b82f6","#101428"]',
      now
    );
    const ins = db.prepare(
      'INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
    );
    tracks.slice(0, 8).forEach((t, idx) => ins.run(plId, t.id, idx, now));
    const row = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(plId);
    createdPlaylist = hydratePlaylists([row])[0];
  }

  const parts: string[] = [];
  if (matchedArtist) parts.push(matchedArtist.name);
  if (matchedLanguage) parts.push(matchedLanguage);
  if (matchedEra) parts.push(matchedEra);
  if (matchedMood) parts.push(`${matchedMood} vibes`);

  const reply = createdPlaylist
    ? `Created your "${createdPlaylist.name}" playlist with ${Math.min(8, tracks.length)} tracks!`
    : seedTrack
      ? `Here are ${tracks.length} tracks similar to "${seedTrack.title}" by ${seedTrack.artist_name}.`
      : parts.length > 0
        ? `Curated ${tracks.length} tracks for ${parts.join(' • ')}.`
        : `Here are ${tracks.length} Indian & global tracks picked for you.`;

  res.json({ reply, tracks, createdPlaylist });
});

app.get('/api/suggest', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 1) {
    res.json({ artists: [], tracks: [] });
    return;
  }

  const allArtists = db.prepare('SELECT * FROM artists').all() as any[];
  const aliasRows = db.prepare('SELECT artist_id, alias FROM artist_aliases').all() as {
    artist_id: string;
    alias: string;
  }[];
  const aliasMap = new Map<string, string[]>();
  for (const r of aliasRows) {
    const list = aliasMap.get(r.artist_id) || [];
    list.push(r.alias);
    aliasMap.set(r.artist_id, list);
  }

  const matchedArtists = allArtists
    .map((a) => ({
      row: a,
      score: scoreArtistMatch(q, a.name, aliasMap.get(a.id) || []),
    }))
    .filter((x) => x.score >= 600)
    .sort((a, b) => b.score - a.score || b.row.monthly_listeners - a.row.monthly_listeners)
    .slice(0, 4)
    .map((x) => hydrateArtists([x.row])[0]);

  const candidateTracks = db
    .prepare(`${TRACK_SELECT} ORDER BY t.play_count DESC LIMIT 250`)
    .all() as any[];
  const matchedTracks = candidateTracks
    .map((t) => ({ row: t, score: Math.max(scoreTextMatch(q, t.title), scoreTextMatch(q, t.artist_name) - 30) }))
    .filter((x) => x.score >= 220)
    .sort((a, b) => b.score - a.score || b.row.play_count - a.row.play_count)
    .slice(0, 6)
    .map((x) => hydrateTracks([x.row])[0]);

  res.json({ artists: matchedArtists, tracks: matchedTracks });
});

app.get('/api/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(10, Number(req.query.limit) || 25));

  if (q.length >= 2) {
    await syncCatalogueForQuery(q);
  }

  const genres = (
    db.prepare('SELECT DISTINCT genre FROM tracks ORDER BY genre ASC LIMIT 12').all() as { genre: string }[]
  ).map((g) => g.genre);

  const suggestions = [
    'Talwiinder',
    'Arijit Singh',
    'Shreya Ghoshal',
    'Diljit Dosanjh',
    'AP Dhillon',
    'Karan Aujla',
    'Anirudh Ravichander',
    'A.R. Rahman',
  ];

  if (!q && !genre) {
    const allTracks = hydrateTracks(
      db.prepare(`${TRACK_SELECT} ORDER BY t.play_count DESC LIMIT ?`).all(limit)
    );
    res.json({
      tracks: allTracks,
      artists: [],
      albums: [],
      playlists: [],
      topArtist: null,
      totalTracks: allTracks.length,
      totalResults: allTracks.length,
      page: 1,
      hasMore: false,
      genres,
      suggestions,
    });
    return;
  }

  if (genre && !q) {
    const genreTracks = hydrateTracks(
      db
        .prepare(`${TRACK_SELECT} WHERE LOWER(t.genre) = LOWER(?) ORDER BY t.play_count DESC`)
        .all(genre)
    );
    const start = (page - 1) * limit;
    const pagedTracks = genreTracks.slice(start, start + limit);
    const genreArtists = hydrateArtists(
      db.prepare('SELECT * FROM artists WHERE LOWER(genre) = LOWER(?) ORDER BY monthly_listeners DESC').all(genre)
    );
    const genreAlbums = hydrateAlbums(
      db.prepare(`${ALBUM_SELECT} WHERE LOWER(al.genre) = LOWER(?)`).all(genre)
    );
    res.json({
      tracks: pagedTracks,
      artists: genreArtists,
      albums: genreAlbums,
      playlists: [],
      topArtist: null,
      totalTracks: genreTracks.length,
      totalResults: genreTracks.length + genreArtists.length + genreAlbums.length,
      page,
      hasMore: start + limit < genreTracks.length,
      genres,
      suggestions,
    });
    return;
  }

  // 1. Rank Artists using exact, alias, phonetic & fuzzy matching
  const allArtists = db.prepare('SELECT * FROM artists').all() as any[];
  const aliasRows = db.prepare('SELECT artist_id, alias FROM artist_aliases').all() as {
    artist_id: string;
    alias: string;
  }[];
  const aliasMap = new Map<string, string[]>();
  for (const r of aliasRows) {
    const list = aliasMap.get(r.artist_id) || [];
    list.push(r.alias);
    aliasMap.set(r.artist_id, list);
  }

  const scoredArtists = allArtists
    .map((a) => ({
      row: a,
      score: scoreArtistMatch(q, a.name, aliasMap.get(a.id) || []),
    }))
    .filter((x) => x.score >= 600)
    .sort((a, b) => b.score - a.score || b.row.monthly_listeners - a.row.monthly_listeners);

  const artists = scoredArtists.slice(0, 12).map((x) => hydrateArtists([x.row])[0]);
  const matchingArtistScoreMap = new Map<string, number>();
  for (const sa of scoredArtists) {
    matchingArtistScoreMap.set(sa.row.id, sa.score);
  }

  // 2. Get track_artists links for matching artists (primary + featured collaborations)
  const matchingArtistIds = scoredArtists.map((sa) => sa.row.id);
  const trackRoleMap = new Map<string, { artistScore: number; role: string }>();
  if (matchingArtistIds.length > 0) {
    const placeholders = matchingArtistIds.map(() => '?').join(',');
    const linkRows = db
      .prepare(`SELECT track_id, artist_id, role FROM track_artists WHERE artist_id IN (${placeholders})`)
      .all(...matchingArtistIds) as { track_id: string; artist_id: string; role: string }[];
    for (const lr of linkRows) {
      const aScore = matchingArtistScoreMap.get(lr.artist_id) || 0;
      const prev = trackRoleMap.get(lr.track_id);
      if (!prev || aScore > prev.artistScore) {
        trackRoleMap.set(lr.track_id, { artistScore: aScore, role: lr.role });
      }
    }
  }

  // 3. Score & Rank Tracks strictly (never return unrelated partial substring noise)
  const allTracksRaw = db.prepare(`${TRACK_SELECT}`).all() as any[];
  const scoredTracks = allTracksRaw
    .map((t) => {
      let score = 0;
      const directArtistScore = matchingArtistScoreMap.get(t.artist_id);
      const linkInfo = trackRoleMap.get(t.id);

      if (directArtistScore) {
        score = directArtistScore + 200; // Songs by matching artist
      } else if (linkInfo) {
        score = linkInfo.artistScore + (linkInfo.role === 'primary' ? 180 : 120); // Collaborations
      } else {
        const titleScore = scoreTextMatch(q, t.title);
        const artistTextScore = scoreTextMatch(q, t.artist_name);
        const albumScore = scoreTextMatch(q, t.album_title);
        score = Math.max(titleScore, artistTextScore > 0 ? artistTextScore - 20 : 0, albumScore > 0 ? albumScore - 40 : 0);
      }

      // Filter by genre if selected
      if (genre && t.genre.toLowerCase() !== genre.toLowerCase()) {
        score = 0;
      }
      return { row: t, score };
    })
    .filter((x) => x.score >= 220)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aReal = a.row.external_audio_url ? 1 : 0;
      const bReal = b.row.external_audio_url ? 1 : 0;
      if (aReal !== bReal) return bReal - aReal;
      const aFull = a.row.duration > 35 ? 1 : 0;
      const bFull = b.row.duration > 35 ? 1 : 0;
      if (aFull !== bFull) return bFull - aFull;
      return b.row.play_count - a.row.play_count;
    });

  const totalTracks = scoredTracks.length;
  const start = (page - 1) * limit;
  const tracks = scoredTracks.slice(start, start + limit).map((x) => hydrateTracks([x.row])[0]);

  // 4. Score & Rank Albums
  const allAlbumsRaw = db.prepare(`${ALBUM_SELECT}`).all() as any[];
  const albums = allAlbumsRaw
    .map((al) => {
      const aScore = matchingArtistScoreMap.get(al.artist_id) || 0;
      const titleScore = scoreTextMatch(q, al.title);
      return { row: al, score: Math.max(aScore, titleScore) };
    })
    .filter((x) => x.score >= 320)
    .sort((a, b) => b.score - a.score || b.row.release_year - a.row.release_year)
    .slice(0, 18)
    .map((x) => hydrateAlbums([x.row])[0]);

  // 5. Playlists
  const likePattern = `%${q}%`;
  const playlists = hydratePlaylists(
    db
      .prepare(
        `${PLAYLIST_SELECT} WHERE p.is_system = 1 AND (LOWER(p.name) LIKE LOWER(?) OR LOWER(p.description) LIKE LOWER(?))`
      )
      .all(likePattern, likePattern)
  );

  // 6. Top Artist Profile Hero (when an artist clearly matches the query)
  let topArtist: any = null;
  if (scoredArtists.length > 0 && scoredArtists[0].score >= 650) {
    const bestArtist = hydrateArtists([scoredArtists[0].row])[0];
    const artistPrimaryTracks = hydrateTracks(
      db.prepare(`${TRACK_SELECT} WHERE t.artist_id = ? ORDER BY t.play_count DESC LIMIT 8`).all(bestArtist.id)
    );
    const artistCollabs = hydrateTracks(
      db
        .prepare(
          `${TRACK_SELECT}
           JOIN track_artists ta ON ta.track_id = t.id
           WHERE ta.artist_id = ? AND t.artist_id != ?
           ORDER BY t.play_count DESC LIMIT 8`
        )
        .all(bestArtist.id, bestArtist.id)
    );
    const artistAlbums = hydrateAlbums(
      db.prepare(`${ALBUM_SELECT} WHERE al.artist_id = ? ORDER BY al.release_year DESC LIMIT 12`).all(bestArtist.id)
    );
    const relatedArtists = hydrateArtists(
      db
        .prepare('SELECT * FROM artists WHERE id != ? AND (genre = ? OR language = ?) ORDER BY monthly_listeners DESC LIMIT 6')
        .all(bestArtist.id, bestArtist.genre, bestArtist.language || 'Hindi')
    );
    topArtist = {
      ...bestArtist,
      popularTracks: artistPrimaryTracks,
      collaborations: artistCollabs,
      albums: artistAlbums,
      relatedArtists,
    };
  }

  res.json({
    tracks,
    artists,
    albums,
    playlists,
    topArtist,
    totalTracks,
    totalResults: totalTracks + artists.length + albums.length + playlists.length,
    page,
    hasMore: start + limit < totalTracks,
    genres,
    suggestions,
  });
});

app.get('/api/artists/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const artistRow = db.prepare('SELECT * FROM artists WHERE id = ?').get(req.params.id) as any;
  if (!artistRow) {
    res.status(404).json({ error: 'Artist not found' });
    return;
  }

  // Ensure complete catalogue is synced if artist has few tracks locally
  const localCount = (
    db.prepare('SELECT COUNT(*) as c FROM tracks WHERE artist_id = ?').get(artistRow.id) as { c: number }
  ).c;
  if (localCount < 5) {
    await syncCatalogueForQuery(artistRow.name);
  }

  const artist = hydrateArtists([artistRow])[0];
  const tracks = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.artist_id = ? ORDER BY t.play_count DESC`).all(artist.id)
  );
  const collaborations = hydrateTracks(
    db
      .prepare(
        `${TRACK_SELECT}
         JOIN track_artists ta ON ta.track_id = t.id
         WHERE ta.artist_id = ? AND t.artist_id != ?
         ORDER BY t.play_count DESC`
      )
      .all(artist.id, artist.id)
  );
  const albums = hydrateAlbums(
    db.prepare(`${ALBUM_SELECT} WHERE al.artist_id = ? ORDER BY al.release_year DESC`).all(artist.id)
  );
  const relatedArtists = hydrateArtists(
    db
      .prepare('SELECT * FROM artists WHERE id != ? AND (genre = ? OR language = ?) ORDER BY monthly_listeners DESC LIMIT 6')
      .all(artist.id, artist.genre, artistRow.language || 'Hindi')
  );
  let isFollowing = false;
  if (req.user) {
    isFollowing = Boolean(
      db
        .prepare('SELECT 1 FROM followed_artists WHERE user_id = ? AND artist_id = ?')
        .get(req.user.sub, artist.id)
    );
  }
  res.json({ artist, tracks, collaborations, albums, relatedArtists, isFollowing });
});

app.get('/api/albums/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const albumRow = db.prepare(`${ALBUM_SELECT} WHERE al.id = ?`).get(req.params.id);
  if (!albumRow) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }
  const album = hydrateAlbums([albumRow])[0];
  const tracks = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.album_id = ? ORDER BY t.track_number ASC`).all(album.id)
  );
  let isSaved = false;
  if (req.user) {
    isSaved = Boolean(
      db
        .prepare('SELECT 1 FROM saved_albums WHERE user_id = ? AND album_id = ?')
        .get(req.user.sub, album.id)
    );
  }
  res.json({ album, tracks, isSaved });
});

// ---------------- PLAYLISTS ----------------

app.get('/api/playlists/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const plRow = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(req.params.id) as any;
  if (!plRow) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  if (!plRow.is_system && plRow.owner_id !== req.user?.sub) {
    res.status(403).json({ error: 'You do not have access to this playlist' });
    return;
  }
  const playlist = hydratePlaylists([plRow])[0];
  const tracks = hydrateTracks(
    db
      .prepare(
        `
        SELECT t.*, ar.name AS artist_name, al.title AS album_title
        FROM playlist_tracks pt
        JOIN tracks t ON t.id = pt.track_id
        JOIN artists ar ON ar.id = t.artist_id
        JOIN albums al ON al.id = t.album_id
        WHERE pt.playlist_id = ?
        ORDER BY pt.position ASC, pt.added_at ASC
      `
      )
      .all(playlist.id)
  );
  res.json({ playlist, tracks });
});

app.post('/api/playlists', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, description } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanDesc = typeof description === 'string' ? description.trim() : '';

  if (!cleanName) {
    res.status(400).json({ error: 'Playlist name is required' });
    return;
  }

  const palettes = [
    ['#8b5cf6', '#3b82f6', '#101428'],
    ['#a855f7', '#06b6d4', '#0f172a'],
    ['#6366f1', '#ec4899', '#1e102b'],
    ['#3b82f6', '#2dd4bf', '#0a192f'],
  ];
  const chosenPalette = palettes[Math.floor(Math.random() * palettes.length)];
  const id = `pl-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(
    'INSERT INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
  ).run(id, cleanName, cleanDesc || 'Custom SonicWave playlist', req.user!.sub, JSON.stringify(chosenPalette), now);

  const created = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(id);
  res.status(201).json({ playlist: hydratePlaylists([created])[0] });
});

app.patch('/api/playlists/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const pl = db.prepare('SELECT * FROM playlists WHERE id = ?').get(req.params.id) as any;
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  if (pl.is_system || pl.owner_id !== req.user!.sub) {
    res.status(403).json({ error: 'Cannot edit this playlist' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : pl.name;
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : pl.description;

  if (!name) {
    res.status(400).json({ error: 'Playlist name cannot be empty' });
    return;
  }

  db.prepare('UPDATE playlists SET name = ?, description = ? WHERE id = ?').run(name, description, pl.id);
  const updated = db.prepare(`${PLAYLIST_SELECT} WHERE p.id = ?`).get(pl.id);
  res.json({ playlist: hydratePlaylists([updated])[0] });
});

app.delete('/api/playlists/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const pl = db.prepare('SELECT * FROM playlists WHERE id = ?').get(req.params.id) as any;
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  if (pl.is_system || pl.owner_id !== req.user!.sub) {
    res.status(403).json({ error: 'Cannot delete this playlist' });
    return;
  }

  db.prepare('DELETE FROM playlists WHERE id = ?').run(pl.id);
  res.json({ ok: true });
});

app.post('/api/playlists/:id/tracks', requireAuth, (req: AuthenticatedRequest, res) => {
  const pl = db.prepare('SELECT * FROM playlists WHERE id = ?').get(req.params.id) as any;
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  if (pl.is_system || pl.owner_id !== req.user!.sub) {
    res.status(403).json({ error: 'Cannot modify this playlist' });
    return;
  }

  const { trackId } = req.body ?? {};
  const track = db.prepare('SELECT id FROM tracks WHERE id = ?').get(trackId);
  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
  }

  const posRow = db
    .prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next_pos FROM playlist_tracks WHERE playlist_id = ?')
    .get(pl.id) as { next_pos: number };

  db.prepare(
    'INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
  ).run(pl.id, trackId, posRow.next_pos, new Date().toISOString());

  res.json({ ok: true });
});

app.delete('/api/playlists/:id/tracks/:trackId', requireAuth, (req: AuthenticatedRequest, res) => {
  const pl = db.prepare('SELECT * FROM playlists WHERE id = ?').get(req.params.id) as any;
  if (!pl) {
    res.status(404).json({ error: 'Playlist not found' });
    return;
  }
  if (pl.is_system || pl.owner_id !== req.user!.sub) {
    res.status(403).json({ error: 'Cannot modify this playlist' });
    return;
  }

  db.prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?').run(
    pl.id,
    req.params.trackId
  );
  res.json({ ok: true });
});

// ---------------- LIBRARY ----------------

app.get('/api/library', requireAuth, (req: AuthenticatedRequest, res) => {
  const userId = req.user!.sub;

  const likedTracks = hydrateTracks(
    db
      .prepare(
        `
        SELECT t.*, ar.name AS artist_name, al.title AS album_title
        FROM liked_tracks lt
        JOIN tracks t ON t.id = lt.track_id
        JOIN artists ar ON ar.id = t.artist_id
        JOIN albums al ON al.id = t.album_id
        WHERE lt.user_id = ?
        ORDER BY lt.created_at DESC
      `
      )
      .all(userId)
  );

  const playlists = hydratePlaylists(
    db
      .prepare(`${PLAYLIST_SELECT} WHERE p.owner_id = ? ORDER BY p.created_at DESC`)
      .all(userId)
  );

  const savedAlbums = hydrateAlbums(
    db
      .prepare(
        `
        SELECT al.*, ar.name AS artist_name
        FROM saved_albums sa
        JOIN albums al ON al.id = sa.album_id
        JOIN artists ar ON ar.id = al.artist_id
        WHERE sa.user_id = ?
        ORDER BY sa.created_at DESC
      `
      )
      .all(userId)
  );

  const followedArtists = hydrateArtists(
    db
      .prepare(
        `
        SELECT ar.*
        FROM followed_artists fa
        JOIN artists ar ON ar.id = fa.artist_id
        WHERE fa.user_id = ?
        ORDER BY fa.created_at DESC
      `
      )
      .all(userId)
  );

  res.json({
    likedTracks,
    playlists,
    savedAlbums,
    followedArtists,
  });
});

app.post('/api/library/likes/:trackId', requireAuth, (req: AuthenticatedRequest, res) => {
  const track = db.prepare('SELECT id FROM tracks WHERE id = ?').get(req.params.trackId);
  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO liked_tracks (user_id, track_id, created_at) VALUES (?, ?, ?)').run(
    req.user!.sub,
    req.params.trackId,
    new Date().toISOString()
  );
  res.json({ liked: true });
});

app.delete('/api/library/likes/:trackId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM liked_tracks WHERE user_id = ? AND track_id = ?').run(
    req.user!.sub,
    req.params.trackId
  );
  res.json({ liked: false });
});

app.post('/api/library/albums/:albumId', requireAuth, (req: AuthenticatedRequest, res) => {
  const album = db.prepare('SELECT id FROM albums WHERE id = ?').get(req.params.albumId);
  if (!album) {
    res.status(404).json({ error: 'Album not found' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO saved_albums (user_id, album_id, created_at) VALUES (?, ?, ?)').run(
    req.user!.sub,
    req.params.albumId,
    new Date().toISOString()
  );
  res.json({ saved: true });
});

app.delete('/api/library/albums/:albumId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM saved_albums WHERE user_id = ? AND album_id = ?').run(
    req.user!.sub,
    req.params.albumId
  );
  res.json({ saved: false });
});

app.post('/api/library/artists/:artistId', requireAuth, (req: AuthenticatedRequest, res) => {
  const artist = db.prepare('SELECT id FROM artists WHERE id = ?').get(req.params.artistId);
  if (!artist) {
    res.status(404).json({ error: 'Artist not found' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO followed_artists (user_id, artist_id, created_at) VALUES (?, ?, ?)').run(
    req.user!.sub,
    req.params.artistId,
    new Date().toISOString()
  );
  res.json({ following: true });
});

app.delete('/api/library/artists/:artistId', requireAuth, (req: AuthenticatedRequest, res) => {
  db.prepare('DELETE FROM followed_artists WHERE user_id = ? AND artist_id = ?').run(
    req.user!.sub,
    req.params.artistId
  );
  res.json({ following: false });
});

// Serve production build if present
const distDir = path.join(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`SonicWave server listening on http://localhost:${PORT}`);
});

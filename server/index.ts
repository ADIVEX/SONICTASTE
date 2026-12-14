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
    audioUrl: `/api/audio/${r.id}`,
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

app.get('/api/audio/:trackId', (req, res) => {
  const track = db
    .prepare('SELECT id, duration, bpm, musical_key, mood FROM tracks WHERE id = ?')
    .get(req.params.trackId) as AudioTrackSpec | undefined;

  if (!track) {
    res.status(404).json({ error: 'Track not found' });
    return;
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
  if (req.user) {
    db.prepare('INSERT INTO play_history (user_id, track_id, played_at) VALUES (?, ?, ?)').run(
      req.user.sub,
      trackId,
      new Date().toISOString()
    );
  }
  res.json({ ok: true });
});

// ---------------- HOME & DISCOVERY ----------------

app.get('/api/home', optionalAuth, (req: AuthenticatedRequest, res) => {
  let recentlyPlayed: any[] = [];
  if (req.user) {
    const recentRows = db
      .prepare(
        `
        SELECT t.*, ar.name AS artist_name, al.title AS album_title, MAX(ph.id) AS last_play_id
        FROM play_history ph
        JOIN tracks t ON t.id = ph.track_id
        JOIN artists ar ON ar.id = t.artist_id
        JOIN albums al ON al.id = t.album_id
        WHERE ph.user_id = ?
        GROUP BY t.id
        ORDER BY last_play_id DESC
        LIMIT 8
      `
      )
      .all(req.user.sub);
    recentlyPlayed = hydrateTracks(recentRows);
  }

  if (recentlyPlayed.length === 0) {
    const fallbackRecent = db
      .prepare(`${TRACK_SELECT} ORDER BY t.play_count DESC LIMIT 6`)
      .all();
    recentlyPlayed = hydrateTracks(fallbackRecent);
  }

  const trending = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.is_trending = 1 ORDER BY t.play_count DESC LIMIT 10`).all()
  );

  const popularArtists = hydrateArtists(
    db.prepare('SELECT * FROM artists ORDER BY monthly_listeners DESC LIMIT 8').all()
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

  res.json({
    recentlyPlayed,
    trending,
    popularArtists,
    recommendedPlaylists,
    newReleases,
    featuredAlbums,
  });
});

app.get('/api/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';

  const genres = (
    db.prepare('SELECT DISTINCT genre FROM tracks ORDER BY genre ASC').all() as { genre: string }[]
  ).map((g) => g.genre);

  const suggestions = [
    'Midnight Overdrive',
    'Nova Pulse',
    'Synthwave',
    'Deep House',
    'Kinetic Bloom',
    'Lo-Fi Chill',
    'Midnight Neon',
  ];

  if (!q && !genre) {
    const allTracks = hydrateTracks(
      db.prepare(`${TRACK_SELECT} ORDER BY t.play_count DESC LIMIT 12`).all()
    );
    res.json({ tracks: allTracks, artists: [], albums: [], playlists: [], genres, suggestions });
    return;
  }

  const likePattern = `%${q}%`;

  let tracks: any[] = [];
  if (genre && !q) {
    tracks = hydrateTracks(
      db
        .prepare(`${TRACK_SELECT} WHERE LOWER(t.genre) = LOWER(?) ORDER BY t.play_count DESC`)
        .all(genre)
    );
  } else if (genre && q) {
    tracks = hydrateTracks(
      db
        .prepare(
          `${TRACK_SELECT} WHERE LOWER(t.genre) = LOWER(?) AND (LOWER(t.title) LIKE LOWER(?) OR LOWER(ar.name) LIKE LOWER(?) OR LOWER(al.title) LIKE LOWER(?)) ORDER BY t.play_count DESC`
        )
        .all(genre, likePattern, likePattern, likePattern)
    );
  } else {
    tracks = hydrateTracks(
      db
        .prepare(
          `${TRACK_SELECT} WHERE LOWER(t.title) LIKE LOWER(?) OR LOWER(ar.name) LIKE LOWER(?) OR LOWER(al.title) LIKE LOWER(?) OR LOWER(t.genre) LIKE LOWER(?) ORDER BY t.play_count DESC`
        )
        .all(likePattern, likePattern, likePattern, likePattern)
    );
  }

  const artists = q
    ? hydrateArtists(
        db
          .prepare(
            'SELECT * FROM artists WHERE LOWER(name) LIKE LOWER(?) OR LOWER(genre) LIKE LOWER(?) ORDER BY monthly_listeners DESC'
          )
          .all(likePattern, likePattern)
      )
    : genre
      ? hydrateArtists(
          db.prepare('SELECT * FROM artists WHERE LOWER(genre) = LOWER(?)').all(genre)
        )
      : [];

  const albums = q
    ? hydrateAlbums(
        db
          .prepare(
            `${ALBUM_SELECT} WHERE LOWER(al.title) LIKE LOWER(?) OR LOWER(ar.name) LIKE LOWER(?) OR LOWER(al.genre) LIKE LOWER(?)`
          )
          .all(likePattern, likePattern, likePattern)
      )
    : genre
      ? hydrateAlbums(
          db.prepare(`${ALBUM_SELECT} WHERE LOWER(al.genre) = LOWER(?)`).all(genre)
        )
      : [];

  const playlists = q
    ? hydratePlaylists(
        db
          .prepare(
            `${PLAYLIST_SELECT} WHERE p.is_system = 1 AND (LOWER(p.name) LIKE LOWER(?) OR LOWER(p.description) LIKE LOWER(?))`
          )
          .all(likePattern, likePattern)
      )
    : [];

  res.json({ tracks, artists, albums, playlists, genres, suggestions });
});

app.get('/api/artists/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const artistRow = db.prepare('SELECT * FROM artists WHERE id = ?').get(req.params.id);
  if (!artistRow) {
    res.status(404).json({ error: 'Artist not found' });
    return;
  }
  const artist = hydrateArtists([artistRow])[0];
  const tracks = hydrateTracks(
    db.prepare(`${TRACK_SELECT} WHERE t.artist_id = ? ORDER BY t.play_count DESC`).all(artist.id)
  );
  const albums = hydrateAlbums(
    db.prepare(`${ALBUM_SELECT} WHERE al.artist_id = ? ORDER BY al.release_year DESC`).all(artist.id)
  );
  let isFollowing = false;
  if (req.user) {
    isFollowing = Boolean(
      db
        .prepare('SELECT 1 FROM followed_artists WHERE user_id = ? AND artist_id = ?')
        .get(req.user.sub, artist.id)
    );
  }
  res.json({ artist, tracks, albums, isFollowing });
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

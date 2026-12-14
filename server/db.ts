import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.ts';
import { seedIndianCatalog } from './indianCatalog.ts';

const dbPath = path.join(process.cwd(), 'sonicwave.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_seed TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS artists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    genre TEXT NOT NULL,
    bio TEXT NOT NULL,
    monthly_listeners INTEGER NOT NULL,
    verified INTEGER NOT NULL DEFAULT 1,
    palette TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS albums (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist_id TEXT NOT NULL,
    release_year INTEGER NOT NULL,
    release_date TEXT NOT NULL,
    genre TEXT NOT NULL,
    is_new_release INTEGER NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    palette TEXT NOT NULL,
    FOREIGN KEY (artist_id) REFERENCES artists(id)
  );

  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist_id TEXT NOT NULL,
    album_id TEXT NOT NULL,
    track_number INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    genre TEXT NOT NULL,
    play_count INTEGER NOT NULL,
    is_trending INTEGER NOT NULL DEFAULT 0,
    bpm INTEGER NOT NULL,
    musical_key INTEGER NOT NULL,
    mood TEXT NOT NULL,
    palette TEXT NOT NULL,
    FOREIGN KEY (artist_id) REFERENCES artists(id),
    FOREIGN KEY (album_id) REFERENCES albums(id)
  );

  CREATE TABLE IF NOT EXISTS playlists (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    owner_id TEXT,
    is_system INTEGER NOT NULL DEFAULT 0,
    palette TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id TEXT NOT NULL,
    track_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    added_at TEXT NOT NULL,
    PRIMARY KEY (playlist_id, track_id),
    FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS liked_tracks (
    user_id TEXT NOT NULL,
    track_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, track_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS saved_albums (
    user_id TEXT NOT NULL,
    album_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, album_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (album_id) REFERENCES albums(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS followed_artists (
    user_id TEXT NOT NULL,
    artist_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, artist_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS play_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    client_id TEXT,
    track_id TEXT NOT NULL,
    played_at TEXT NOT NULL,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS artist_aliases (
    artist_id TEXT NOT NULL,
    alias TEXT NOT NULL,
    normalized_alias TEXT NOT NULL,
    PRIMARY KEY (artist_id, normalized_alias),
    FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS track_artists (
    track_id TEXT NOT NULL,
    artist_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'primary',
    PRIMARY KEY (track_id, artist_id, role),
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE,
    FOREIGN KEY (artist_id) REFERENCES artists(id) ON DELETE CASCADE
  );
`);

// Safe migrations for existing sonicwave.db files
const migrations = [
  'ALTER TABLE artists ADD COLUMN artwork_url TEXT',
  'ALTER TABLE artists ADD COLUMN canonical_key TEXT',
  'ALTER TABLE artists ADD COLUMN external_provider TEXT',
  'ALTER TABLE artists ADD COLUMN external_id TEXT',
  'ALTER TABLE albums ADD COLUMN artwork_url TEXT',
  'ALTER TABLE albums ADD COLUMN external_provider TEXT',
  'ALTER TABLE albums ADD COLUMN external_id TEXT',
  "ALTER TABLE albums ADD COLUMN album_type TEXT DEFAULT 'Album'",
  'ALTER TABLE tracks ADD COLUMN artwork_url TEXT',
  'ALTER TABLE tracks ADD COLUMN external_audio_url TEXT',
  'ALTER TABLE tracks ADD COLUMN external_provider TEXT',
  'ALTER TABLE tracks ADD COLUMN external_id TEXT',
  'ALTER TABLE tracks ADD COLUMN release_date TEXT',
  'ALTER TABLE play_history ADD COLUMN client_id TEXT',
];
for (const sql of migrations) {
  try {
    db.exec(sql);
  } catch {
    // Column already exists
  }
}

// Migrate play_history if user_id has NOT NULL constraint from older schema
const phInfo = db.prepare('PRAGMA table_info(play_history)').all() as any[];
const userIdCol = phInfo.find((c) => c.name === 'user_id');
if (userIdCol && userIdCol.notnull === 1) {
  db.exec(`
    CREATE TABLE play_history_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      client_id TEXT,
      track_id TEXT NOT NULL,
      played_at TEXT NOT NULL,
      FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
    );
    INSERT INTO play_history_new (id, user_id, client_id, track_id, played_at)
    SELECT id, user_id, client_id, track_id, played_at FROM play_history;
    DROP TABLE play_history;
    ALTER TABLE play_history_new RENAME TO play_history;
  `);
}

export function seedDatabase() {
  // Remove any 30-second preview clips so every playable track is full-length
  db.prepare("DELETE FROM tracks WHERE duration <= 35 OR id LIKE 'it-trk-%'").run();
  seedIndianCatalog(db);
  const existingArtists = db.prepare("SELECT COUNT(*) as count FROM artists WHERE id LIKE 'art-%'").get() as { count: number };
  if (existingArtists.count > 0) return;

  const artists = [
    {
      id: 'art-nova-pulse',
      name: 'Nova Pulse',
      genre: 'Synthwave',
      bio: 'Analog-drenched synthwave architect blending nocturnal arpeggios with widescreen cinematic basslines.',
      monthly_listeners: 4820000,
      palette: JSON.stringify(['#8b5cf6', '#3b82f6', '#1e1b4b']),
    },
    {
      id: 'art-kael-vega',
      name: 'Kael Vega',
      genre: 'Deep House',
      bio: 'Berlin-born melodic house producer crafting hypnotic late-night grooves and warm sub-bass textures.',
      monthly_listeners: 3640000,
      palette: JSON.stringify(['#06b6d4', '#6366f1', '#0f172a']),
    },
    {
      id: 'art-luma-skies',
      name: 'Luma Skies',
      genre: 'Lo-Fi Chill',
      bio: 'Dusty tape loops, Rhodes chords, and rainy-window rhythms designed for deep focus and quiet nights.',
      monthly_listeners: 2910000,
      palette: JSON.stringify(['#a855f7', '#ec4899', '#1f102e']),
    },
    {
      id: 'art-echo-circuit',
      name: 'Echo Circuit',
      genre: 'Electronic',
      bio: 'Precision-engineered future bass and glitch-pop rhythms with soaring vocal-like synth leads.',
      monthly_listeners: 5190000,
      palette: JSON.stringify(['#3b82f6', '#2dd4bf', '#0c192c']),
    },
    {
      id: 'art-soren-vale',
      name: 'Soren Vale',
      genre: 'Ambient',
      bio: 'Spatial sound designer sculpting lush harmonic pads and weightless celestial soundscapes.',
      monthly_listeners: 1850000,
      palette: JSON.stringify(['#6366f1', '#818cf8', '#111827']),
    },
    {
      id: 'art-mira-solis',
      name: 'Mira Solis',
      genre: 'Neo-Soul',
      bio: 'Velvet chord progressions, laid-back pocket drums, and shimmering electric piano melodies.',
      monthly_listeners: 3120000,
      palette: JSON.stringify(['#c084fc', '#f472b6', '#1e132b']),
    },
    {
      id: 'art-neon-monolith',
      name: 'Neon Monolith',
      genre: 'Cyberpunk',
      bio: 'High-voltage darksynth and industrial basslines forged for rain-slicked neon skylines.',
      monthly_listeners: 2470000,
      palette: JSON.stringify(['#7c3aed', '#0ea5e9', '#090915']),
    },
    {
      id: 'art-aurora-drift',
      name: 'Aurora Drift',
      genre: 'Indie Pop',
      bio: 'Dreamy guitar-synth hybrids with euphoric choruses and nostalgic summer-night energy.',
      monthly_listeners: 4150000,
      palette: JSON.stringify(['#38bdf8', '#a855f7', '#13162d']),
    },
  ];

  const insertArtist = db.prepare(
    'INSERT INTO artists (id, name, genre, bio, monthly_listeners, verified, palette) VALUES (?, ?, ?, ?, ?, 1, ?)'
  );
  for (const a of artists) {
    insertArtist.run(a.id, a.name, a.genre, a.bio, a.monthly_listeners, a.palette);
  }

  const albums = [
    {
      id: 'alb-electric-horizon',
      title: 'Electric Horizon',
      artist_id: 'art-nova-pulse',
      release_year: 2026,
      release_date: '2026-11-18',
      genre: 'Synthwave',
      is_new_release: 1,
      is_featured: 1,
      palette: JSON.stringify(['#8b5cf6', '#3b82f6', '#17153b']),
    },
    {
      id: 'alb-submerged-lights',
      title: 'Submerged Lights',
      artist_id: 'art-kael-vega',
      release_year: 2026,
      release_date: '2026-12-01',
      genre: 'Deep House',
      is_new_release: 1,
      is_featured: 1,
      palette: JSON.stringify(['#06b6d4', '#4f46e5', '#0b132b']),
    },
    {
      id: 'alb-paper-lanterns',
      title: 'Paper Lanterns',
      artist_id: 'art-luma-skies',
      release_year: 2025,
      release_date: '2025-09-12',
      genre: 'Lo-Fi Chill',
      is_new_release: 0,
      is_featured: 1,
      palette: JSON.stringify(['#a855f7', '#ec4899', '#23112e']),
    },
    {
      id: 'alb-kinetic-bloom',
      title: 'Kinetic Bloom',
      artist_id: 'art-echo-circuit',
      release_year: 2026,
      release_date: '2026-11-29',
      genre: 'Electronic',
      is_new_release: 1,
      is_featured: 1,
      palette: JSON.stringify(['#3b82f6', '#10b981', '#0a192f']),
    },
    {
      id: 'alb-orbital-drift',
      title: 'Orbital Drift',
      artist_id: 'art-soren-vale',
      release_year: 2025,
      release_date: '2025-06-20',
      genre: 'Ambient',
      is_new_release: 0,
      is_featured: 0,
      palette: JSON.stringify(['#6366f1', '#38bdf8', '#0f172a']),
    },
    {
      id: 'alb-velvet-frequency',
      title: 'Velvet Frequency',
      artist_id: 'art-mira-solis',
      release_year: 2026,
      release_date: '2026-10-25',
      genre: 'Neo-Soul',
      is_new_release: 1,
      is_featured: 1,
      palette: JSON.stringify(['#c084fc', '#fb7185', '#1f122b']),
    },
    {
      id: 'alb-chrome-rain',
      title: 'Chrome Rain',
      artist_id: 'art-neon-monolith',
      release_year: 2026,
      release_date: '2026-12-05',
      genre: 'Cyberpunk',
      is_new_release: 1,
      is_featured: 0,
      palette: JSON.stringify(['#7c3aed', '#0ea5e9', '#090915']),
    },
    {
      id: 'alb-starlight-static',
      title: 'Starlight Static',
      artist_id: 'art-aurora-drift',
      release_year: 2025,
      release_date: '2025-11-08',
      genre: 'Indie Pop',
      is_new_release: 0,
      is_featured: 1,
      palette: JSON.stringify(['#38bdf8', '#9333ea', '#141730']),
    },
  ];

  const insertAlbum = db.prepare(
    'INSERT INTO albums (id, title, artist_id, release_year, release_date, genre, is_new_release, is_featured, palette) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const al of albums) {
    insertAlbum.run(
      al.id,
      al.title,
      al.artist_id,
      al.release_year,
      al.release_date,
      al.genre,
      al.is_new_release,
      al.is_featured,
      al.palette
    );
  }

  const tracks = [
    // Electric Horizon - Nova Pulse
    { id: 'trk-01', title: 'Midnight Overdrive', artist_id: 'art-nova-pulse', album_id: 'alb-electric-horizon', track_number: 1, duration: 54, genre: 'Synthwave', play_count: 1420000, is_trending: 1, bpm: 118, musical_key: 60, mood: 'synthwave', palette: '["#8b5cf6","#3b82f6","#17153b"]' },
    { id: 'trk-02', title: 'Neon Freeway', artist_id: 'art-nova-pulse', album_id: 'alb-electric-horizon', track_number: 2, duration: 48, genre: 'Synthwave', play_count: 980000, is_trending: 1, bpm: 122, musical_key: 62, mood: 'synthwave', palette: '["#8b5cf6","#3b82f6","#17153b"]' },
    { id: 'trk-03', title: 'Ultraviolet Echo', artist_id: 'art-nova-pulse', album_id: 'alb-electric-horizon', track_number: 3, duration: 60, genre: 'Synthwave', play_count: 740000, is_trending: 0, bpm: 110, musical_key: 64, mood: 'ambient', palette: '["#8b5cf6","#3b82f6","#17153b"]' },

    // Submerged Lights - Kael Vega
    { id: 'trk-04', title: 'Deep Current', artist_id: 'art-kael-vega', album_id: 'alb-submerged-lights', track_number: 1, duration: 56, genre: 'Deep House', play_count: 1650000, is_trending: 1, bpm: 124, musical_key: 57, mood: 'house', palette: '["#06b6d4","#4f46e5","#0b132b"]' },
    { id: 'trk-05', title: 'Glass Horizon', artist_id: 'art-kael-vega', album_id: 'alb-submerged-lights', track_number: 2, duration: 50, genre: 'Deep House', play_count: 890000, is_trending: 0, bpm: 120, musical_key: 59, mood: 'house', palette: '["#06b6d4","#4f46e5","#0b132b"]' },
    { id: 'trk-06', title: 'Afterglow Berlin', artist_id: 'art-kael-vega', album_id: 'alb-submerged-lights', track_number: 3, duration: 52, genre: 'Deep House', play_count: 1120000, is_trending: 1, bpm: 123, musical_key: 55, mood: 'house', palette: '["#06b6d4","#4f46e5","#0b132b"]' },

    // Paper Lanterns - Luma Skies
    { id: 'trk-07', title: 'Rain on Vinyl', artist_id: 'art-luma-skies', album_id: 'alb-paper-lanterns', track_number: 1, duration: 46, genre: 'Lo-Fi Chill', play_count: 1340000, is_trending: 1, bpm: 82, musical_key: 60, mood: 'lofi', palette: '["#a855f7","#ec4899","#23112e"]' },
    { id: 'trk-08', title: 'Warm Espresso', artist_id: 'art-luma-skies', album_id: 'alb-paper-lanterns', track_number: 2, duration: 44, genre: 'Lo-Fi Chill', play_count: 780000, is_trending: 0, bpm: 78, musical_key: 65, mood: 'lofi', palette: '["#a855f7","#ec4899","#23112e"]' },
    { id: 'trk-09', title: 'Moonlit Desk', artist_id: 'art-luma-skies', album_id: 'alb-paper-lanterns', track_number: 3, duration: 50, genre: 'Lo-Fi Chill', play_count: 640000, is_trending: 0, bpm: 84, musical_key: 67, mood: 'lofi', palette: '["#a855f7","#ec4899","#23112e"]' },

    // Kinetic Bloom - Echo Circuit
    { id: 'trk-10', title: 'Prism Velocity', artist_id: 'art-echo-circuit', album_id: 'alb-kinetic-bloom', track_number: 1, duration: 52, genre: 'Electronic', play_count: 1890000, is_trending: 1, bpm: 128, musical_key: 62, mood: 'electronic', palette: '["#3b82f6","#10b981","#0a192f"]' },
    { id: 'trk-11', title: 'Hyperion', artist_id: 'art-echo-circuit', album_id: 'alb-kinetic-bloom', track_number: 2, duration: 48, genre: 'Electronic', play_count: 1210000, is_trending: 1, bpm: 130, musical_key: 64, mood: 'electronic', palette: '["#3b82f6","#10b981","#0a192f"]' },
    { id: 'trk-12', title: 'Signal Fire', artist_id: 'art-echo-circuit', album_id: 'alb-kinetic-bloom', track_number: 3, duration: 55, genre: 'Electronic', play_count: 910000, is_trending: 0, bpm: 126, musical_key: 60, mood: 'electronic', palette: '["#3b82f6","#10b981","#0a192f"]' },

    // Orbital Drift - Soren Vale
    { id: 'trk-13', title: 'Zero Gravity', artist_id: 'art-soren-vale', album_id: 'alb-orbital-drift', track_number: 1, duration: 64, genre: 'Ambient', play_count: 620000, is_trending: 0, bpm: 70, musical_key: 57, mood: 'ambient', palette: '["#6366f1","#38bdf8","#0f172a"]' },
    { id: 'trk-14', title: 'Solstice Cloud', artist_id: 'art-soren-vale', album_id: 'alb-orbital-drift', track_number: 2, duration: 58, genre: 'Ambient', play_count: 510000, is_trending: 0, bpm: 68, musical_key: 60, mood: 'ambient', palette: '["#6366f1","#38bdf8","#0f172a"]' },
    { id: 'trk-15', title: 'Ether Resonance', artist_id: 'art-soren-vale', album_id: 'alb-orbital-drift', track_number: 3, duration: 62, genre: 'Ambient', play_count: 490000, is_trending: 0, bpm: 72, musical_key: 62, mood: 'ambient', palette: '["#6366f1","#38bdf8","#0f172a"]' },

    // Velvet Frequency - Mira Solis
    { id: 'trk-16', title: 'Golden Hour Groove', artist_id: 'art-mira-solis', album_id: 'alb-velvet-frequency', track_number: 1, duration: 50, genre: 'Neo-Soul', play_count: 1380000, is_trending: 1, bpm: 92, musical_key: 65, mood: 'neosoul', palette: '["#c084fc","#fb7185","#1f122b"]' },
    { id: 'trk-17', title: 'Silk & Static', artist_id: 'art-mira-solis', album_id: 'alb-velvet-frequency', track_number: 2, duration: 47, genre: 'Neo-Soul', play_count: 850000, is_trending: 0, bpm: 88, musical_key: 60, mood: 'neosoul', palette: '["#c084fc","#fb7185","#1f122b"]' },
    { id: 'trk-18', title: 'Lavender Haze', artist_id: 'art-mira-solis', album_id: 'alb-velvet-frequency', track_number: 3, duration: 53, genre: 'Neo-Soul', play_count: 720000, is_trending: 0, bpm: 95, musical_key: 62, mood: 'neosoul', palette: '["#c084fc","#fb7185","#1f122b"]' },

    // Chrome Rain - Neon Monolith
    { id: 'trk-19', title: 'Protocol Nine', artist_id: 'art-neon-monolith', album_id: 'alb-chrome-rain', track_number: 1, duration: 50, genre: 'Cyberpunk', play_count: 1150000, is_trending: 1, bpm: 132, musical_key: 55, mood: 'cyberpunk', palette: '["#7c3aed","#0ea5e9","#090915"]' },
    { id: 'trk-20', title: 'Cybernetic Pulse', artist_id: 'art-neon-monolith', album_id: 'alb-chrome-rain', track_number: 2, duration: 48, genre: 'Cyberpunk', play_count: 930000, is_trending: 0, bpm: 135, musical_key: 57, mood: 'cyberpunk', palette: '["#7c3aed","#0ea5e9","#090915"]' },
    { id: 'trk-21', title: 'Night Market 2099', artist_id: 'art-neon-monolith', album_id: 'alb-chrome-rain', track_number: 3, duration: 54, genre: 'Cyberpunk', play_count: 810000, is_trending: 0, bpm: 128, musical_key: 59, mood: 'cyberpunk', palette: '["#7c3aed","#0ea5e9","#090915"]' },

    // Starlight Static - Aurora Drift
    { id: 'trk-22', title: 'Polaris Summer', artist_id: 'art-aurora-drift', album_id: 'alb-starlight-static', track_number: 1, duration: 49, genre: 'Indie Pop', play_count: 1520000, is_trending: 1, bpm: 114, musical_key: 64, mood: 'indie', palette: '["#38bdf8","#9333ea","#141730"]' },
    { id: 'trk-23', title: 'Satellite Hearts', artist_id: 'art-aurora-drift', album_id: 'alb-starlight-static', track_number: 2, duration: 46, genre: 'Indie Pop', play_count: 960000, is_trending: 0, bpm: 116, musical_key: 67, mood: 'indie', palette: '["#38bdf8","#9333ea","#141730"]' },
    { id: 'trk-24', title: 'Electric Youth', artist_id: 'art-aurora-drift', album_id: 'alb-starlight-static', track_number: 3, duration: 51, genre: 'Indie Pop', play_count: 1080000, is_trending: 1, bpm: 118, musical_key: 60, mood: 'indie', palette: '["#38bdf8","#9333ea","#141730"]' },
  ];

  const insertTrack = db.prepare(
    'INSERT INTO tracks (id, title, artist_id, album_id, track_number, duration, genre, play_count, is_trending, bpm, musical_key, mood, palette) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const t of tracks) {
    insertTrack.run(
      t.id,
      t.title,
      t.artist_id,
      t.album_id,
      t.track_number,
      t.duration,
      t.genre,
      t.play_count,
      t.is_trending,
      t.bpm,
      t.musical_key,
      t.mood,
      t.palette
    );
  }

  const now = new Date().toISOString();

  // Seed curated system playlists
  const curatedPlaylists = [
    {
      id: 'pl-midnight-neon',
      name: 'Midnight Neon',
      description: 'High-contrast synthwave and cyberpunk anthems for late-night drives.',
      palette: JSON.stringify(['#8b5cf6', '#3b82f6', '#0f0c29']),
      tracks: ['trk-01', 'trk-02', 'trk-19', 'trk-20', 'trk-10'],
    },
    {
      id: 'pl-deep-focus',
      name: 'Deep Focus Flow',
      description: 'Warm lo-fi beats and weightless ambient textures to lock in.',
      palette: JSON.stringify(['#6366f1', '#ec4899', '#19142a']),
      tracks: ['trk-07', 'trk-08', 'trk-13', 'trk-14', 'trk-09'],
    },
    {
      id: 'pl-pulse-club',
      name: 'Pulse & Bass',
      description: 'Driving deep house and kinetic electronic cuts with crisp sub-bass.',
      palette: JSON.stringify(['#06b6d4', '#3b82f6', '#081826']),
      tracks: ['trk-04', 'trk-06', 'trk-10', 'trk-11', 'trk-05'],
    },
    {
      id: 'pl-velvet-afterhours',
      name: 'Velvet Afterhours',
      description: 'Silky neo-soul chords and dreamy indie pop for unwinding.',
      palette: JSON.stringify(['#c084fc', '#f472b6', '#1e1029']),
      tracks: ['trk-16', 'trk-17', 'trk-22', 'trk-23', 'trk-18'],
    },
    {
      id: 'pl-sonic-top-hits',
      name: 'SonicWave Top 10',
      description: 'The most-streamed tracks across SonicWave right now.',
      palette: JSON.stringify(['#7c3aed', '#2563eb', '#0b0b1a']),
      tracks: ['trk-10', 'trk-04', 'trk-22', 'trk-01', 'trk-16', 'trk-07'],
    },
  ];

  const insertPlaylist = db.prepare(
    'INSERT INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, NULL, 1, ?, ?)'
  );
  const insertPlaylistTrack = db.prepare(
    'INSERT INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
  );

  for (const pl of curatedPlaylists) {
    insertPlaylist.run(pl.id, pl.name, pl.description, pl.palette, now);
    pl.tracks.forEach((trackId, idx) => {
      insertPlaylistTrack.run(pl.id, trackId, idx, now);
    });
  }

  // Seed a demo user so users can either register fresh or try the demo account
  const demoUserId = 'usr-demo';
  db.prepare(
    'INSERT INTO users (id, name, email, password_hash, avatar_seed, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    demoUserId,
    'Alex Mercer',
    'demo@sonicwave.app',
    hashPassword('sonicwave123'),
    'AM',
    now
  );

  // Seed demo user's liked songs, saved album, followed artist, custom playlist, and recent plays
  const insertLike = db.prepare('INSERT INTO liked_tracks (user_id, track_id, created_at) VALUES (?, ?, ?)');
  ['trk-01', 'trk-04', 'trk-10', 'trk-16', 'trk-22'].forEach((tid) => insertLike.run(demoUserId, tid, now));

  db.prepare('INSERT INTO saved_albums (user_id, album_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'alb-electric-horizon',
    now
  );
  db.prepare('INSERT INTO saved_albums (user_id, album_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'alb-kinetic-bloom',
    now
  );

  db.prepare('INSERT INTO followed_artists (user_id, artist_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'art-nova-pulse',
    now
  );
  db.prepare('INSERT INTO followed_artists (user_id, artist_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'art-echo-circuit',
    now
  );

  const demoPlId = 'pl-demo-night-drive';
  db.prepare(
    'INSERT INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
  ).run(
    demoPlId,
    'Late Night Coding',
    'My personal mix for shipping clean code after midnight.',
    demoUserId,
    JSON.stringify(['#8b5cf6', '#06b6d4', '#101426']),
    now
  );
  ['trk-01', 'trk-07', 'trk-10', 'trk-19'].forEach((tid, idx) => {
    insertPlaylistTrack.run(demoPlId, tid, idx, now);
  });

  const insertHistory = db.prepare('INSERT INTO play_history (user_id, track_id, played_at) VALUES (?, ?, ?)');
  ['trk-10', 'trk-01', 'trk-04', 'trk-22', 'trk-16', 'trk-07'].forEach((tid) => {
    insertHistory.run(demoUserId, tid, now);
  });
}

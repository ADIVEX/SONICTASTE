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
  // Remove any 30-second preview clips and legacy non-Indian demo seed rows
  db.prepare("DELETE FROM tracks WHERE duration <= 35 OR id LIKE 'it-trk-%' OR id LIKE 'trk-%'").run();
  db.prepare("DELETE FROM saved_albums WHERE album_id LIKE 'alb-%'").run();
  db.prepare("DELETE FROM followed_artists WHERE artist_id LIKE 'art-%'").run();
  db.prepare("DELETE FROM albums WHERE id LIKE 'alb-%'").run();
  db.prepare("DELETE FROM artists WHERE id LIKE 'art-%' AND id NOT IN (SELECT artist_id FROM tracks) AND id NOT IN (SELECT artist_id FROM albums)").run();
  db.prepare("DELETE FROM playlists WHERE is_system = 1 AND id NOT LIKE 'in-pl-%'").run();
  seedIndianCatalog(db);
  const existingUser = db.prepare("SELECT COUNT(*) as count FROM users WHERE id = 'usr-demo'").get() as { count: number };
  if (existingUser.count > 0) return;

  const now = new Date().toISOString();
  const demoUserId = 'usr-demo';
  db.prepare(
    'INSERT OR IGNORE INTO users (id, name, email, password_hash, avatar_seed, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    demoUserId,
    'Aarav Sharma',
    'demo@sonicwave.app',
    hashPassword('sonicwave123'),
    'AS',
    now
  );

  const insertLike = db.prepare('INSERT OR IGNORE INTO liked_tracks (user_id, track_id, created_at) VALUES (?, ?, ?)');
  ['in-trk-01', 'in-trk-11', 'in-trk-14', 'in-trk-19'].forEach((tid) => insertLike.run(demoUserId, tid, now));

  db.prepare('INSERT OR IGNORE INTO saved_albums (user_id, album_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'in-alb-arijit-soul',
    now
  );
  db.prepare('INSERT OR IGNORE INTO saved_albums (user_id, album_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'in-alb-punjabi-wave',
    now
  );

  db.prepare('INSERT OR IGNORE INTO followed_artists (user_id, artist_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'in-art-arijit',
    now
  );
  db.prepare('INSERT OR IGNORE INTO followed_artists (user_id, artist_id, created_at) VALUES (?, ?, ?)').run(
    demoUserId,
    'in-art-diljit',
    now
  );

  const demoPlId = 'pl-demo-indian-vibes';
  db.prepare(
    'INSERT OR IGNORE INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
  ).run(
    demoPlId,
    'Late Night Bollywood & Indie',
    'My personal mix of soulful Hindi, Punjabi, and Indie India tracks.',
    demoUserId,
    JSON.stringify(['#8b5cf6', '#ec4899', '#1a102b']),
    now
  );
  const insertPlaylistTrack = db.prepare(
    'INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
  );
  ['in-trk-01', 'in-trk-19', 'in-trk-13', 'in-trk-20'].forEach((tid, idx) => {
    insertPlaylistTrack.run(demoPlId, tid, idx, now);
  });

  const insertHistory = db.prepare('INSERT INTO play_history (user_id, track_id, played_at) VALUES (?, ?, ?)');
  ['in-trk-01', 'in-trk-11', 'in-trk-14', 'in-trk-19', 'in-trk-04', 'in-trk-16'].forEach((tid) => {
    insertHistory.run(demoUserId, tid, now);
  });
}

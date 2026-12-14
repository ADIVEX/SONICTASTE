import { db } from './db.ts';
import { normalizeText, phoneticKey, splitArtistCredits } from './searchEngine.ts';

const syncCache = new Map<string, number>();
const SYNC_TTL_MS = 1000 * 60 * 10; // 10 minutes

const PALETTES = [
  '["#8b5cf6","#3b82f6","#17153b"]',
  '["#06b6d4","#4f46e5","#0b132b"]',
  '["#a855f7","#ec4899","#23112e"]',
  '["#3b82f6","#10b981","#0a192f"]',
];

export function registerArtistAlias(artistId: string, alias: string) {
  const norm = normalizeText(alias);
  if (!norm || norm.length < 2) return;
  db.prepare(
    'INSERT OR IGNORE INTO artist_aliases (artist_id, alias, normalized_alias) VALUES (?, ?, ?)'
  ).run(artistId, alias.trim(), norm);
}

export function findOrCreateCanonicalArtist(
  rawName: string,
  opts: {
    genre?: string;
    bio?: string;
    artworkUrl?: string | null;
    externalProvider?: string;
    externalId?: string;
    language?: string;
    listeners?: number;
  } = {}
): string {
  const cleanName = rawName.trim();
  const norm = normalizeText(cleanName);
  const phon = phoneticKey(cleanName);

  // 1. Match by external provider + ID
  if (opts.externalProvider && opts.externalId) {
    const byExt = db
      .prepare('SELECT id FROM artists WHERE external_provider = ? AND external_id = ?')
      .get(opts.externalProvider, opts.externalId) as { id: string } | undefined;
    if (byExt) {
      if (opts.artworkUrl) {
        db.prepare('UPDATE artists SET artwork_url = COALESCE(artwork_url, ?) WHERE id = ?').run(
          opts.artworkUrl,
          byExt.id
        );
      }
      registerArtistAlias(byExt.id, cleanName);
      return byExt.id;
    }
  }

  // 2. Match by normalized alias or canonical_key
  const byAlias = db
    .prepare('SELECT artist_id FROM artist_aliases WHERE normalized_alias = ?')
    .get(norm) as { artist_id: string } | undefined;
  if (byAlias) {
    if (opts.artworkUrl) {
      db.prepare('UPDATE artists SET artwork_url = COALESCE(artwork_url, ?) WHERE id = ?').run(
        opts.artworkUrl,
        byAlias.artist_id
      );
    }
    return byAlias.artist_id;
  }

  // 3. Match by exact normalized name or phonetic key across existing artists
  const existingArtists = db
    .prepare('SELECT id, name, canonical_key FROM artists')
    .all() as { id: string; name: string; canonical_key: string | null }[];

  for (const ea of existingArtists) {
    if (normalizeText(ea.name) === norm || (phon.length >= 4 && phoneticKey(ea.name) === phon)) {
      if (opts.artworkUrl) {
        db.prepare('UPDATE artists SET artwork_url = COALESCE(artwork_url, ?) WHERE id = ?').run(
          opts.artworkUrl,
          ea.id
        );
      }
      registerArtistAlias(ea.id, cleanName);
      return ea.id;
    }
  }

  // 4. Create new canonical artist
  const slug = norm.replace(/\s+/g, '-').slice(0, 24) || 'artist';
  const id = opts.externalId
    ? `${opts.externalProvider || 'ext'}-art-${opts.externalId}`
    : `art-${slug}-${Math.random().toString(36).slice(2, 6)}`;
  const palette = PALETTES[cleanName.length % PALETTES.length];

  db.prepare(
    `INSERT OR IGNORE INTO artists
      (id, name, genre, bio, monthly_listeners, verified, palette, artwork_url, canonical_key, external_provider, external_id, language)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    cleanName,
    opts.genre || 'Indian Music',
    opts.bio || `${cleanName} — streaming on SonicWave.`,
    opts.listeners || 1200000,
    palette,
    opts.artworkUrl || null,
    phon || norm,
    opts.externalProvider || null,
    opts.externalId || null,
    opts.language || 'Hindi'
  );

  registerArtistAlias(id, cleanName);
  return id;
}

function upsertItunesTrackItem(item: any, overrideArtistId?: string) {
  if (!item.trackId || !item.trackName || !item.artistName) return;

  const credits = splitArtistCredits(item.artistName);
  const primaryArtistId =
    overrideArtistId ||
    findOrCreateCanonicalArtist(credits.primary, {
      genre: item.primaryGenreName || 'Indian Music',
      artworkUrl: typeof item.artworkUrl100 === 'string'
        ? item.artworkUrl100.replace(/^http:\/\//i, 'https://').replace('100x100bb', '600x600bb')
        : null,
    });

  // Register any spelling alias if primary name matches
  if (overrideArtistId && credits.primary) {
    registerArtistAlias(overrideArtistId, credits.primary);
  }

  const artwork = typeof item.artworkUrl100 === 'string'
    ? item.artworkUrl100.replace(/^http:\/\//i, 'https://').replace('100x100bb', '600x600bb')
    : null;
  const previewAudio = typeof item.previewUrl === 'string'
    ? item.previewUrl.replace(/^http:\/\//i, 'https://')
    : null;
  const palette = PALETTES[Number(item.trackId) % PALETTES.length];
  const genre = item.primaryGenreName || 'Pop';
  const releaseDate = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 10) : '2024-01-01';
  const releaseYear = Number(releaseDate.slice(0, 4)) || 2024;
  const durationSec = Math.max(15, Math.round((item.trackTimeMillis || 30000) / 1000));
  const albumId = `it-alb-${item.collectionId || item.trackId}`;
  const albumTitle = item.collectionName || item.trackName;
  const albumType =
    (item.trackCount && item.trackCount <= 3) || /single|ep/i.test(albumTitle)
      ? 'Single'
      : 'Album';

  db.prepare(
    `INSERT INTO albums (id, title, artist_id, release_year, release_date, genre, is_new_release, is_featured, palette, artwork_url, external_provider, external_id, album_type)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'itunes', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       artwork_url = COALESCE(excluded.artwork_url, albums.artwork_url),
       album_type = COALESCE(excluded.album_type, albums.album_type)`
  ).run(
    albumId,
    albumTitle,
    primaryArtistId,
    releaseYear,
    releaseDate,
    genre,
    releaseYear >= 2025 ? 1 : 0,
    palette,
    artwork,
    String(item.collectionId || item.trackId),
    albumType
  );

  const trackId = `it-trk-${item.trackId}`;
  db.prepare(
    `INSERT INTO tracks (id, title, artist_id, album_id, track_number, duration, genre, play_count, is_trending, bpm, musical_key, mood, palette, artwork_url, external_audio_url, external_provider, external_id, release_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 120, 60, 'electronic', ?, ?, ?, 'itunes', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       artwork_url = COALESCE(excluded.artwork_url, tracks.artwork_url),
       external_audio_url = COALESCE(excluded.external_audio_url, tracks.external_audio_url)`
  ).run(
    trackId,
    item.trackName,
    primaryArtistId,
    albumId,
    item.trackNumber || 1,
    Math.min(durationSec, 30),
    genre,
    300000 + ((Number(item.trackId) || 100) % 900000),
    palette,
    artwork,
    previewAudio,
    String(item.trackId),
    releaseDate
  );

  // Link primary & featured artists in track_artists
  const insertLink = db.prepare(
    'INSERT OR IGNORE INTO track_artists (track_id, artist_id, role) VALUES (?, ?, ?)'
  );
  insertLink.run(trackId, primaryArtistId, 'primary');
  for (let i = 0; i < credits.all.length; i++) {
    const creditName = credits.all[i];
    const role = i === 0 ? 'primary' : 'featured';
    const creditArtistId =
      i === 0
        ? primaryArtistId
        : findOrCreateCanonicalArtist(creditName, { genre });
    insertLink.run(trackId, creditArtistId, role);
  }
}

export async function syncCatalogueForQuery(term: string): Promise<void> {
  const clean = term.trim();
  if (clean.length < 2) return;
  const cacheKey = phoneticKey(clean) || normalizeText(clean);
  const lastSync = syncCache.get(cacheKey);
  if (lastSync && Date.now() - lastSync < SYNC_TTL_MS) {
    return;
  }
  syncCache.set(cacheKey, Date.now());

  const tasks: Promise<void>[] = [];

  // 1. iTunes India Artist Discovery + Complete Discography Lookup
  tasks.push(
    (async () => {
      try {
        const artistResp = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&entity=musicArtist&country=IN&limit=5`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (artistResp.ok) {
          const artistJson = (await artistResp.json()) as { results?: any[] };
          const topArtists = (artistJson.results || []).slice(0, 2);
          for (const a of topArtists) {
            if (!a.artistId || !a.artistName) continue;
            const canonicalId = findOrCreateCanonicalArtist(a.artistName, {
              genre: a.primaryGenreName || 'Indian Music',
              externalProvider: 'itunes',
              externalId: String(a.artistId),
            });
            // Register query term as alias if phonetically close
            if (phoneticKey(clean) === phoneticKey(a.artistName)) {
              registerArtistAlias(canonicalId, clean);
            }

            // Fetch complete song catalogue (up to 100 songs) & albums (up to 50)
            const [songsResp, albumsResp] = await Promise.all([
              fetch(
                `https://itunes.apple.com/lookup?id=${a.artistId}&entity=song&country=IN&limit=100`,
                { signal: AbortSignal.timeout(5000) }
              ).catch(() => null),
              fetch(
                `https://itunes.apple.com/lookup?id=${a.artistId}&entity=album&country=IN&limit=50`,
                { signal: AbortSignal.timeout(5000) }
              ).catch(() => null),
            ]);

            if (albumsResp && albumsResp.ok) {
              const albJson = (await albumsResp.json()) as { results?: any[] };
              for (const col of albJson.results || []) {
                if (col.wrapperType !== 'collection' || !col.collectionId) continue;
                const art = typeof col.artworkUrl100 === 'string'
                  ? col.artworkUrl100.replace(/^http:\/\//i, 'https://').replace('100x100bb', '600x600bb')
                  : null;
                if (art) {
                  db.prepare('UPDATE artists SET artwork_url = COALESCE(artwork_url, ?) WHERE id = ?').run(
                    art,
                    canonicalId
                  );
                }
              }
            }

            if (songsResp && songsResp.ok) {
              const songJson = (await songsResp.json()) as { results?: any[] };
              for (const item of songJson.results || []) {
                if (item.wrapperType !== 'track') continue;
                const credits = splitArtistCredits(item.artistName || a.artistName);
                const isMainArtist =
                  normalizeText(credits.primary) === normalizeText(a.artistName) ||
                  phoneticKey(credits.primary) === phoneticKey(a.artistName);
                upsertItunesTrackItem(item, isMainArtist ? canonicalId : undefined);
              }
            }
          }
        }
      } catch {
        // ignore timeout
      }
    })()
  );

  // 2. iTunes India Direct Song Search (catches collaborations & song titles)
  tasks.push(
    (async () => {
      try {
        const resp = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&media=music&entity=song&country=IN&limit=50`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (!resp.ok) return;
        const json = (await resp.json()) as { results?: any[] };
        for (const item of json.results || []) {
          upsertItunesTrackItem(item);
        }
      } catch {
        // ignore timeout
      }
    })()
  );

  // 3. Audius Open Streaming Search (full-length tracks)
  tasks.push(
    (async () => {
      try {
        const resp = await fetch(
          `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(clean)}&app_name=SonicWave`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (!resp.ok) return;
        const json = (await resp.json()) as { data?: any[] };
        for (const tr of (json.data || []).slice(0, 20)) {
          if (!tr.id || !tr.title || !tr.user?.name) continue;
          const duration = Math.round(tr.duration || 0);
          if (duration <= 35) continue;
          const art = tr.artwork?.['480x480'] || tr.artwork?.['150x150'] || null;
          const artistId = findOrCreateCanonicalArtist(tr.user.name, {
            genre: tr.genre || 'Electronic',
            bio: tr.user.bio || `${tr.user.name} on SonicWave`,
            artworkUrl: art,
            externalProvider: 'audius',
            externalId: String(tr.user.id || tr.user.handle),
            listeners: 100000 + (Number(tr.user.follower_count) || 50000),
          });
          const albumId = `au-alb-${tr.id}`;
          const trackId = `au-trk-${tr.id}`;
          const streamUrl =
            tr.stream?.url ||
            `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(tr.id)}/stream?app_name=SonicWave`;
          const palette = PALETTES[0];

          db.prepare(
            `INSERT INTO albums (id, title, artist_id, release_year, release_date, genre, is_new_release, is_featured, palette, artwork_url, external_provider, external_id, album_type)
             VALUES (?, ?, ?, 2025, '2025-01-01', ?, 1, 0, ?, ?, 'audius', ?, 'Single')
             ON CONFLICT(id) DO UPDATE SET artwork_url = COALESCE(excluded.artwork_url, albums.artwork_url)`
          ).run(albumId, tr.title, artistId, tr.genre || 'Electronic', palette, art, String(tr.id));

          db.prepare(
            `INSERT INTO tracks (id, title, artist_id, album_id, track_number, duration, genre, play_count, is_trending, bpm, musical_key, mood, palette, artwork_url, external_audio_url, external_provider, external_id)
             VALUES (?, ?, ?, ?, 1, ?, ?, ?, 0, 120, 60, 'electronic', ?, ?, ?, 'audius', ?)
             ON CONFLICT(id) DO UPDATE SET
               artwork_url = COALESCE(excluded.artwork_url, tracks.artwork_url),
               external_audio_url = COALESCE(excluded.external_audio_url, tracks.external_audio_url)`
          ).run(
            trackId,
            tr.title,
            artistId,
            albumId,
            duration,
            tr.genre || 'Electronic',
            1000000 + (Number(tr.play_count) || 100000),
            palette,
            art,
            streamUrl,
            String(tr.id)
          );

          db.prepare(
            'INSERT OR IGNORE INTO track_artists (track_id, artist_id, role) VALUES (?, ?, ?)'
          ).run(trackId, artistId, 'primary');

          // Upgrade any matching 30s iTunes preview for the same song & artist to full-length Audius stream
          db.prepare(
            `UPDATE tracks
             SET external_audio_url = ?, duration = ?, external_provider = 'audius'
             WHERE artist_id = ? AND LOWER(title) = LOWER(?) AND duration <= 35`
          ).run(streamUrl, duration, artistId, tr.title);
        }
      } catch {
        // ignore timeout
      }
    })()
  );

  await Promise.all(tasks);
}

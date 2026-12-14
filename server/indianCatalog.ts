import type { DatabaseSync } from 'node:sqlite';

export function seedIndianCatalog(db: DatabaseSync) {
  const migrations = [
    "ALTER TABLE artists ADD COLUMN language TEXT DEFAULT 'Hindi'",
    "ALTER TABLE albums ADD COLUMN language TEXT DEFAULT 'Hindi'",
    "ALTER TABLE tracks ADD COLUMN language TEXT DEFAULT 'Hindi'",
    "ALTER TABLE tracks ADD COLUMN era TEXT DEFAULT 'Latest'",
    "ALTER TABLE tracks ADD COLUMN category TEXT DEFAULT 'Bollywood'",
    "ALTER TABLE tracks ADD COLUMN mood_tags TEXT DEFAULT 'Love,Happiness'",
    'ALTER TABLE tracks ADD COLUMN is_viral INTEGER DEFAULT 0',
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }

  const existing = db
    .prepare("SELECT COUNT(*) as count FROM artists WHERE id = 'in-art-arijit'")
    .get() as { count: number };
  if (existing.count > 0) return;

  const artists = [
    { id: 'in-art-arijit', name: 'Arijit Singh', genre: 'Bollywood Romantic', language: 'Hindi', bio: 'India’s most-streamed playback voice blending soulful heartbreak, romance, and acoustic warmth.', listeners: 42500000, palette: '["#8b5cf6","#ec4899","#1a102b"]' },
    { id: 'in-art-shreya', name: 'Shreya Ghoshal', genre: 'Bollywood Melody', language: 'Hindi', bio: 'National Award-winning vocalist celebrated across Hindi, Bengali, Tamil, Telugu, and Malayalam cinema.', listeners: 31200000, palette: '["#a855f7","#3b82f6","#16112e"]' },
    { id: 'in-art-sonu', name: 'Sonu Nigam', genre: '90s & 2000s Bollywood', language: 'Hindi', bio: 'Iconic playback legend defining 90s and 2000s Bollywood romance and evergreen classics.', listeners: 24800000, palette: '["#6366f1","#0ea5e9","#0f172a"]' },
    { id: 'in-art-kishore', name: 'Kishore Kumar', genre: 'Evergreen Classics', language: 'Hindi', bio: 'Timeless Golden Era legend behind India’s most joyful, nostalgic, and soulful classics.', listeners: 22900000, palette: '["#f59e0b","#7c3aed","#1f1426"]' },
    { id: 'in-art-lata', name: 'Lata Mangeshkar', genre: 'Evergreen Classics', language: 'Hindi', bio: 'The Nightingale of India whose unmatched voice spans decades of cinema and devotion.', listeners: 25400000, palette: '["#ec4899","#8b5cf6","#1e1024"]' },
    { id: 'in-art-rafi', name: 'Mohammed Rafi', genre: 'Evergreen Classics', language: 'Hindi', bio: 'Versatile Golden Era maestro of romantic ballads, qawwalis, and uplifting anthems.', listeners: 19800000, palette: '["#3b82f6","#8b5cf6","#111428"]' },
    { id: 'in-art-rahman', name: 'A.R. Rahman', genre: 'Soundtrack & Sufi', language: 'Tamil', bio: 'Oscar-winning composer uniting Carnatic, Sufi, electronic, and orchestral brilliance.', listeners: 38900000, palette: '["#06b6d4","#8b5cf6","#0c1829"]' },
    { id: 'in-art-pritam', name: 'Pritam', genre: 'Bollywood Hits', language: 'Hindi', bio: 'Hitmaking Bollywood composer behind modern romantic anthems, road-trip bangers, and party hits.', listeners: 35600000, palette: '["#7c3aed","#2563eb","#101329"]' },
    { id: 'in-art-vishal-shekhar', name: 'Vishal-Shekhar', genre: 'Bollywood Party', language: 'Hindi', bio: 'High-energy duo delivering chart-topping dance, remix, and feel-good Bollywood hits.', listeners: 26700000, palette: '["#3b82f6","#ec4899","#1a1026"]' },
    { id: 'in-art-diljit', name: 'Diljit Dosanjh', genre: 'Punjabi Pop', language: 'Punjabi', bio: 'Global Punjabi superstar bringing Bhangra, hip-hop, and infectious road-trip energy worldwide.', listeners: 29400000, palette: '["#8b5cf6","#06b6d4","#0f182a"]' },
    { id: 'in-art-sidhu', name: 'Sidhu Moose Wala', genre: 'Punjabi Hip-Hop', language: 'Punjabi', bio: 'Trailblazing Punjabi lyricist and powerhouse voice of modern Punjabi hip-hop and folk-rap.', listeners: 23100000, palette: '["#6366f1","#ef4444","#14101f"]' },
    { id: 'in-art-ap', name: 'AP Dhillon', genre: 'Punjabi R&B', language: 'Punjabi', bio: 'Genre-bending Punjabi-Canadian hitmaker behind viral late-night synth and R&B grooves.', listeners: 27800000, palette: '["#7c3aed","#38bdf8","#0e1226"]' },
    { id: 'in-art-anirudh', name: 'Anirudh Ravichander', genre: 'South Indian Trending', language: 'Tamil', bio: 'Mass-anthem composer powering Tamil and Telugu chartbusters with electrifying beats.', listeners: 28500000, palette: '["#0ea5e9","#8b5cf6","#0d1326"]' },
    { id: 'in-art-dsp', name: 'Devi Sri Prasad', genre: 'Telugu Hits', language: 'Telugu', bio: 'Rockstar composer crafting vibrant Telugu dance numbers and heartfelt melodies.', listeners: 18400000, palette: '["#a855f7","#f59e0b","#1c1224"]' },
    { id: 'in-art-vineeth', name: 'Vineeth Sreenivasan', genre: 'Malayalam Melody', language: 'Malayalam', bio: 'Beloved Malayalam singer-filmmaker known for warm, breezy, nostalgic melodies.', listeners: 8900000, palette: '["#10b981","#3b82f6","#0c1b24"]' },
    { id: 'in-art-vijay-prakash', name: 'Vijay Prakash', genre: 'Kannada & Classical', language: 'Kannada', bio: 'Powerhouse Kannada and pan-Indian vocalist blending folk, film, and classical mastery.', listeners: 11200000, palette: '["#6366f1","#14b8a6","#0f1926"]' },
    { id: 'in-art-prateek', name: 'Prateek Kuhad', genre: 'Hindi Indie', language: 'Hindi', bio: 'Intimate acoustic storyteller at the forefront of India’s independent singer-songwriter wave.', listeners: 9400000, palette: '["#a855f7","#6366f1","#141226"]' },
    { id: 'in-art-local-train', name: 'The Local Train', genre: 'Hindi Indie Rock', language: 'Hindi', bio: 'Cult Hindi indie rock band known for raw guitars, poetic lyrics, and late-night anthems.', listeners: 7600000, palette: '["#3b82f6","#8b5cf6","#101224"]' },
    { id: 'in-art-nusrat', name: 'Nusrat Fateh Ali Khan', genre: 'Qawwali & Sufi', language: 'Hindi', bio: 'Shahenshah-e-Qawwali whose transcendent Sufi vocals inspire devotion across generations.', listeners: 15300000, palette: '["#9333ea","#f59e0b","#1c1024"]' },
    { id: 'in-art-jagjit', name: 'Jagjit Singh', genre: 'Ghazals', language: 'Hindi', bio: 'The Ghazal King whose velvety baritone brings timeless poetry, rain, and nostalgia to life.', listeners: 14100000, palette: '["#6366f1","#ec4899","#191124"]' },
    { id: 'in-art-anupam', name: 'Anupam Roy', genre: 'Bengali Indie & Film', language: 'Bengali', bio: 'Celebrated Bengali singer-songwriter crafting poetic urban folk and soulful film ballads.', listeners: 7800000, palette: '["#06b6d4","#6366f1","#0e1726"]' },
    { id: 'in-art-ajay-atul', name: 'Ajay-Atul', genre: 'Marathi & Folk', language: 'Marathi', bio: 'Powerhouse Marathi composer duo fusing grand orchestral arrangements with traditional folk.', listeners: 13600000, palette: '["#f97316","#8b5cf6","#1c1222"]' },
    { id: 'in-art-pawan', name: 'Pawan Singh', genre: 'Bhojpuri Hits', language: 'Bhojpuri', bio: 'Chart-topping Bhojpuri playback star known for high-energy folk-pop and festive anthems.', listeners: 16200000, palette: '["#ec4899","#3b82f6","#1a1026"]' },
    { id: 'in-art-aditya-gadhvi', name: 'Aditya Gadhvi', genre: 'Gujarati Folk & Garba', language: 'Gujarati', bio: 'Voice of modern Gujarati folk, Garba rhythms, and viral cultural anthems.', listeners: 9100000, palette: '["#a855f7","#f59e0b","#1c1324"]' },
    { id: 'in-art-humane', name: 'Humane Sagar', genre: 'Odia Melody', language: 'Odia', bio: 'Popular Odia playback singer celebrated for romantic melodies and devotional tracks.', listeners: 4800000, palette: '["#3b82f6","#10b981","#0c1926"]' },
    { id: 'in-art-zubeen', name: 'Zubeen Garg', genre: 'Assamese & Folk', language: 'Assamese', bio: 'Iconic Assamese musician blending North-East folk, rock, and soulful melodies.', listeners: 8400000, palette: '["#06b6d4","#8b5cf6","#0e1629"]' },
    { id: 'in-art-kaushiki', name: 'Kaushiki Chakraborty', genre: 'Hindustani Classical', language: 'Hindi', bio: 'Renowned Hindustani classical vocalist carrying forward the Patiala gharana tradition.', listeners: 3200000, palette: '["#7c3aed","#f59e0b","#181024"]' },
    { id: 'in-art-bombay-jayashri', name: 'Bombay Jayashri', genre: 'Carnatic Classical', language: 'Tamil', bio: 'Grammy-nominated Carnatic vocalist revered for serene ragas and devotional compositions.', listeners: 4100000, palette: '["#0ea5e9","#6366f1","#0d1526"]' },
  ];

  const insertArtist = db.prepare(
    'INSERT OR IGNORE INTO artists (id, name, genre, bio, monthly_listeners, verified, palette, language) VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
  );
  for (const a of artists) {
    insertArtist.run(a.id, a.name, a.genre, a.bio, a.listeners, a.palette, a.language);
  }

  const albums = [
    { id: 'in-alb-arijit-soul', title: 'Soulful Echoes', artist: 'in-art-arijit', year: 2026, date: '2026-11-10', genre: 'Bollywood Romantic', isNew: 1, isFeat: 1, palette: '["#8b5cf6","#ec4899","#1a102b"]', lang: 'Hindi' },
    { id: 'in-alb-pritam-drive', title: 'Highway Bollywood', artist: 'in-art-pritam', year: 2026, date: '2026-12-02', genre: 'Bollywood Hits', isNew: 1, isFeat: 1, palette: '["#7c3aed","#2563eb","#101329"]', lang: 'Hindi' },
    { id: 'in-alb-punjabi-wave', title: 'Chandigarh Nights', artist: 'in-art-diljit', year: 2026, date: '2026-11-24', genre: 'Punjabi Pop', isNew: 1, isFeat: 1, palette: '["#8b5cf6","#06b6d4","#0f182a"]', lang: 'Punjabi' },
    { id: 'in-alb-ap-midnight', title: 'Late Night Brown', artist: 'in-art-ap', year: 2025, date: '2025-10-15', genre: 'Punjabi R&B', isNew: 0, isFeat: 1, palette: '["#7c3aed","#38bdf8","#0e1226"]', lang: 'Punjabi' },
    { id: 'in-alb-90s-gold', title: '90s Love Tapes', artist: 'in-art-sonu', year: 1998, date: '1998-08-14', genre: '90s Bollywood', isNew: 0, isFeat: 1, palette: '["#6366f1","#0ea5e9","#0f172a"]', lang: 'Hindi' },
    { id: 'in-alb-golden-era', title: 'Evergreen Gold', artist: 'in-art-kishore', year: 1978, date: '1978-05-01', genre: 'Evergreen Classics', isNew: 0, isFeat: 1, palette: '["#f59e0b","#7c3aed","#1f1426"]', lang: 'Hindi' },
    { id: 'in-alb-south-pulse', title: 'Chennai Bassline', artist: 'in-art-anirudh', year: 2026, date: '2026-11-28', genre: 'South Indian Trending', isNew: 1, isFeat: 1, palette: '["#0ea5e9","#8b5cf6","#0d1326"]', lang: 'Tamil' },
    { id: 'in-alb-telugu-heart', title: 'Deccan Melodies', artist: 'in-art-dsp', year: 2026, date: '2026-10-12', genre: 'Telugu Hits', isNew: 1, isFeat: 0, palette: '["#a855f7","#f59e0b","#1c1224"]', lang: 'Telugu' },
    { id: 'in-alb-indie-india', title: 'Monsoon Letters', artist: 'in-art-prateek', year: 2025, date: '2025-07-19', genre: 'Hindi Indie', isNew: 0, isFeat: 1, palette: '["#a855f7","#6366f1","#141226"]', lang: 'Hindi' },
    { id: 'in-alb-sufi-divine', title: 'Sacred Resonance', artist: 'in-art-nusrat', year: 1995, date: '1995-03-11', genre: 'Qawwali & Sufi', isNew: 0, isFeat: 1, palette: '["#9333ea","#f59e0b","#1c1024"]', lang: 'Hindi' },
    { id: 'in-alb-regional-roots', title: 'Colors of India', artist: 'in-art-ajay-atul', year: 2025, date: '2025-11-04', genre: 'Regional Folk', isNew: 0, isFeat: 1, palette: '["#f97316","#8b5cf6","#1c1222"]', lang: 'Marathi' },
  ];

  const insertAlbum = db.prepare(
    'INSERT OR IGNORE INTO albums (id, title, artist_id, release_year, release_date, genre, is_new_release, is_featured, palette, language) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const al of albums) {
    insertAlbum.run(al.id, al.title, al.artist, al.year, al.date, al.genre, al.isNew, al.isFeat, al.palette, al.lang);
  }

  const tracks = [
    // Bollywood & Hindi
    { id: 'in-trk-01', title: 'Kesariya Ishq', artist: 'in-art-arijit', album: 'in-alb-arijit-soul', num: 1, dur: 248, genre: 'Bollywood Romantic', plays: 18500000, trending: 1, bpm: 94, key: 62, mood: 'neosoul', palette: '["#8b5cf6","#ec4899","#1a102b"]', lang: 'Hindi', era: 'Latest', cat: 'Romantic', moods: 'Love,Happiness,Road Trip', viral: 1 },
    { id: 'in-trk-02', title: 'Channa Mereya (Acoustic)', artist: 'in-art-arijit', album: 'in-alb-arijit-soul', num: 2, dur: 274, genre: 'Bollywood Sad', plays: 22400000, trending: 1, bpm: 82, key: 60, mood: 'lofi', palette: '["#8b5cf6","#ec4899","#1a102b"]', lang: 'Hindi', era: 'Latest', cat: 'Sad', moods: 'Heartbreak,Rainy Day,Late Night Vibes', viral: 1 },
    { id: 'in-trk-03', title: 'Teri Ore (Velvet Mix)', artist: 'in-art-shreya', album: 'in-alb-arijit-soul', num: 3, dur: 235, genre: 'Bollywood Romantic', plays: 14200000, trending: 1, bpm: 90, key: 65, mood: 'neosoul', palette: '["#a855f7","#3b82f6","#16112e"]', lang: 'Hindi', era: '2000s', cat: 'Romantic', moods: 'Love,Nostalgia,Rainy Day', viral: 0 },
    { id: 'in-trk-04', title: 'Safar Highway', artist: 'in-art-pritam', album: 'in-alb-pritam-drive', num: 1, dur: 218, genre: 'Bollywood Hits', plays: 16900000, trending: 1, bpm: 118, key: 64, mood: 'indie', palette: '["#7c3aed","#2563eb","#101329"]', lang: 'Hindi', era: 'Latest', cat: 'Latest Bollywood', moods: 'Road Trip,Happiness,Motivation', viral: 1 },
    { id: 'in-trk-05', title: 'Badtameez Club Remix', artist: 'in-art-vishal-shekhar', album: 'in-alb-pritam-drive', num: 2, dur: 210, genre: 'Bollywood Remix', plays: 15800000, trending: 1, bpm: 128, key: 62, mood: 'house', palette: '["#3b82f6","#ec4899","#1a1026"]', lang: 'Hindi', era: 'Latest', cat: 'Party', moods: 'Celebration,Happiness,Workout', viral: 1 },
    { id: 'in-trk-06', title: 'Kal Ho Naa Ho (90s/00s Classic)', artist: 'in-art-sonu', album: 'in-alb-90s-gold', num: 1, dur: 295, genre: '2000s Nostalgia', plays: 21000000, trending: 0, bpm: 86, key: 60, mood: 'ambient', palette: '["#6366f1","#0ea5e9","#0f172a"]', lang: 'Hindi', era: '2000s', cat: 'Evergreen Classics', moods: 'Nostalgia,Heartbreak,Love', viral: 0 },
    { id: 'in-trk-07', title: 'Sandese Aate Hain (90s Tape)', artist: 'in-art-sonu', album: 'in-alb-90s-gold', num: 2, dur: 280, genre: '90s Bollywood', plays: 17500000, trending: 0, bpm: 84, key: 59, mood: 'neosoul', palette: '["#6366f1","#0ea5e9","#0f172a"]', lang: 'Hindi', era: '90s', cat: '90s Classics', moods: 'Nostalgia,Spiritual,Love', viral: 0 },
    { id: 'in-trk-08', title: 'Mere Sapno Ki Rani', artist: 'in-art-kishore', album: 'in-alb-golden-era', num: 1, dur: 245, genre: 'Evergreen Classics', plays: 19200000, trending: 0, bpm: 108, key: 62, mood: 'indie', palette: '["#f59e0b","#7c3aed","#1f1426"]', lang: 'Hindi', era: 'Evergreen', cat: 'Evergreen Classics', moods: 'Happiness,Nostalgia,Road Trip', viral: 0 },
    { id: 'in-trk-09', title: 'Lag Jaa Gale (Golden)', artist: 'in-art-lata', album: 'in-alb-golden-era', num: 2, dur: 256, genre: 'Evergreen Classics', plays: 20400000, trending: 0, bpm: 74, key: 60, mood: 'ambient', palette: '["#ec4899","#8b5cf6","#1e1024"]', lang: 'Hindi', era: 'Evergreen', cat: 'Evergreen Classics', moods: 'Love,Nostalgia,Late Night Vibes,Rainy Day', viral: 0 },
    { id: 'in-trk-10', title: 'Gulabi Aankhen (Classic)', artist: 'in-art-rafi', album: 'in-alb-golden-era', num: 3, dur: 224, genre: 'Evergreen Classics', plays: 16800000, trending: 0, bpm: 112, key: 64, mood: 'neosoul', palette: '["#3b82f6","#8b5cf6","#111428"]', lang: 'Hindi', era: 'Evergreen', cat: 'Evergreen Classics', moods: 'Happiness,Love,Nostalgia', viral: 1 },

    // Punjabi
    { id: 'in-trk-11', title: 'Born to Shine (Bhangra Mix)', artist: 'in-art-diljit', album: 'in-alb-punjabi-wave', num: 1, dur: 214, genre: 'Punjabi', plays: 23500000, trending: 1, bpm: 106, key: 57, mood: 'electronic', palette: '["#8b5cf6","#06b6d4","#0f182a"]', lang: 'Punjabi', era: 'Latest', cat: 'Bhangra', moods: 'Road Trip,Workout,Celebration,Happiness', viral: 1 },
    { id: 'in-trk-12', title: '295 Highway Anthem', artist: 'in-art-sidhu', album: 'in-alb-punjabi-wave', num: 2, dur: 242, genre: 'Punjabi', plays: 26100000, trending: 1, bpm: 98, key: 55, mood: 'cyberpunk', palette: '["#6366f1","#ef4444","#14101f"]', lang: 'Punjabi', era: 'Latest', cat: 'Punjabi Hits', moods: 'Motivation,Workout,Road Trip', viral: 1 },
    { id: 'in-trk-13', title: 'Excuses After Midnight', artist: 'in-art-ap', album: 'in-alb-ap-midnight', num: 1, dur: 196, genre: 'Punjabi', plays: 24900000, trending: 1, bpm: 100, key: 59, mood: 'synthwave', palette: '["#7c3aed","#38bdf8","#0e1226"]', lang: 'Punjabi', era: 'Latest', cat: 'Punjabi Hits', moods: 'Late Night Vibes,Road Trip,Heartbreak', viral: 1 },

    // South Indian (Tamil, Telugu, Malayalam, Kannada)
    { id: 'in-trk-14', title: 'Hukum Beast Mode', artist: 'in-art-anirudh', album: 'in-alb-south-pulse', num: 1, dur: 228, genre: 'Tamil', plays: 21800000, trending: 1, bpm: 130, key: 57, mood: 'cyberpunk', palette: '["#0ea5e9","#8b5cf6","#0d1326"]', lang: 'Tamil', era: 'Latest', cat: 'South Indian', moods: 'Workout,Motivation,Celebration', viral: 1 },
    { id: 'in-trk-15', title: 'Roja Midnight Breeze', artist: 'in-art-rahman', album: 'in-alb-south-pulse', num: 2, dur: 264, genre: 'Tamil', plays: 19500000, trending: 1, bpm: 88, key: 62, mood: 'ambient', palette: '["#06b6d4","#8b5cf6","#0c1829"]', lang: 'Tamil', era: '90s', cat: '90s Classics', moods: 'Love,Rainy Day,Relaxation,Nostalgia', viral: 0 },
    { id: 'in-trk-16', title: 'Srivalli Deccan Love', artist: 'in-art-dsp', album: 'in-alb-telugu-heart', num: 1, dur: 232, genre: 'Telugu', plays: 18700000, trending: 1, bpm: 92, key: 60, mood: 'neosoul', palette: '["#a855f7","#f59e0b","#1c1224"]', lang: 'Telugu', era: 'Latest', cat: 'South Indian', moods: 'Love,Happiness,Road Trip', viral: 1 },
    { id: 'in-trk-17', title: 'Malare Monsoon Breeze', artist: 'in-art-vineeth', album: 'in-alb-telugu-heart', num: 2, dur: 250, genre: 'Malayalam', plays: 9800000, trending: 0, bpm: 80, key: 64, mood: 'lofi', palette: '["#10b981","#3b82f6","#0c1b24"]', lang: 'Malayalam', era: 'Latest', cat: 'South Indian', moods: 'Love,Rainy Day,Relaxation', viral: 0 },
    { id: 'in-trk-18', title: 'Belageddu Kannada Sunrise', artist: 'in-art-vijay-prakash', album: 'in-alb-telugu-heart', num: 3, dur: 222, genre: 'Kannada', plays: 10400000, trending: 0, bpm: 96, key: 62, mood: 'indie', palette: '["#6366f1","#14b8a6","#0f1926"]', lang: 'Kannada', era: 'Latest', cat: 'South Indian', moods: 'Happiness,Relaxation,Road Trip', viral: 0 },

    // Indie India
    { id: 'in-trk-19', title: 'Cold/Mess Monsoon', artist: 'in-art-prateek', album: 'in-alb-indie-india', num: 1, dur: 215, genre: 'Hindi Indie', plays: 11200000, trending: 1, bpm: 78, key: 60, mood: 'lofi', palette: '["#a855f7","#6366f1","#141226"]', lang: 'Hindi', era: 'Indie', cat: 'Hindi Indie', moods: 'Heartbreak,Late Night Vibes,Rainy Day,Relaxation', viral: 0 },
    { id: 'in-trk-20', title: 'Choo Lo Midnight', artist: 'in-art-local-train', album: 'in-alb-indie-india', num: 2, dur: 238, genre: 'Hindi Indie', plays: 12900000, trending: 1, bpm: 104, key: 62, mood: 'indie', palette: '["#3b82f6","#8b5cf6","#101224"]', lang: 'Hindi', era: 'Indie', cat: 'Hindi Indie', moods: 'Nostalgia,Road Trip,Heartbreak', viral: 1 },

    // Traditional & Cultural (Sufi, Qawwali, Ghazals, Classical, Carnatic, Bhajans, Folk)
    { id: 'in-trk-21', title: 'Tumhe Dillagi (Qawwali)', artist: 'in-art-nusrat', album: 'in-alb-sufi-divine', num: 1, dur: 310, genre: 'Qawwali', plays: 15600000, trending: 0, bpm: 90, key: 59, mood: 'neosoul', palette: '["#9333ea","#f59e0b","#1c1024"]', lang: 'Hindi', era: 'Evergreen', cat: 'Sufi & Qawwali', moods: 'Spiritual,Late Night Vibes,Love', viral: 0 },
    { id: 'in-trk-22', title: 'Hoshwalon Ko Khabar (Ghazal)', artist: 'in-art-jagjit', album: 'in-alb-sufi-divine', num: 2, dur: 288, genre: 'Ghazals', plays: 13400000, trending: 0, bpm: 72, key: 60, mood: 'ambient', palette: '["#6366f1","#ec4899","#191124"]', lang: 'Hindi', era: '90s', cat: 'Ghazals', moods: 'Rainy Day,Relaxation,Nostalgia,Late Night Vibes', viral: 0 },
    { id: 'in-trk-23', title: 'Raga Yaman Evening', artist: 'in-art-kaushiki', album: 'in-alb-sufi-divine', num: 3, dur: 320, genre: 'Hindustani Classical', plays: 4600000, trending: 0, bpm: 68, key: 60, mood: 'ambient', palette: '["#7c3aed","#f59e0b","#181024"]', lang: 'Hindi', era: 'Evergreen', cat: 'Indian Classical', moods: 'Spiritual,Relaxation', viral: 0 },
    { id: 'in-trk-24', title: 'Bhajan Sandhya & Peace', artist: 'in-art-lata', album: 'in-alb-sufi-divine', num: 4, dur: 270, genre: 'Bhajans', plays: 9800000, trending: 0, bpm: 74, key: 62, mood: 'ambient', palette: '["#ec4899","#8b5cf6","#1e1024"]', lang: 'Hindi', era: 'Evergreen', cat: 'Devotional', moods: 'Spiritual,Relaxation', viral: 0 },
    { id: 'in-trk-25', title: 'Vathapi Carnatic Raga', artist: 'in-art-bombay-jayashri', album: 'in-alb-sufi-divine', num: 5, dur: 295, genre: 'Carnatic', plays: 5200000, trending: 0, bpm: 70, key: 60, mood: 'ambient', palette: '["#0ea5e9","#6366f1","#0d1526"]', lang: 'Tamil', era: 'Evergreen', cat: 'Carnatic', moods: 'Spiritual,Relaxation', viral: 0 },

    // Other Regional Languages (Bengali, Marathi, Bhojpuri, Gujarati/Garba, Odia, Assamese)
    { id: 'in-trk-26', title: 'Amake Amar Moto (Kolkata)', artist: 'in-art-anupam', album: 'in-alb-regional-roots', num: 1, dur: 234, genre: 'Bengali', plays: 8900000, trending: 0, bpm: 88, key: 60, mood: 'indie', palette: '["#06b6d4","#6366f1","#0e1726"]', lang: 'Bengali', era: 'Latest', cat: 'Regional', moods: 'Nostalgia,Rainy Day,Relaxation', viral: 0 },
    { id: 'in-trk-27', title: 'Zingaat Folk Celebration', artist: 'in-art-ajay-atul', album: 'in-alb-regional-roots', num: 2, dur: 226, genre: 'Marathi', plays: 14500000, trending: 1, bpm: 132, key: 64, mood: 'electronic', palette: '["#f97316","#8b5cf6","#1c1222"]', lang: 'Marathi', era: 'Latest', cat: 'Folk', moods: 'Celebration,Workout,Happiness', viral: 1 },
    { id: 'in-trk-28', title: 'Lollypop Folk Festive', artist: 'in-art-pawan', album: 'in-alb-regional-roots', num: 3, dur: 212, genre: 'Bhojpuri', plays: 16400000, trending: 1, bpm: 126, key: 62, mood: 'house', palette: '["#ec4899","#3b82f6","#1a1026"]', lang: 'Bhojpuri', era: 'Latest', cat: 'Folk', moods: 'Celebration,Happiness,Workout', viral: 1 },
    { id: 'in-trk-29', title: 'Khalasi Garba Nights', artist: 'in-art-aditya-gadhvi', album: 'in-alb-regional-roots', num: 4, dur: 240, genre: 'Garba', plays: 13800000, trending: 1, bpm: 120, key: 62, mood: 'indie', palette: '["#a855f7","#f59e0b","#1c1324"]', lang: 'Gujarati', era: 'Latest', cat: 'Garba', moods: 'Celebration,Happiness,Road Trip', viral: 1 },
    { id: 'in-trk-30', title: 'Tume Mo Suna (Odia)', artist: 'in-art-humane', album: 'in-alb-regional-roots', num: 5, dur: 228, genre: 'Odia', plays: 5600000, trending: 0, bpm: 86, key: 60, mood: 'neosoul', palette: '["#3b82f6","#10b981","#0c1926"]', lang: 'Odia', era: 'Latest', cat: 'Regional', moods: 'Love,Relaxation', viral: 0 },
    { id: 'in-trk-31', title: 'Mayabini Raat (Assamese)', artist: 'in-art-zubeen', album: 'in-alb-regional-roots', num: 6, dur: 252, genre: 'Assamese', plays: 9200000, trending: 0, bpm: 90, key: 62, mood: 'lofi', palette: '["#06b6d4","#8b5cf6","#0e1629"]', lang: 'Assamese', era: 'Evergreen', cat: 'Folk', moods: 'Late Night Vibes,Nostalgia,Love', viral: 0 },
  ];

  const insertTrack = db.prepare(
    'INSERT OR IGNORE INTO tracks (id, title, artist_id, album_id, track_number, duration, genre, play_count, is_trending, bpm, musical_key, mood, palette, language, era, category, mood_tags, is_viral) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const t of tracks) {
    insertTrack.run(
      t.id,
      t.title,
      t.artist,
      t.album,
      t.num,
      t.dur,
      t.genre,
      t.plays,
      t.trending,
      t.bpm,
      t.key,
      t.mood,
      t.palette,
      t.lang,
      t.era,
      t.cat,
      t.moods,
      t.viral
    );
  }

  // Curated Indian playlists
  const now = new Date().toISOString();
  const indianPlaylists = [
    {
      id: 'in-pl-top50',
      name: 'Top 50 India',
      desc: 'The biggest Bollywood, Punjabi, and pan-Indian hits streaming across India.',
      palette: '["#8b5cf6","#ec4899","#1a102b"]',
      tracks: ['in-trk-01', 'in-trk-11', 'in-trk-12', 'in-trk-13', 'in-trk-14', 'in-trk-04', 'in-trk-16'],
    },
    {
      id: 'in-pl-90s',
      name: '90s Bollywood Classics',
      desc: 'Golden 90s cassette melodies from Sonu Nigam, A.R. Rahman, and more.',
      palette: '["#6366f1","#0ea5e9","#0f172a"]',
      tracks: ['in-trk-07', 'in-trk-15', 'in-trk-22', 'in-trk-06'],
    },
    {
      id: 'in-pl-romantic',
      name: 'Hindi Romantic Collection',
      desc: 'Heartfelt love songs and soulful acoustic ballads.',
      palette: '["#ec4899","#8b5cf6","#1e1024"]',
      tracks: ['in-trk-01', 'in-trk-03', 'in-trk-06', 'in-trk-09', 'in-trk-10'],
    },
    {
      id: 'in-pl-devotional',
      name: 'Devotional & Sufi Peace',
      desc: 'Serene Bhajans, Carnatic ragas, Hindustani classical, and Qawwali.',
      palette: '["#9333ea","#f59e0b","#1c1024"]',
      tracks: ['in-trk-24', 'in-trk-21', 'in-trk-23', 'in-trk-25'],
    },
  ];

  const insertPl = db.prepare(
    'INSERT OR IGNORE INTO playlists (id, name, description, owner_id, is_system, palette, created_at) VALUES (?, ?, ?, NULL, 1, ?, ?)'
  );
  const insertPlTrk = db.prepare(
    'INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at) VALUES (?, ?, ?, ?)'
  );
  for (const pl of indianPlaylists) {
    insertPl.run(pl.id, pl.name, pl.desc, pl.palette, now);
    pl.tracks.forEach((tid, idx) => insertPlTrk.run(pl.id, tid, idx, now));
  }
}

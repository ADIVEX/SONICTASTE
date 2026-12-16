import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createBrowserWavUrl } from '../api/browserAudio';
import { apiFetch } from '../api/client';
import type { RepeatMode, Track } from '../types';

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 7500, 14000] as const;
export const EQ_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '7.5 kHz', '14 kHz'] as const;

export type EqPresetName =
  | 'Flat'
  | 'Dynamic'
  | 'Music'
  | 'Movie'
  | 'Bass Boost'
  | 'Vocal'
  | 'Late Night'
  | 'Custom';

export const EQ_PRESETS: Record<Exclude<EqPresetName, 'Custom'>, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0],
  Dynamic: [4, 2, 0, 2, 4, 3],
  Music: [3, 1, -1, 2, 3, 2],
  Movie: [5, 2, 1, 3, 2, 1],
  'Bass Boost': [8, 5, 1, 0, 1, 2],
  Vocal: [-2, -1, 3, 5, 3, 1],
  'Late Night': [-3, 0, 2, 2, 1, -1],
};

const EQ_STORAGE_KEY = 'sonicwave_eq_v1';

interface SavedEqState {
  enabled: boolean;
  preset: EqPresetName;
  bands: number[];
  spatialAudio: boolean;
  bassBoost: boolean;
}

function loadEqState(): SavedEqState {
  try {
    const raw = localStorage.getItem(EQ_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedEqState;
      if (Array.isArray(parsed.bands) && parsed.bands.length === 6) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {
    enabled: true,
    preset: 'Dynamic',
    bands: [...EQ_PRESETS.Dynamic],
    spatialAudio: true,
    bassBoost: false,
  };
}

interface PlayerContextValue {
  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;
  eqOpen: boolean;
  setEqOpen: (open: boolean) => void;
  eqEnabled: boolean;
  setEqEnabled: (enabled: boolean) => void;
  eqPreset: EqPresetName;
  applyEqPreset: (preset: Exclude<EqPresetName, 'Custom'>) => void;
  eqBands: number[];
  setEqBand: (index: number, gainDb: number) => void;
  spatialAudio: boolean;
  setSpatialAudio: (enabled: boolean) => void;
  bassBoost: boolean;
  setBassBoost: (enabled: boolean) => void;
  playTrack: (track: Track, list?: Track[]) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (track: Track) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const audioGraphReadyRef = useRef(false);

  const initialEq = useRef(loadEqState()).current;

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [queueOpen, setQueueOpen] = useState(false);

  const [eqOpen, setEqOpen] = useState(false);
  const [eqEnabled, setEqEnabled] = useState(initialEq.enabled);
  const [eqPreset, setEqPreset] = useState<EqPresetName>(initialEq.preset);
  const [eqBands, setEqBands] = useState<number[]>(initialEq.bands);
  const [spatialAudio, setSpatialAudio] = useState(initialEq.spatialAudio);
  const [bassBoost, setBassBoost] = useState(initialEq.bassBoost);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Persist EQ settings
  useEffect(() => {
    localStorage.setItem(
      EQ_STORAGE_KEY,
      JSON.stringify({ enabled: eqEnabled, preset: eqPreset, bands: eqBands, spatialAudio, bassBoost })
    );
  }, [eqEnabled, eqPreset, eqBands, spatialAudio, bassBoost]);

  // Apply EQ filter gains whenever state changes
  useEffect(() => {
    filtersRef.current.forEach((filter, idx) => {
      filter.gain.value = eqEnabled ? eqBands[idx] ?? 0 : 0;
    });
    if (bassFilterRef.current) {
      bassFilterRef.current.gain.value = eqEnabled && bassBoost ? 6 : 0;
    }
    if (compressorRef.current) {
      compressorRef.current.threshold.value = eqEnabled && spatialAudio ? -18 : 0;
      compressorRef.current.ratio.value = eqEnabled && spatialAudio ? 3 : 1;
    }
  }, [eqEnabled, eqBands, spatialAudio, bassBoost]);

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audioGraphReadyRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);

      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.1;
        f.gain.value = eqEnabled ? eqBands[idx] ?? 0 : 0;
        return f;
      });

      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 95;
      bass.gain.value = eqEnabled && bassBoost ? 6 : 0;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = eqEnabled && spatialAudio ? -18 : 0;
      comp.ratio.value = eqEnabled && spatialAudio ? 3 : 1;

      let prev: AudioNode = source;
      for (const f of filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(bass);
      bass.connect(comp);
      comp.connect(ctx.destination);

      audioCtxRef.current = ctx;
      filtersRef.current = filters;
      bassFilterRef.current = bass;
      compressorRef.current = comp;
      audioGraphReadyRef.current = true;
    } catch {
      // Fallback gracefully to native audio element
    }
  }, [eqEnabled, eqBands, spatialAudio, bassBoost]);

  // Initialize single persistent <audio> element
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'metadata';
    audio.volume = 0.8;
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  const recordPlay = useCallback((trackId: string) => {
    apiFetch(`/api/tracks/${trackId}/play`, { method: 'POST' }).catch(() => {});
  }, []);

  // Load track into <audio> when currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    ensureAudioGraph();
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }

    const primaryUrl =
      window.location.protocol === 'https:'
        ? currentTrack.audioUrl.replace(/^http:\/\//i, 'https://')
        : currentTrack.audioUrl;

    let triedNoCors = false;
    let triedAudiusResolve = false;
    let triedApiAudio = false;
    let triedBrowserSynth = false;

    const tryAudiusOrSynth = async () => {
      if (!triedAudiusResolve) {
        triedAudiusResolve = true;
        try {
          const cleanTitle = currentTrack.title.replace(/\([^)]*\)/g, '').trim();
          const resp = await fetch(
            `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(`${cleanTitle} ${currentTrack.artistName}`)}&app_name=SonicWave`,
            { signal: AbortSignal.timeout(3000) }
          );
          if (resp.ok) {
            const json = (await resp.json()) as { data?: any[] };
            const match = (json.data || []).find(
              (tr) => tr.id && tr.duration > 35 && (tr.stream?.url || tr.is_streamable)
            );
            if (match) {
              const streamUrl =
                match.stream?.url ||
                `https://discoveryprovider.audius.co/v1/tracks/${encodeURIComponent(match.id)}/stream?app_name=SonicWave`;
              audio.crossOrigin = 'anonymous';
              audio.src = streamUrl;
              audio.play().catch(() => setIsPlaying(false));
              return;
            }
          }
        } catch {
          // ignore
        }
      }
      if (!triedBrowserSynth) {
        triedBrowserSynth = true;
        audio.removeAttribute('crossorigin');
        audio.src = createBrowserWavUrl(currentTrack);
        audio.play().catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(false);
      }
    };

    const onAudioError = () => {
      if (!triedNoCors && audio.crossOrigin && !primaryUrl.startsWith('/api/audio/')) {
        triedNoCors = true;
        audio.removeAttribute('crossorigin');
        audio.src = primaryUrl;
        audio.play().catch(() => setIsPlaying(false));
      } else if (!triedApiAudio && !primaryUrl.startsWith('/api/audio/')) {
        triedApiAudio = true;
        audio.src = `/api/audio/${currentTrack.id}`;
        audio.play().catch(() => setIsPlaying(false));
      } else {
        void tryAudiusOrSynth();
      }
    };

    audio.addEventListener('error', onAudioError);
    audio.crossOrigin = 'anonymous';
    audio.src = primaryUrl;
    audio.currentTime = 0;
    setCurrentTime(0);
    setDuration(currentTrack.duration);

    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        recordPlay(currentTrack.id);
      })
      .catch(() => {
        setIsPlaying(false);
      });

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artistName,
        album: currentTrack.albumTitle,
      });
    }

    return () => {
      audio.removeEventListener('error', onAudioError);
    };
  }, [currentTrack?.id, recordPlay, ensureAudioGraph]);

  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;
    if (repeatMode === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (shuffle && queue.length > 1) {
      let nextIdx = currentIndex;
      while (nextIdx === currentIndex) {
        nextIdx = Math.floor(Math.random() * queue.length);
      }
      setCurrentIndex(nextIdx);
      return;
    }
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(currentIndex + 1);
    } else if (repeatMode === 'all') {
      setCurrentIndex(0);
    } else {
      setIsPlaying(false);
    }
  }, [queue.length, currentIndex, shuffle, repeatMode]);

  const prevTrack = useCallback(() => {
    if (queue.length === 0) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else if (repeatMode === 'all') {
      setCurrentIndex(queue.length - 1);
    } else if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  }, [queue.length, currentIndex, repeatMode]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onEnded = () => nextTrack();
    audio.addEventListener('ended', onEnded);
    return () => audio.removeEventListener('ended', onEnded);
  }, [nextTrack]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play().catch(() => {}));
    navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
    navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
  }, [nextTrack, prevTrack]);

  const playTrack = useCallback(
    (track: Track, list?: Track[]) => {
      if (list && list.length > 0) {
        const idx = list.findIndex((t) => t.id === track.id);
        setQueue(list);
        setCurrentIndex(idx >= 0 ? idx : 0);
      } else {
        const existingIdx = queue.findIndex((t) => t.id === track.id);
        if (existingIdx >= 0) {
          if (existingIdx === currentIndex && audioRef.current) {
            if (audioRef.current.paused) {
              audioRef.current.play().catch(() => {});
            } else {
              audioRef.current.pause();
            }
          } else {
            setCurrentIndex(existingIdx);
          }
        } else {
          setQueue([track]);
          setCurrentIndex(0);
        }
      }
    },
    [queue, currentIndex]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentTrack]);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setCurrentTime(time);
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
  }, [isMuted]);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  }, []);

  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => {
      if (prev.length === 0) {
        setCurrentIndex(0);
        return [track];
      }
      return [...prev, track];
    });
  }, []);

  const applyEqPreset = useCallback((preset: Exclude<EqPresetName, 'Custom'>) => {
    setEqPreset(preset);
    setEqBands([...EQ_PRESETS[preset]]);
    setEqEnabled(true);
  }, []);

  const setEqBand = useCallback((index: number, gainDb: number) => {
    const clamped = Math.max(-12, Math.min(12, Math.round(gainDb)));
    setEqPreset('Custom');
    setEqEnabled(true);
    setEqBands((prev) => prev.map((v, i) => (i === index ? clamped : v)));
  }, []);

  return (
    <PlayerContext.Provider
      value={{
        queue,
        currentIndex,
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        shuffle,
        repeatMode,
        queueOpen,
        setQueueOpen,
        eqOpen,
        setEqOpen,
        eqEnabled,
        setEqEnabled,
        eqPreset,
        applyEqPreset,
        eqBands,
        setEqBand,
        spatialAudio,
        setSpatialAudio,
        bassBoost,
        setBassBoost,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seek,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        addToQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}

import type { Request, Response } from 'express';

export interface AudioTrackSpec {
  id: string;
  duration: number;
  bpm: number;
  musical_key: number; // MIDI root note, e.g. 60 = C4
  mood: string;
}

const SAMPLE_RATE = 22050;
const audioCache = new Map<string, Buffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Simple deterministic PRNG per track
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function softClip(x: number): number {
  return Math.tanh(x);
}

export function generateTrackWav(spec: AudioTrackSpec): Buffer {
  const cached = audioCache.get(spec.id);
  if (cached) return cached;

  const totalSamples = Math.floor(spec.duration * SAMPLE_RATE);
  const dataSize = totalSamples * 2; // 16-bit mono
  const buffer = Buffer.alloc(44 + dataSize);

  // WAV Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28); // Byte rate
  buffer.writeUInt16LE(2, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  const rng = createRng(hashString(spec.id));
  const beatDuration = 60 / spec.bpm;
  const sixteenthDuration = beatDuration / 4;

  // Chord progressions (intervals from root)
  const progressions: Record<string, number[][]> = {
    synthwave: [
      [0, 3, 7, 10],
      [-4, 0, 3, 7],
      [-5, -2, 2, 5],
      [-2, 2, 5, 9],
    ],
    house: [
      [0, 3, 7, 10],
      [5, 8, 12, 15],
      [3, 7, 10, 14],
      [-2, 2, 5, 9],
    ],
    lofi: [
      [0, 4, 7, 11],
      [2, 5, 9, 12],
      [5, 9, 12, 16],
      [-5, -1, 2, 5],
    ],
    electronic: [
      [0, 3, 7, 12],
      [-4, 0, 3, 7],
      [5, 8, 12, 15],
      [-2, 2, 7, 10],
    ],
    ambient: [
      [0, 7, 12, 14],
      [5, 12, 16, 19],
      [-3, 4, 9, 12],
      [-5, 2, 7, 11],
    ],
    neosoul: [
      [0, 4, 7, 11, 14],
      [5, 9, 12, 16, 19],
      [2, 5, 9, 12, 16],
      [-5, -1, 2, 5, 9],
    ],
    cyberpunk: [
      [0, 3, 7, 10],
      [1, 5, 8, 12],
      [-2, 2, 5, 9],
      [-4, 0, 3, 7],
    ],
    indie: [
      [0, 4, 7, 12],
      [-3, 0, 4, 7],
      [5, 9, 12, 16],
      [7, 11, 14, 19],
    ],
  };

  const prog = progressions[spec.mood] || progressions.synthwave;
  const scale = [0, 2, 3, 5, 7, 10, 12, 14, 15];

  // Generate 16-step melody pattern
  const melodySteps: number[] = [];
  for (let i = 0; i < 16; i++) {
    if (rng() > 0.35) {
      melodySteps.push(scale[Math.floor(rng() * scale.length)]);
    } else {
      melodySteps.push(-999); // rest
    }
  }

  const hasDrums = spec.mood !== 'ambient';
  const twoPi = Math.PI * 2;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const beatPos = t / beatDuration;
    const barIndex = Math.floor(beatPos / 4) % prog.length;
    const beatInBar = beatPos % 4;
    const sixteenthIndex = Math.floor(t / sixteenthDuration) % 16;
    const sixteenthFrac = (t % sixteenthDuration) / sixteenthDuration;

    const chord = prog[barIndex];
    let sample = 0;

    // 1. Warm Pad / Rhodes Chords
    const padEnv = Math.min(1, (beatInBar < 0.2 ? beatInBar / 0.2 : 1));
    let padSum = 0;
    for (let c = 0; c < chord.length; c++) {
      const freq = midiToFreq(spec.musical_key + chord[c]);
      // Subtle detuned sine + soft triangle
      padSum += Math.sin(twoPi * freq * t) * 0.6 + Math.sin(twoPi * freq * 1.003 * t) * 0.4;
    }
    sample += (padSum / chord.length) * 0.24 * padEnv;

    // 2. Sub-bass on root
    const bassFreq = midiToFreq(spec.musical_key - 24 + chord[0]);
    const bassPulse =
      spec.mood === 'synthwave' || spec.mood === 'cyberpunk'
        ? 0.5 + 0.5 * Math.exp(-((t % (beatDuration / 2)) * 8))
        : 0.85;
    sample += Math.sin(twoPi * bassFreq * t) * 0.26 * bassPulse;

    // 3. Arpeggiated / Lead Melody
    const melInterval = melodySteps[sixteenthIndex];
    if (melInterval !== -999) {
      const melFreq = midiToFreq(spec.musical_key + 12 + melInterval);
      const env = Math.exp(-sixteenthFrac * (spec.mood === 'lofi' ? 4.5 : 6.0));
      const osc =
        spec.mood === 'cyberpunk' || spec.mood === 'electronic'
          ? Math.sin(twoPi * melFreq * t) * 0.7 + Math.sin(twoPi * melFreq * 2 * t) * 0.2
          : Math.sin(twoPi * melFreq * t);
      sample += osc * 0.16 * env;
    }

    // 4. Drums (Kick, Snare, Hi-Hat)
    if (hasDrums) {
      const stepInBeat = beatInBar % 1;
      // Kick on 1 & 3 (or four-on-the-floor for house/electronic/cyberpunk)
      const isFourFloor =
        spec.mood === 'house' ||
        spec.mood === 'electronic' ||
        spec.mood === 'cyberpunk' ||
        spec.mood === 'synthwave';
      const kickTrigger = isFourFloor
        ? stepInBeat
        : beatInBar < 1 || (beatInBar >= 2 && beatInBar < 3)
          ? stepInBeat
          : 1;

      if (kickTrigger < 0.25) {
        const kTime = kickTrigger * beatDuration;
        const kFreq = 120 * Math.exp(-kTime * 28) + 45;
        const kEnv = Math.exp(-kTime * 16);
        sample += Math.sin(twoPi * kFreq * kTime) * 0.38 * kEnv;
      }

      // Snare / Clap on beats 2 & 4
      if ((beatInBar >= 1 && beatInBar < 1.2) || (beatInBar >= 3 && beatInBar < 3.2)) {
        const sTime = (beatInBar % 1) * beatDuration;
        const sEnv = Math.exp(-sTime * 24);
        const noise = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 2 - 1;
        sample += noise * 0.14 * sEnv;
      }

      // Crisp Hi-Hat on 8ths
      const eighthFrac = (beatPos * 2) % 1;
      if (eighthFrac < 0.15) {
        const hTime = (eighthFrac * beatDuration) / 2;
        const hEnv = Math.exp(-hTime * 55);
        const noise = ((Math.sin(i * 78.233) * 19341.123) % 1) * 2 - 1;
        sample += noise * 0.06 * hEnv;
      }
    }

    // Smooth fade-in (0.4s) & fade-out (2.0s)
    const fadeIn = Math.min(1, t / 0.4);
    const fadeOut = Math.min(1, (spec.duration - t) / 2.0);
    const finalSample = softClip(sample) * fadeIn * fadeOut * 0.85;

    const pcm = Math.max(-32768, Math.min(32767, Math.round(finalSample * 32767)));
    buffer.writeInt16LE(pcm, 44 + i * 2);
  }

  // Keep cache bounded
  if (audioCache.size > 30) {
    const firstKey = audioCache.keys().next().value;
    if (firstKey) audioCache.delete(firstKey);
  }
  audioCache.set(spec.id, buffer);
  return buffer;
}

export function streamWavWithRange(req: Request, res: Response, wavBuffer: Buffer) {
  const totalLength = wavBuffer.length;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');

  if (!range) {
    res.status(200);
    res.setHeader('Content-Length', totalLength);
    res.end(wavBuffer);
    return;
  }

  const parts = range.replace(/bytes=/, '').split('-');
  const start = parseInt(parts[0], 10);
  const end = parts[1] ? parseInt(parts[1], 10) : totalLength - 1;

  if (Number.isNaN(start) || start >= totalLength || end >= totalLength || start > end) {
    res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
    return;
  }

  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
  res.setHeader('Content-Length', chunkSize);
  res.end(wavBuffer.subarray(start, end + 1));
}

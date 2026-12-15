import type { Track } from '../types';

const blobCache = new Map<string, string>();

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createBrowserWavUrl(track: Track): string {
  const cached = blobCache.get(track.id);
  if (cached) return cached;

  const sampleRate = 16000;
  const duration = Math.min(track.duration || 180, 180);
  const totalSamples = Math.floor(duration * sampleRate);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  const h = hashStr(track.id);
  const rootMidi = 57 + (h % 12);
  const bpm = track.bpm || 96;
  const beatDur = 60 / bpm;
  const prog = [
    [0, 3, 7, 10],
    [5, 8, 12, 15],
    [3, 7, 10, 14],
    [-2, 2, 5, 9],
  ];
  const scale = [0, 2, 3, 5, 7, 10, 12];
  const twoPi = Math.PI * 2;
  const midiFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatPos = t / beatDur;
    const chord = prog[Math.floor(beatPos / 4) % prog.length];
    let s = 0;
    for (let c = 0; c < chord.length; c++) {
      s += Math.sin(twoPi * midiFreq(rootMidi + chord[c]) * t) * 0.14;
    }
    const step = Math.floor(beatPos * 2) % 8;
    const note = scale[(h + step * 3) % scale.length];
    const env = Math.exp(-((beatPos * 2) % 1) * 4.5);
    s += Math.sin(twoPi * midiFreq(rootMidi + 12 + note) * t) * 0.18 * env;
    s += Math.sin(twoPi * midiFreq(rootMidi - 24 + chord[0]) * t) * 0.22;

    const fade = Math.min(1, t / 0.5, (duration - t) / 2.0);
    const pcm = Math.max(-32768, Math.min(32767, Math.round(Math.tanh(s) * fade * 0.8 * 32767)));
    view.setInt16(44 + i * 2, pcm, true);
  }

  const url = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
  blobCache.set(track.id, url);
  return url;
}

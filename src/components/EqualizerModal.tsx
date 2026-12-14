import React from 'react';
import { AudioWaveform, RotateCcw, Sliders, Sparkles, Volume2, X } from 'lucide-react';
import {
  EQ_LABELS,
  EQ_PRESETS,
  usePlayer,
  type EqPresetName,
} from '../context/PlayerContext';

const PRESET_LIST: Exclude<EqPresetName, 'Custom'>[] = [
  'Dynamic',
  'Music',
  'Movie',
  'Bass Boost',
  'Vocal',
  'Late Night',
  'Flat',
];

export function EqualizerModal() {
  const {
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
  } = usePlayer();

  if (!eqOpen) return null;

  // Build smooth SVG curve path across the 6 bands
  const width = 480;
  const height = 100;
  const points = eqBands.map((db, idx) => {
    const x = (idx / (eqBands.length - 1)) * (width - 40) + 20;
    const effectiveDb = eqEnabled ? db : 0;
    const y = height / 2 - (effectiveDb / 12) * (height / 2 - 12);
    return { x, y };
  });

  const pathD = points.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = points[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="relative w-full max-w-xl rounded-3xl bg-[#0e0e18] border border-purple-500/25 shadow-2xl shadow-purple-950/50 p-6 sm:p-7">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-600/30">
              <AudioWaveform className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold text-white">Spatial Equalizer</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-400/30">
                  Atmos EQ
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Customize your frequency profile and spatial sound
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEqEnabled(!eqEnabled)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                eqEnabled
                  ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white shadow-md shadow-purple-600/30'
                  : 'bg-white/[0.06] text-slate-400 hover:text-white'
              }`}
            >
              {eqEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setEqOpen(false)}
              aria-label="Close equalizer"
              className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {PRESET_LIST.map((preset) => {
            const active = eqPreset === preset && eqEnabled;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => applyEqPreset(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-purple-500 to-blue-500 text-white shadow'
                    : 'bg-[#161626] text-slate-300 hover:bg-[#1f1f35] border border-white/[0.06]'
                }`}
              >
                {preset}
              </button>
            );
          })}
          {eqPreset === 'Custom' && (
            <span className="px-3 py-1.5 rounded-full text-xs font-medium bg-purple-500/20 text-purple-300 border border-purple-500/40">
              Custom
            </span>
          )}
        </div>

        {/* Dolby-style Live Frequency Response Curve */}
        <div className="rounded-2xl bg-[#090911] border border-white/[0.06] p-3 mb-5">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-24 overflow-visible">
            <defs>
              <linearGradient id="eq-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="50%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#3b82f6" />
              </linearGradient>
              <linearGradient id="eq-fill-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            {/* 0 dB center line */}
            <line
              x1="10"
              y1={height / 2}
              x2={width - 10}
              y2={height / 2}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
            />
            <path d={areaD} fill="url(#eq-fill-grad)" />
            <path d={pathD} fill="none" stroke="url(#eq-line-grad)" strokeWidth="2.5" />
            {points.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r="4"
                fill="#ffffff"
                stroke="#8b5cf6"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>

        {/* 6-Band Vertical Faders */}
        <div className="grid grid-cols-6 gap-2 sm:gap-4 mb-6">
          {EQ_LABELS.map((label, idx) => {
            const db = eqBands[idx];
            return (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-purple-300">
                  {db > 0 ? `+${db}` : db} dB
                </span>
                <div className="relative h-32 w-8 flex items-center justify-center">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={1}
                    value={db}
                    onChange={(e) => setEqBand(idx, Number(e.target.value))}
                    aria-label={`${label} gain`}
                    style={{
                      transform: 'rotate(-90deg)',
                      width: '120px',
                      background: `linear-gradient(to right, #8b5cf6 0%, #3b82f6 ${((db + 12) / 24) * 100}%, rgba(255,255,255,0.12) ${((db + 12) / 24) * 100}%)`,
                    }}
                    className="sw-range h-1 rounded-full"
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-400">{label}</span>
              </div>
            );
          })}
        </div>

        {/* Spatial & Bass Enhancers + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/[0.07]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpatialAudio(!spatialAudio)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                spatialAudio && eqEnabled
                  ? 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                  : 'bg-[#141422] border-white/[0.06] text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Spatial Virtualizer
            </button>

            <button
              type="button"
              onClick={() => setBassBoost(!bassBoost)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                bassBoost && eqEnabled
                  ? 'bg-blue-500/20 border-blue-500/40 text-blue-200'
                  : 'bg-[#141422] border-white/[0.06] text-slate-400 hover:text-white'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Sub-Bass Boost
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              applyEqPreset('Flat');
              setBassBoost(false);
              setSpatialAudio(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Play, Send, Sparkles, X } from 'lucide-react';
import { apiFetch, formatDuration } from '../api/client';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../context/PlayerContext';
import type { AppView, Playlist, Track } from '../types';
import { Artwork } from './Artwork';

interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (view: AppView) => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  tracks?: Track[];
  createdPlaylist?: Playlist | null;
}

const EXAMPLE_PROMPTS = [
  'Play Arijit Singh romantic songs',
  'Play Punjabi songs for a road trip',
  'Give me 90s Bollywood songs',
  'Play Tamil songs for a workout',
  'Suggest underrated Hindi indie artists',
  'Play songs similar to Channa Mereya',
  'I want peaceful music for studying',
  'Play old Kishore Kumar classics',
  'Create a playlist of Telugu love songs',
];

export function AssistantDrawer({ open, onClose, onNavigate }: AssistantDrawerProps) {
  const { playTrack } = usePlayer();
  const { refreshLibrary } = useLibrary();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me for any Indian artist, mood, language, era, or playlist—from 90s Bollywood and Kishore Kumar to Punjabi road-trip hits, Tamil workout bangers, or Indie India.',
    },
  ]);

  if (!open) return null;

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{
        reply: string;
        tracks: Track[];
        createdPlaylist?: Playlist | null;
      }>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({ prompt: clean }),
      });

      if (res.createdPlaylist) {
        await refreshLibrary();
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          tracks: res.tracks,
          createdPlaylist: res.createdPlaylist,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: err?.message || 'Could not process that request.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="fixed right-0 top-0 bottom-20 w-96 max-w-full bg-[#0e0e18]/98 backdrop-blur-2xl border-l border-purple-500/20 z-40 flex flex-col shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm text-white">SonicWave AI DJ</h2>
            <p className="text-[11px] text-slate-400">Indian Music & Mood Assistant</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Assistant"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                  : 'bg-[#161626] border border-white/[0.06] text-slate-200'
              }`}
            >
              {msg.text}
            </div>

            {msg.createdPlaylist && (
              <button
                type="button"
                onClick={() => {
                  onNavigate({ name: 'playlist', id: msg.createdPlaylist!.id });
                  onClose();
                }}
                className="px-3 py-1.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-xs font-semibold text-purple-200 hover:bg-purple-500/30 cursor-pointer"
              >
                Open Playlist: {msg.createdPlaylist.name}
              </button>
            )}

            {msg.tracks && msg.tracks.length > 0 && (
              <div className="w-full rounded-2xl bg-[#12121f] border border-white/[0.06] p-2 space-y-1">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Recommended ({msg.tracks.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => playTrack(msg.tracks![0], msg.tracks!)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-300 hover:text-white cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play All
                  </button>
                </div>
                {msg.tracks.slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => playTrack(t, msg.tracks!)}
                    className="w-full group flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
                  >
                    <Artwork
                      id={t.albumId}
                      title={t.albumTitle}
                      palette={t.palette}
                      artworkUrl={t.artworkUrl}
                      rounded="md"
                      className="w-9 h-9 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-white truncate">{t.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {t.artistName} {t.language ? `• ${t.language}` : ''}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-500 tabular-nums">
                      {formatDuration(t.duration)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="text-xs text-purple-300 animate-pulse px-2">
            Finding the best tracks for you...
          </div>
        )}

        {/* Example Prompts */}
        {messages.length <= 1 && (
          <div className="pt-2 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1">
              Try asking
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendPrompt(p)}
                  className="text-left px-2.5 py-1.5 rounded-xl bg-[#161626] hover:bg-purple-500/20 border border-white/[0.06] hover:border-purple-500/30 text-[11px] text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="p-3 border-t border-white/[0.06] flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for any artist, mood, language..."
          className="flex-1 px-3.5 py-2 rounded-xl bg-[#090911] border border-white/10 focus:border-purple-500 focus:outline-none text-xs text-white"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Send prompt"
          className="p-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-blue-500 text-white disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}

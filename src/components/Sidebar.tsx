import React from 'react';
import { Disc3, Heart, Home, Library, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLibrary } from '../context/LibraryContext';
import type { AppView } from '../types';
import { Artwork } from './Artwork';

interface SidebarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenCreatePlaylist: () => void;
}

export function Sidebar({ currentView, onNavigate, onOpenCreatePlaylist }: SidebarProps) {
  const { user, openAuthModal } = useAuth();
  const { playlists, likedTracks } = useLibrary();

  const navItems = [
    { id: 'home' as const, label: 'Home', icon: Home },
    { id: 'search' as const, label: 'Search', icon: Search },
    { id: 'library' as const, label: 'Your Library', icon: Library },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 shrink-0 bg-[#0b0b12] border-r border-white/[0.06] h-full select-none">
      {/* Brand Header */}
      <div className="px-5 pt-6 pb-5 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 via-indigo-500 to-blue-500 flex items-center justify-center shadow-lg shadow-purple-600/30">
          <Disc3 className="w-5 h-5 text-white animate-[spin_10s_linear_infinite]" />
        </div>
        <div>
          <span className="font-display text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-purple-200 to-blue-300 bg-clip-text text-transparent">
            SonicWave
          </span>
        </div>
      </div>

      {/* Primary Navigation */}
      <nav className="px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = currentView.name === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate({ name: item.id })}
              className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-purple-500/20 to-blue-500/15 text-white border border-purple-500/30 shadow-sm shadow-purple-950/50'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-purple-400' : ''}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Library & Playlists Section */}
      <div className="mt-6 px-3 flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 mb-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Playlists
          </span>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                openAuthModal('login');
                return;
              }
              onOpenCreatePlaylist();
            }}
            title="Create Playlist"
            aria-label="Create Playlist"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Liked Songs Quick Link */}
        <button
          type="button"
          onClick={() => onNavigate({ name: 'library', tab: 'liked' })}
          className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors mb-1 cursor-pointer ${
            currentView.name === 'library' && currentView.tab === 'liked'
              ? 'bg-white/10 text-white'
              : 'text-slate-300 hover:bg-white/[0.04]'
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center shrink-0 shadow-md shadow-purple-900/40">
            <Heart className="w-4 h-4 fill-white text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">Liked Songs</div>
            <div className="text-[11px] text-slate-400 truncate">
              {user ? `${likedTracks.length} songs` : 'Sign in to view'}
            </div>
          </div>
        </button>

        {/* User Playlists */}
        <div className="flex-1 overflow-y-auto space-y-1 pr-1 pb-4">
          {playlists.map((pl) => {
            const active = currentView.name === 'playlist' && currentView.id === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => onNavigate({ name: 'playlist', id: pl.id })}
                className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                  active ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/[0.04]'
                }`}
              >
                <Artwork
                  id={pl.id}
                  title={pl.name}
                  palette={pl.palette}
                  variant="playlist"
                  rounded="lg"
                  className="w-10 h-10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{pl.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {pl.trackCount} {pl.trackCount === 1 ? 'track' : 'tracks'}
                  </div>
                </div>
              </button>
            );
          })}

          {user && playlists.length === 0 && (
            <div className="px-3 py-4 text-xs text-slate-500">
              No playlists yet. Click <span className="text-purple-400">+</span> to create one.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

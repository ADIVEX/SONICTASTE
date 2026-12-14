import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Disc3, LogOut, Search, Sparkles, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppView } from '../types';

interface TopBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onNavigate: (view: AppView) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  assistantOpen: boolean;
  onToggleAssistant: () => void;
}

export function TopBar({
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onNavigate,
  searchQuery,
  onSearchChange,
  assistantOpen,
  onToggleAssistant,
}: TopBarProps) {
  const { user, openAuthModal, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 md:px-7 py-3.5 bg-[#07070c]/80 backdrop-blur-xl border-b border-white/[0.05]">
      {/* Left: Mobile Brand + History Arrows */}
      <div className="flex items-center gap-2.5">
        <div className="md:hidden w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
          <Disc3 className="w-4 h-4 text-white" />
        </div>

        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Go back"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center: Quick Search Input */}
      <div className="flex-1 max-w-md">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => onNavigate({ name: 'search' })}
            onChange={(e) => {
              onSearchChange(e.target.value);
              onNavigate({ name: 'search' });
            }}
            placeholder="Search songs, artists, albums, or genres..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-[#141422] border border-white/[0.07] focus:border-purple-500/60 focus:outline-none text-sm text-white placeholder:text-slate-500 transition-colors"
          />
        </div>
      </div>

      {/* Right: AI Assistant + Auth / Profile */}
      <div className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleAssistant}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
            assistantOpen
              ? 'bg-purple-500/25 border-purple-400/50 text-purple-200'
              : 'bg-[#141422] hover:bg-[#1c1c30] border-white/[0.08] text-slate-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          <span className="hidden sm:inline">AI DJ</span>
        </button>

        {user ? (
          <>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full bg-[#141422] hover:bg-[#1c1c30] border border-white/[0.08] transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xs font-bold text-white">
                {user.avatarSeed}
              </div>
              <span className="hidden sm:inline text-sm font-medium text-white max-w-[120px] truncate">
                {user.name}
              </span>
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 z-40 w-56 rounded-2xl bg-[#161625] border border-white/10 shadow-2xl p-2">
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <div className="text-sm font-semibold text-white truncate">{user.name}</div>
                    <div className="text-xs text-slate-400 truncate">{user.email}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate({ name: 'library' });
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-purple-400" />
                    Your Library
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Log out
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              Sign up
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold bg-gradient-to-r from-purple-500 to-blue-500 text-white hover:brightness-110 shadow-md shadow-purple-600/30 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Log in
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

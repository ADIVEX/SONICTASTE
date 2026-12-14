import React from 'react';
import { Home, Library, Search } from 'lucide-react';
import type { AppView } from '../types';

interface MobileNavProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
}

export function MobileNav({ currentView, onNavigate }: MobileNavProps) {
  const items = [
    { id: 'home' as const, label: 'Home', icon: Home },
    { id: 'search' as const, label: 'Search', icon: Search },
    { id: 'library' as const, label: 'Library', icon: Library },
  ];

  return (
    <nav className="md:hidden flex items-center justify-around bg-[#0b0b14]/95 backdrop-blur-xl border-t border-white/[0.08] py-2 px-4 shrink-0 z-30">
      {items.map((item) => {
        const Icon = item.icon;
        const active = currentView.name === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate({ name: item.id })}
            className={`flex flex-col items-center gap-1 px-4 py-1 rounded-xl transition-colors cursor-pointer ${
              active ? 'text-purple-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[11px] font-medium">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

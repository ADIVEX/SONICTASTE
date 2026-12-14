import React, { useState } from 'react';
import { AssistantDrawer } from './components/AssistantDrawer';
import { AuthModal } from './components/AuthModal';
import { EqualizerModal } from './components/EqualizerModal';
import { MobileNav } from './components/MobileNav';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistModal } from './components/PlaylistModal';
import { QueueDrawer } from './components/QueueDrawer';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AuthProvider } from './context/AuthContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { PlayerProvider } from './context/PlayerContext';
import { AlbumPage } from './pages/AlbumPage';
import { ArtistPage } from './pages/ArtistPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { PlaylistPage } from './pages/PlaylistPage';
import { SearchPage } from './pages/SearchPage';
import type { AppView } from './types';

function SonicWaveShell() {
  const { createPlaylist } = useLibrary();
  const [history, setHistory] = useState<AppView[]>([{ name: 'home' }]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [createPlaylistOpen, setCreatePlaylistOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const currentView = history[historyIdx];

  const navigate = (view: AppView) => {
    const curr = history[historyIdx];
    if (JSON.stringify(curr) === JSON.stringify(view)) return;
    const next = history.slice(0, historyIdx + 1);
    next.push(view);
    setHistory(next);
    setHistoryIdx(next.length - 1);
  };

  const goBack = () => {
    if (historyIdx > 0) setHistoryIdx((i) => i - 1);
  };

  const goForward = () => {
    if (historyIdx < history.length - 1) setHistoryIdx((i) => i + 1);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#07070c] text-white overflow-hidden">
      {/* Main Workspace: Sidebar + Scrollable Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          currentView={currentView}
          onNavigate={navigate}
          onOpenCreatePlaylist={() => setCreatePlaylistOpen(true)}
        />

        <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.12),_transparent_45%),radial-gradient(ellipse_at_bottom_left,_rgba(59,130,246,0.08),_transparent_45%)]">
          <TopBar
            canGoBack={historyIdx > 0}
            canGoForward={historyIdx < history.length - 1}
            onBack={goBack}
            onForward={goForward}
            onNavigate={navigate}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            assistantOpen={assistantOpen}
            onToggleAssistant={() => setAssistantOpen((o) => !o)}
          />

          <div className="flex-1 pb-8">
            {currentView.name === 'home' && <HomePage onNavigate={navigate} />}
            {currentView.name === 'search' && (
              <SearchPage
                query={searchQuery}
                onQueryChange={setSearchQuery}
                onNavigate={navigate}
              />
            )}
            {currentView.name === 'library' && (
              <LibraryPage
                key={currentView.tab || 'default'}
                initialTab={currentView.tab}
                onNavigate={navigate}
                onOpenCreatePlaylist={() => setCreatePlaylistOpen(true)}
              />
            )}
            {currentView.name === 'playlist' && (
              <PlaylistPage playlistId={currentView.id} onNavigate={navigate} />
            )}
            {currentView.name === 'album' && (
              <AlbumPage albumId={currentView.id} onNavigate={navigate} />
            )}
            {currentView.name === 'artist' && (
              <ArtistPage artistId={currentView.id} onNavigate={navigate} />
            )}
          </div>
        </main>
      </div>

      {/* Persistent Bottom Music Player */}
      <PlayerBar onNavigate={navigate} />

      {/* Mobile Bottom Navigation */}
      <MobileNav currentView={currentView} onNavigate={navigate} />

      {/* Slide-over Queue & AI Assistant Drawers */}
      <QueueDrawer />
      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onNavigate={navigate}
      />

      {/* Modals */}
      <AuthModal />
      <EqualizerModal />
      <PlaylistModal
        open={createPlaylistOpen}
        mode="create"
        onClose={() => setCreatePlaylistOpen(false)}
        onSubmit={async (name, desc) => {
          const created = await createPlaylist(name, desc);
          if (created) navigate({ name: 'playlist', id: created.id });
        }}
      />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <LibraryProvider>
        <PlayerProvider>
          <SonicWaveShell />
        </PlayerProvider>
      </LibraryProvider>
    </AuthProvider>
  );
}

export default App;

import React, { useEffect } from 'react';
import { useGameStore } from './store/useGameStore';
import { socketClient } from './net/socketClient';
import { Navbar } from './components/Navbar';
import { HowToPlayModal } from './components/HowToPlayModal';
import { HomePage } from './pages/HomePage';
import { LobbyPage } from './pages/LobbyPage';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { JoinRoomPage } from './pages/JoinRoomPage';
import { WaitingRoomPage } from './pages/WaitingRoomPage';
import { GameArenaPage } from './pages/GameArenaPage';
import { ResultsPage } from './pages/ResultsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  const page = useGameStore((s) => s.page);

  useEffect(() => {
    socketClient.connect();
  }, []);

  if (page === 'arena') {
    return <GameArenaPage />;
  }

  return (
    <div className="min-h-screen bg-[#04060e] cosmic-grid text-slate-100 flex flex-col">
      <Navbar />
      <main className="flex-1">
        {page === 'home' && <HomePage />}
        {page === 'lobby' && <LobbyPage />}
        {page === 'create-room' && <CreateRoomPage />}
        {page === 'join-room' && <JoinRoomPage />}
        {page === 'waiting-room' && <WaitingRoomPage />}
        {page === 'results' && <ResultsPage />}
        {page === 'leaderboard' && <LeaderboardPage />}
        {page === 'settings' && <SettingsPage />}
      </main>
      <HowToPlayModal />
    </div>
  );
};

export default App;

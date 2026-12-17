import { useEffect } from 'react';
import { HashRouter, NavLink, Route, Routes, Link, useLocation } from 'react-router-dom';
import { useProgress } from './store/progressStore';
import Home from './pages/Home';
import CapitalsPage from './pages/CapitalsPage';
import MapPage from './pages/MapPage';
import FlagsPage from './pages/FlagsPage';
import RiversPage from './pages/RiversPage';
import KrillionPage from './pages/KrillionPage';
import AtlasPage from './pages/AtlasPage';
import HopPage from './pages/HopPage';
import ProgressPage, { ReviewPage } from './pages/ProgressPage';

const NAV = [
  { to: '/capitals', label: '🏛️ Capitals', title: 'Capitals Quiz' },
  { to: '/map', label: '🗺️ Maps', title: 'Map Quiz' },
  { to: '/flags', label: '🚩 Flags', title: 'Flags Quiz' },
  { to: '/rivers', label: '🌊 Rivers', title: 'Rivers Quiz' },
  { to: '/krillion', label: '🦐 Krillion', title: 'Krillion Geography' },
  { to: '/atlas', label: '🔤 Atlas', title: 'Atlas Duel' },
  { to: '/hop', label: '🧭 Hop', title: 'Country Hop' },
  { to: '/progress', label: '📈 Me', title: 'My Progress' },
];

function Logo() {
  return (
    <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="hsl(192 85% 55%)" />
          <stop offset="1" stopColor="hsl(210 80% 40%)" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#lg)" />
      <path d="M9 15c4-3 7 1 10-1s3-5 7-4 5 4 5 7-4 2-6 4-1 6-5 7-4-3-6-5-6-1-6-4 1-3 1-4z" fill="hsl(140 50% 70%)" />
      <ellipse cx="14" cy="12" rx="5" ry="3" fill="white" opacity="0.25" />
    </svg>
  );
}

function TitleSync() {
  const loc = useLocation();
  useEffect(() => {
    const n = NAV.find((x) => loc.pathname.startsWith(x.to));
    document.title = n ? `${n.title} · GeoQuest` : 'GeoQuest: learn geography the fun way';
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  return null;
}

function Shell() {
  const theme = useProgress((s) => s.settings.theme);
  const streak = useProgress((s) => s.streakDays);
  const xp = useProgress((s) => s.xp);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app-shell">
      <TitleSync />
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="brand"><Logo />GeoQuest</Link>
          <nav className="nav" aria-label="Main">
            {NAV.map((n) => <NavLink key={n.to} to={n.to}>{n.label}</NavLink>)}
          </nav>
          <div className="top-stats">
            <span className="stat-chip" title="Day streak">🔥 {streak}</span>
            <span className="stat-chip" title="XP">⚡ {xp}</span>
          </div>
        </div>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/capitals" element={<CapitalsPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/flags" element={<FlagsPage />} />
          <Route path="/rivers" element={<RiversPage />} />
          <Route path="/krillion" element={<KrillionPage />} />
          <Route path="/atlas" element={<AtlasPage />} />
          <Route path="/hop" element={<HopPage />} />
          <Route path="/review" element={<ReviewPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer className="footer">Made with 🌍 for curious minds · Your progress is saved in this browser</footer>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}

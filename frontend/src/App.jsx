import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, Link } from 'react-router-dom';
import { PhoneCall, ExternalLink, MessageSquareText, FileText, Users, AlertCircle, EyeOff } from 'lucide-react';
import EntryScreen from './components/EntryScreen';
import ChatScreen from './components/ChatScreen';
import DraftGeneratorScreen from './components/DraftGeneratorScreen';
import HelperDirectoryScreen from './components/HelperDirectoryScreen';
import HelperApplicationScreen from './components/HelperApplicationScreen';
import AdminDashboard from './components/AdminDashboard';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sessionId, setSessionId] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('sahara_theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sahara_theme', theme);
  }, [theme]);

  useEffect(() => {
    const storedTheme = localStorage.getItem('sahara_theme');
    if (storedTheme && storedTheme !== theme) {
      setTheme(storedTheme);
    }
  }, [location.pathname]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  useEffect(() => {
    // Generate persistent session ID for the user
    let existingSession = localStorage.getItem('sahara_session_id');
    if (!existingSession) {
      existingSession = 'session_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now();
      localStorage.setItem('sahara_session_id', existingSession);
    }
    setSessionId(existingSession);
  }, []);

  // Safety Quick Exit function
  const handleQuickExit = () => {
    // Replace current location instantly
    window.location.replace('https://weather.com');
  };

  const path = location.pathname;

  // Admin route – render completely outside the victim-facing shell
  if (path === '/admin') {
    return (
      <Routes>
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    );
  }

  return (
    <div className="app-shell">
      {/* 1. Safety Quick Exit Top Header Bar */}
      <header className="safety-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#cbd5e1', fontSize: '0.84rem' }}>
          <EyeOff size={16} color="#38bdf8" />
          <span>Privacy Protection Mode</span>
        </div>

        <button onClick={handleQuickExit} className="quick-exit-btn">
          <ExternalLink size={14} /> QUICK EXIT / HIDE PAGE
        </button>
      </header>

      {/* 2. Emergency Helpline Banner */}
      <div className="helpline-bar">
        <a href="tel:112" className="helpline-chip">
          <PhoneCall size={14} color="#f43f5e" /> Emergency Police: <strong>112</strong>
        </a>
        <a href="tel:181" className="helpline-chip">
          <PhoneCall size={14} color="#818cf8" /> Women Helpline: <strong>181 / 14490</strong>
        </a>
        <a href="tel:1930" className="helpline-chip">
          <PhoneCall size={14} color="#fbbf24" /> Cyber Fraud: <strong>1930</strong>
        </a>
      </div>

      {/* 3. Main Navigation Header */}
      <nav className="nav-bar">
        <div className="nav-container">
          <Link to="/" className="brand-logo">
            <span>🛡️ Sahara</span>
            <span className="brand-badge">SUPPORT NETWORK</span>
          </Link>

          <div className="nav-links">
            <button
              onClick={() => navigate('/')}
              className={`nav-tab ${path === '/' ? 'active' : ''}`}
            >
              <AlertCircle size={18} /> Emergency SOS
            </button>

            <button
              onClick={() => navigate('/chat')}
              className={`nav-tab ${path === '/chat' ? 'active' : ''}`}
            >
              <MessageSquareText size={18} /> AI Assistant
            </button>

            <button
              onClick={() => navigate('/draft')}
              className={`nav-tab ${path === '/draft' ? 'active' : ''}`}
            >
              <FileText size={18} /> Complaint Generator
            </button>

            <button
              onClick={() => navigate('/helpers')}
              className={`nav-tab ${path === '/helpers' || path === '/directory' ? 'active' : ''}`}
            >
              <Users size={18} /> Helper Directory
            </button>
          </div>

          <button
            id="theme-toggle-btn"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? '🌙' : '☀️'}
          </button>
        </div>
      </nav>

      {/* 4. Active Screen View */}
      <main className="main-content">
        <Routes>
          <Route path="/" element={<EntryScreen />} />
          <Route path="/chat" element={<ChatScreen sessionId={sessionId} />} />
          <Route path="/draft" element={<DraftGeneratorScreen sessionId={sessionId} />} />
          <Route path="/helpers" element={<HelperDirectoryScreen sessionId={sessionId} />} />
          <Route path="/directory" element={<HelperDirectoryScreen sessionId={sessionId} />} />
          <Route path="/become-helper" element={<HelperApplicationScreen />} />
        </Routes>
        {/* /admin is handled above, outside this shell */}
      </main>

      {/* 5. Minimal Discreet Footer */}
      <footer 
        style={{ 
          textAlign: 'center', 
          padding: '1rem', 
          fontSize: '0.8rem', 
          color: 'var(--text-muted)', 
          borderTop: '1px solid var(--border-subtle)',
          marginTop: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.4rem'
        }}
      >
        <div>
          Sahara Support Platform • Grounded AI Legal Guidance & Verification • Confidential & Anonymized
        </div>
        <div>
          <Link
            to="/become-helper"
            id="footer-become-helper-link"
            style={{
              color: 'var(--text-muted)',
              fontSize: '0.78rem',
              textDecoration: 'none',
              transition: 'color 0.2s',
            }}
            className="footer-helper-link"
          >
            Become a helper
          </Link>
        </div>
      </footer>
    </div>
  );
}

import React, { useState, useEffect, createContext } from 'react';
import { Routes, Route, useNavigate, useLocation, Link } from 'react-router-dom';
import { PhoneCall, ExternalLink, MessageSquareText, FileText, Users, AlertCircle, EyeOff, LockKeyhole } from 'lucide-react';
import EntryScreen from './components/EntryScreen';
import ChatScreen from './components/ChatScreen';
import DraftGeneratorScreen from './components/DraftGeneratorScreen';
import HelperDirectoryScreen from './components/HelperDirectoryScreen';
import HelperApplicationScreen from './components/HelperApplicationScreen';
import AdminDashboard from './components/AdminDashboard';
import HelperPortal from './components/HelperPortal';
import PolicePortal from './components/PolicePortal';
import AdminPoliceRecords from './components/AdminPoliceRecords';
import PrivateChatScreen from './components/PrivateChatScreen';
import PrivacyScreen from './components/PrivacyScreen';
import { EmergencyModalProvider, useEmergencyModal, isMobileDevice } from './components/EmergencyModal';

// ── Conversation context ───────────────────────────────────────────────────────
// Holds { conversationId, secret } in plain React state ONLY.
// NEVER written to localStorage / sessionStorage / cookies / URL.
// A page refresh clears it automatically.
export const ConversationContext = createContext({
  conversationId: null,
  secret: null,
  setConversation: () => {},
});

export default function App() {
  const [conversation, setConversation] = useState({ conversationId: null, secret: null });

  const ctxValue = {
    conversationId: conversation.conversationId,
    secret:         conversation.secret,
    setConversation: ({ conversationId, secret }) => setConversation({ conversationId, secret }),
  };

  return (
    <ConversationContext.Provider value={ctxValue}>
      <EmergencyModalProvider>
        <AppShell />
      </EmergencyModalProvider>
    </ConversationContext.Provider>
  );
}

function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const [sessionId, setSessionId] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('sahara_theme') || 'dark');
  const { openEmergencyModal } = useEmergencyModal();
  const isMobile = isMobileDevice();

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

  const [copiedChip, setCopiedChip] = useState(null);

  const handleCopyChip = (number, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(number);
    } else {
      const el = document.createElement('textarea');
      el.value = number;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedChip(number);
    setTimeout(() => {
      setCopiedChip(null);
    }, 2000);
  };

  // Safety Quick Exit function
  const handleQuickExit = () => {
    const target = 'https://weather.com';
    // Never let a "Leave site?" prompt slow the exit down
    window.__saharaQuickExit = true;
    // Leave nothing behind on this device: stored ids and preferences, and the clipboard
    try {
      localStorage.removeItem('sahara_session_id');
      localStorage.removeItem('sahara_theme');
    } catch (e) { /* ignore */ }
    try {
      if (navigator.clipboard) navigator.clipboard.writeText(' ').catch(() => {});
    } catch (e) { /* ignore */ }
    // Return to the first Sahara entry, then replace it with the exit destination.
    const idx = window.history.state && Number.isInteger(window.history.state.idx)
      ? window.history.state.idx
      : 0;

    if (idx > 0) {
      let fallbackTimer;

      const finishExit = () => {
        clearTimeout(fallbackTimer);
        window.location.replace(target);
      };

      window.addEventListener('popstate', finishExit, { once: true });
      window.history.go(-idx);

      // Fallback in case the browser does not dispatch the expected event.
      fallbackTimer = setTimeout(() => {
        window.removeEventListener('popstate', finishExit);
        window.location.replace(target);
      }, 1500);
    } else {
      window.location.replace(target);
    }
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

  // Helper portal - also rendered outside the victim-facing shell
  if (path === '/helper') {
    return (
      <Routes>
        <Route path="/helper" element={<HelperPortal />} />
      </Routes>
    );
  }

  // Police section advisor - also rendered outside the victim-facing shell.
  // Deliberately not linked from any victim page.
  if (path === '/police') {
    return (
      <Routes>
        <Route path="/police" element={<PolicePortal />} />
      </Routes>
    );
  }

  // Admin view of police advisor records (metadata only, never the facts)
  if (path === '/admin/police') {
    return (
      <Routes>
        <Route path="/admin/police" element={<AdminPoliceRecords />} />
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
        <div className="helpline-chip">
          {isMobile ? (
            <a href="tel:112" className="helpline-link">
              <PhoneCall size={13} color="#f43f5e" /> Emergency Police: <strong>112</strong>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openEmergencyModal('112')}
              className="helpline-link helpline-link-btn"
            >
              <PhoneCall size={13} color="#f43f5e" /> Emergency Police: <strong>112</strong>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => handleCopyChip('112', e)}
            className={`helpline-copy-btn ${copiedChip === '112' ? 'copied' : ''}`}
            title="Copy 112 to clipboard"
          >
            {copiedChip === '112' ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="helpline-chip">
          {isMobile ? (
            <a href="tel:181" className="helpline-link">
              <PhoneCall size={13} color="#818cf8" /> Women Helpline: <strong>181</strong>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openEmergencyModal('181')}
              className="helpline-link helpline-link-btn"
            >
              <PhoneCall size={13} color="#818cf8" /> Women Helpline: <strong>181</strong>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => handleCopyChip('181', e)}
            className={`helpline-copy-btn ${copiedChip === '181' ? 'copied' : ''}`}
            title="Copy 181 to clipboard"
          >
            {copiedChip === '181' ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="helpline-chip">
          {isMobile ? (
            <a href="tel:14490" className="helpline-link">
              <PhoneCall size={13} color="#818cf8" /> Women Helpline: <strong>14490</strong>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openEmergencyModal('14490')}
              className="helpline-link helpline-link-btn"
            >
              <PhoneCall size={13} color="#818cf8" /> Women Helpline: <strong>14490</strong>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => handleCopyChip('14490', e)}
            className={`helpline-copy-btn ${copiedChip === '14490' ? 'copied' : ''}`}
            title="Copy 14490 to clipboard"
          >
            {copiedChip === '14490' ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="helpline-chip">
          {isMobile ? (
            <a href="tel:1930" className="helpline-link">
              <PhoneCall size={13} color="#fbbf24" /> Cyber Fraud: <strong>1930</strong>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openEmergencyModal('1930')}
              className="helpline-link helpline-link-btn"
            >
              <PhoneCall size={13} color="#fbbf24" /> Cyber Fraud: <strong>1930</strong>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => handleCopyChip('1930', e)}
            className={`helpline-copy-btn ${copiedChip === '1930' ? 'copied' : ''}`}
            title="Copy 1930 to clipboard"
          >
            {copiedChip === '1930' ? 'Copied' : 'Copy'}
          </button>
        </div>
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

            <button
              onClick={() => navigate('/private-chat')}
              className={`nav-tab ${path === '/private-chat' ? 'active' : ''}`}
            >
              <LockKeyhole size={18} /> Private Chat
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
        {['/', '/helpers', '/directory', '/private-chat'].includes(path) && (
          <div
            style={{
              display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '0.7rem 1rem',
              marginBottom: '1rem', borderRadius: 10, background: 'rgba(245,158,11,0.1)',
              border: '1px solid rgba(245,158,11,0.35)', color: 'var(--text-secondary)',
              fontSize: '0.84rem', lineHeight: 1.5,
            }}
          >
            <EyeOff size={16} color="#d97706" style={{ flexShrink: 0, marginTop: 3 }} />
            <span>
              Using a shared or monitored device? Open Sahara in a private window, where browser extensions are usually off,
              and write your private code down instead of copying it.{' '}
              <Link to="/privacy" style={{ color: 'var(--accent-primary)' }}>How we protect your privacy</Link>
            </span>
          </div>
        )}
        <Routes>
          <Route path="/" element={<EntryScreen onEmergencyClick={openEmergencyModal} />} />
          <Route path="/chat" element={<ChatScreen sessionId={sessionId} />} />
          <Route path="/draft" element={<DraftGeneratorScreen sessionId={sessionId} />} />
          <Route path="/helpers" element={<HelperDirectoryScreen sessionId={sessionId} />} />
          <Route path="/directory" element={<HelperDirectoryScreen sessionId={sessionId} />} />
          <Route path="/become-helper" element={<HelperApplicationScreen />} />
          <Route path="/private-chat" element={<PrivateChatScreen />} />
          <Route path="/privacy" element={<PrivacyScreen />} />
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
          <span style={{ margin: '0 0.5rem', color: 'var(--text-muted)' }}>|</span>
          <Link
            to="/helper"
            style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textDecoration: 'none' }}
          >
            Helper login
          </Link>
          <span style={{ margin: '0 0.5rem', color: 'var(--text-muted)' }}>|</span>
          <Link
            to="/privacy"
            style={{ color: 'var(--text-muted)', fontSize: '0.78rem', textDecoration: 'none' }}
          >
            Privacy and safety
          </Link>
        </div>
      </footer>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Shield, PhoneCall, ExternalLink, MessageSquareText, FileText, Users, AlertCircle, EyeOff } from 'lucide-react';
import EntryScreen from './components/EntryScreen';
import ChatScreen from './components/ChatScreen';
import DraftGeneratorScreen from './components/DraftGeneratorScreen';
import HelperDirectoryScreen from './components/HelperDirectoryScreen';

export default function App() {
  const [activeTab, setActiveTab] = useState('entry');
  const [sessionId, setSessionId] = useState('');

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
          <a href="#" className="brand-logo" onClick={() => setActiveTab('entry')}>
            <span>🛡️ Sahara</span>
            <span className="brand-badge">SUPPORT NETWORK</span>
          </a>

          <div className="nav-links">
            <button
              onClick={() => setActiveTab('entry')}
              className={`nav-tab ${activeTab === 'entry' ? 'active' : ''}`}
            >
              <AlertCircle size={18} /> Emergency SOS
            </button>

            <button
              onClick={() => setActiveTab('chat')}
              className={`nav-tab ${activeTab === 'chat' ? 'active' : ''}`}
            >
              <MessageSquareText size={18} /> AI Assistant
            </button>

            <button
              onClick={() => setActiveTab('draft')}
              className={`nav-tab ${activeTab === 'draft' ? 'active' : ''}`}
            >
              <FileText size={18} /> Complaint Generator
            </button>

            <button
              onClick={() => setActiveTab('directory')}
              className={`nav-tab ${activeTab === 'directory' ? 'active' : ''}`}
            >
              <Users size={18} /> Helper Directory
            </button>
          </div>
        </div>
      </nav>

      {/* 4. Active Screen View */}
      <main className="main-content">
        {activeTab === 'entry' && <EntryScreen setActiveTab={setActiveTab} />}
        {activeTab === 'chat' && <ChatScreen sessionId={sessionId} />}
        {activeTab === 'draft' && <DraftGeneratorScreen sessionId={sessionId} />}
        {activeTab === 'directory' && <HelperDirectoryScreen sessionId={sessionId} />}
      </main>

      {/* 5. Minimal Discreet Footer */}
      <footer 
        style={{ 
          textAlign: 'center', 
          padding: '1rem', 
          fontSize: '0.8rem', 
          color: 'var(--text-muted)', 
          borderTop: '1px solid var(--border-subtle)',
          marginTop: 'auto'
        }}
      >
        Sahara Support Platform • Grounded AI Legal Guidance & Verification • Confidential & Anonymized
      </footer>
    </div>
  );
}

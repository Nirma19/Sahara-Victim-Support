import { apiFetch } from '../api.js';
import React, { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users, ShieldCheck, Star, Search, LockKeyhole,
  CheckCircle2, AlertTriangle, Loader2, Key, Copy, Check,
  X, ShieldAlert, PhoneCall
} from 'lucide-react';
import { ConversationContext } from '../App';
import { useEmergencyModal, isMobileDevice } from './EmergencyModal';

// ─── Inline phone copy chip (mirrors App.jsx helpline-chip) ───────────────────
function PhoneCopyChip({ number, label, color }) {
  const [copied, setCopied] = useState(false);
  const { openEmergencyModal } = useEmergencyModal();
  const isMobile = isMobileDevice();

  const handleCopy = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(number);
    } else {
      const el = document.createElement('textarea');
      el.value = number;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <span className="helpline-chip" style={{ display: 'inline-flex', verticalAlign: 'middle' }}>
      {isMobile ? (
        <a href={`tel:${number}`} className="helpline-link">
          <PhoneCall size={12} color={color} />
          <strong style={{ color: 'var(--accent-warning)' }}>{number}</strong>
        </a>
      ) : (
        <button
          type="button"
          onClick={() => openEmergencyModal(number)}
          className="helpline-link helpline-link-btn"
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          <PhoneCall size={12} color={color} />
          <strong style={{ color: 'var(--accent-warning)' }}>{number}</strong>
        </button>
      )}
      <button
        type="button"
        onClick={handleCopy}
        className={`helpline-copy-btn ${copied ? 'copied' : ''}`}
        title={`Copy ${number}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  );
}

// ─── Start Conversation Modal ─────────────────────────────────────────────────
function StartConversationModal({ helper, onClose }) {
  const navigate = useNavigate();
  const { setConversation } = useContext(ConversationContext);

  // Form state
  const [confirmedAdult, setConfirmedAdult]   = useState(false);
  const [message, setMessage]                 = useState('');
  const [sending, setSending]                 = useState(false);
  const [sendError, setSendError]             = useState('');

  // Post-success code-disclosure state
  const [codeData, setCodeData]               = useState(null); // { conversationId, secret, urgent, emergency_banner }
  const [savedCode, setSavedCode]             = useState(false);
  const [codeCopied, setCodeCopied]           = useState(false);

  const msgLen   = message.length;
  const canSend  = confirmedAdult && msgLen > 0 && msgLen <= 1000;

  // ── Send ──
  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    setSendError('');
    try {
      const res = await apiFetch('/api/conversations/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          helper_id: helper.helper_id,
          message,
          confirmed_adult: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Show server detail for 400 / 404 / 422 / 429
        setSendError(data?.detail || 'Something went wrong. Please try again.');
        return;
      }
      setCodeData({
        conversationId:   data.conversation_id,
        secret:           data.secret,
        urgent:           data.urgent || false,
        emergency_banner: data.emergency_banner || '',
      });
    } catch {
      setSendError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  // ── Copy secret ──
  const handleCopySecret = () => {
    if (!codeData) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(codeData.secret);
    } else {
      const el = document.createElement('textarea');
      el.value = codeData.secret;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2500);
  };

  // ── Continue to chat ──
  const handleContinue = () => {
    if (!savedCode || !codeData) return;
    setConversation({ conversationId: codeData.conversationId, secret: codeData.secret });
    navigate('/private-chat');
    onClose();
  };

  // ── Close on backdrop ──
  const handleBackdropClick = (e) => {
    if (codeData) return; // never close while the private code is on screen
    if (e.target === e.currentTarget) onClose();
  };

  // ── Escape key ──
  React.useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape' && !codeData) onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, codeData]);

  // Warn before a refresh or tab close while the private code is on screen
  React.useEffect(() => {
    if (!codeData) return undefined;
    const warn = (e) => { if (window.__saharaQuickExit) return; e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [codeData]);

  return (
    <div className="convo-modal-overlay" onClick={handleBackdropClick} role="dialog" aria-modal="true">
      <div className="convo-modal-card">

        {/* ═══════════════════════════════════════════════════
            A) CODE DISCLOSURE (shown after success)
            ═══════════════════════════════════════════════════ */}
        {codeData ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Urgent emergency banner */}
            {codeData.urgent && codeData.emergency_banner && (
              <div className="emergency-inline-banner">
                <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{codeData.emergency_banner}</span>
              </div>
            )}

            {/* Title */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.3rem' }}>
                <Key size={22} color="var(--accent-primary)" />
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  Your private code
                </h3>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                Write this code down. It is the only way back into this conversation. We cannot recover it, and nothing is saved on this device. If you use Quick Exit before saving it, you can start a new conversation.
              </p>
            </div>

            {/* Secret display */}
            <div className="private-code-display">
              <span className="private-code-text">{codeData.secret}</span>
              <button
                id="copy-secret-btn"
                type="button"
                onClick={handleCopySecret}
                className={`private-code-copy-btn ${codeCopied ? 'copied' : ''}`}
                title="Copy your private code"
              >
                {codeCopied ? <><Check size={15} /> Copied!</> : <><Copy size={15} /> Copy</>}
              </button>
            </div>

            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5, marginTop: '-0.5rem' }}>
              Writing the code down is safer than copying it. A copied code can stay in your clipboard history,
              and some browser extensions can read it.
            </p>

            {/* Save checkbox */}
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem',
                cursor: 'pointer',
                padding: '0.85rem',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 8,
              }}
            >
              <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                type="checkbox"
                id="saved-code-checkbox"
                checked={savedCode}
                onChange={(e) => setSavedCode(e.target.checked)}
                style={{ marginTop: 3, width: 16, height: 16, flexShrink: 0, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                I have saved my code somewhere safe, such as a notebook or a secure note.
              </span>
            </label>

            {/* Continue button */}
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                id="continue-to-chat-btn"
                type="button"
                onClick={handleContinue}
                disabled={!savedCode}
                className="btn-primary"
                style={{ flex: 1, padding: '0.7rem' }}
              >
                <CheckCircle2 size={17} />
                Continue to conversation
              </button>
            </div>
          </div>
        ) : (
        /* ═══════════════════════════════════════════════════
            B) START FORM (default view)
            ═══════════════════════════════════════════════════ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {/* Header + close */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <LockKeyhole size={21} color="var(--accent-primary)" />
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Start a private conversation
                  </h3>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                  {helper.specialty}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', padding: '0.2rem', borderRadius: 6,
                  display: 'flex', alignItems: 'center', flexShrink: 0,
                }}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {/* Explanation */}
            <div style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              padding: '1rem 1.1rem',
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.6,
            }}>
              <p style={{ marginBottom: '0.75rem' }}>
                A private, text-only conversation with a verified helper. Helpers are not emergency services.{' '}
                <strong style={{ color: '#f87171' }}>If you are in danger, call 112.</strong>
              </p>
              <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <li>Do not share your full name, phone number or address unless you choose to.</li>
                <li>A Sahara helper will never ask you for money.</li>
                <li>
                  If you tell a helper about abuse of a child, the helper may be legally required to report it.
                </li>
                <li>
                  If a message is flagged, or you report a helper, a copy of the last few messages may be kept for review, even if you delete the conversation.
                </li>
              </ul>
            </div>

            {/* Age confirmation */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.65rem',
                  cursor: 'pointer',
                  padding: '0.75rem',
                  background: confirmedAdult ? 'rgba(99,102,241,0.07)' : 'var(--bg-input)',
                  border: confirmedAdult ? '1px solid rgba(99,102,241,0.35)' : '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  transition: 'all 0.2s',
                }}
              >
                <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                  type="checkbox"
                  id="confirm-adult-checkbox"
                  checked={confirmedAdult}
                  onChange={(e) => setConfirmedAdult(e.target.checked)}
                  style={{ marginTop: 3, width: 16, height: 16, flexShrink: 0, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                  I confirm I am 18 or older.
                </span>
              </label>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', paddingLeft: '0.25rem', lineHeight: 1.5 }}>
                Under 18? Please call Childline on{' '}
                <PhoneCopyChip number="1098" label="Childline" color="#818cf8" />
                {' '}(free, 24/7).
              </p>
            </div>

            {/* First message */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label
                  htmlFor="first-message-textarea"
                  style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}
                >
                  Your first message
                </label>
                <span style={{
                  fontSize: '0.78rem',
                  color: msgLen > 1000 ? '#f87171' : msgLen > 900 ? '#f59e0b' : 'var(--text-muted)',
                  fontVariantNumeric: 'tabular-nums',
                }}>
                  {msgLen} / 1000
                </span>
              </div>
              <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
                id="first-message-textarea"
                rows={4}
                value={message}
                onChange={(e) => { setMessage(e.target.value); setSendError(''); }}
                placeholder="Briefly describe what you need help with…"
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: msgLen > 1000 ? '1px solid #f87171' : '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  padding: '0.7rem 0.8rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  resize: 'vertical',
                  outline: 'none',
                  lineHeight: 1.55,
                  transition: 'border-color 0.2s',
                }}
              />
            </div>

            {/* Error */}
            {sendError && (
              <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.45rem',
                background: 'rgba(239,68,68,0.08)',
                border: '1px solid rgba(239,68,68,0.25)',
                borderRadius: 8,
                padding: '0.65rem 0.8rem',
                color: '#f87171',
                fontSize: '0.84rem',
                lineHeight: 1.45,
              }}>
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                {sendError}
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary"
                style={{ padding: '0.6rem 1.2rem', fontSize: '0.88rem' }}
              >
                Cancel
              </button>
              <button
                id="send-first-message-btn"
                type="button"
                onClick={handleSend}
                disabled={!canSend || sending}
                className="btn-primary"
                style={{ padding: '0.6rem 1.4rem', fontSize: '0.88rem' }}
              >
                {sending ? (
                  <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Sending…</>
                ) : (
                  <><LockKeyhole size={16} /> Send</>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main HelperDirectoryScreen ───────────────────────────────────────────────
export default function HelperDirectoryScreen() {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm]         = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [languageFilter, setLanguageFilter]   = useState('ALL');

  // Modal state
  const [startHelper, setStartHelper] = useState(null);

  React.useEffect(() => { fetchHelpers(); }, []);

  const fetchHelpers = async () => {
    setLoading(true);
    try {
      const res  = await apiFetch('/api/helpers');
      const data = await res.json();
      setHelpers(data || []);
    } catch (err) {
      console.error('Failed to load helpers', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredHelpers = helpers.filter((h) => {
    const matchesSearch =
      h.specialty.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.languages.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSpecialty =
      specialtyFilter === 'ALL' || h.specialty.toLowerCase().includes(specialtyFilter.toLowerCase());
    const matchesLang =
      languageFilter === 'ALL' || h.languages.toLowerCase().includes(languageFilter.toLowerCase());
    return matchesSearch && matchesSpecialty && matchesLang;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* "Already have a code?" link */}
      <div style={{ textAlign: 'right' }}>
        <Link
          to="/private-chat"
          style={{
            fontSize: '0.82rem',
            color: 'var(--text-muted)',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem',
            transition: 'color 0.2s',
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}
        >
          <LockKeyhole size={13} />
          Already have a private code? Open your conversation
        </Link>
      </div>

      {/* Header */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <Users size={24} color="var(--accent-warning)" />
          <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--text-primary)' }}>
            Verified Helper Directory (Anonymized)
          </h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '750px' }}>
          Browse vetted counselors, legal aid experts, and cyber support specialists. To protect victim and helper privacy, all listings remain <strong>strictly anonymized</strong>.
        </p>

        {/* Filter Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              type="text"
              placeholder="Search specialty or language..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.6rem 0.6rem 0.6rem 2.4rem', color: 'var(--text-primary)', fontSize: '0.88rem', outline: 'none' }}
            />
          </div>

          {/* Specialty */}
          <select value={specialtyFilter} onChange={(e) => setSpecialtyFilter(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.6rem', color: 'var(--text-primary)', fontSize: '0.88rem', outline: 'none' }}>
            <option value="ALL">All Specialties</option>
            <option value="Legal">Legal Aid &amp; Cyber Law</option>
            <option value="Counselor">Psychological Counselor</option>
            <option value="Cyber">Cyber Crime Specialist</option>
            <option value="Shelter">Emergency Shelter</option>
          </select>

          {/* Language */}
          <select value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)} style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.6rem', color: 'var(--text-primary)', fontSize: '0.88rem', outline: 'none' }}>
            <option value="ALL">All Languages</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Tamil">Tamil</option>
            <option value="Telugu">Telugu</option>
            <option value="Marathi">Marathi</option>
          </select>
        </div>
      </div>

      {/* Directory Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <Loader2 size={32} className="spin" style={{ margin: '0 auto 1rem', animation: 'spin 1s linear infinite' }} />
          Loading verified helper directory...
        </div>
      ) : filteredHelpers.length === 0 ? (
        <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No helpers found matching your current filter criteria. Try clearing search filters.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
          {filteredHelpers.map((h) => (
            <div key={h.helper_id} className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                {/* Badge row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span className="badge badge-emerald">
                    <ShieldCheck size={14} /> Verified Specialist
                  </span>

                </div>

                {/* Specialty */}
                <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                  {h.specialty}
                </h3>

                {/* Languages */}
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
                  💬 Languages: <strong style={{ color: 'var(--text-primary)' }}>{h.languages}</strong>
                </p>

                {/* Rating display (read-only — interactions removed) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1.25rem' }}>
                  <Star size={16} color="#fbbf24" fill="#fbbf24" />
                  <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                    {h.average_rating !== null ? h.average_rating : 'New'}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ({h.total_ratings} {h.total_ratings === 1 ? 'review' : 'reviews'})
                  </span>
                </div>
              </div>

              {/* Action button — only "Start private conversation" */}
              <button
                id={`start-convo-btn-${h.helper_id.substring(0, 8)}`}
                onClick={() => setStartHelper(h)}
                className="btn-primary"
                style={{ width: '100%', padding: '0.6rem', fontSize: '0.86rem' }}
              >
                <LockKeyhole size={16} />
                Start private conversation
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Slim Banner: Become a Helper */}
      <div
        className="glass-card"
        style={{
          padding: '0.85rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-sm)',
        }}
      >
        <Link
          to="/become-helper"
          style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <span>Want to help? Apply to join as a verified helper</span>
        </Link>
        <Link
          to="/become-helper"
          className="btn-secondary"
          style={{ textDecoration: 'none', padding: '0.4rem 0.95rem', fontSize: '0.82rem', fontWeight: '600', whiteSpace: 'nowrap' }}
        >
          Apply to join &rarr;
        </Link>
      </div>

      {/* Start Conversation Modal */}
      {startHelper && (
        <StartConversationModal
          helper={startHelper}
          onClose={() => setStartHelper(null)}
        />
      )}
    </div>
  );
}

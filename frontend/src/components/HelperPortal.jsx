import { apiFetch } from '../api.js';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LockKeyhole, LogOut, Eye, EyeOff, Send, Loader2,
  AlertTriangle, ShieldAlert, Inbox,
} from 'lucide-react';

// The login token lives ONLY in React memory. Refreshing the page logs the
// helper out. It is never written to localStorage, sessionStorage, cookies,
// the URL or the console.

const ENDED = ['declined', 'closed', 'expired'];
const MAX_CHARS = 1000;

const STATUS_INFO = {
  pending: { label: 'New request', color: '#d97706', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)' },
  active: { label: 'Active', color: '#10b981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.4)' },
  declined: { label: 'Declined', color: 'var(--text-muted)', bg: 'var(--bg-input)', border: 'var(--border-subtle)' },
  closed: { label: 'Closed', color: 'var(--text-muted)', bg: 'var(--bg-input)', border: 'var(--border-subtle)' },
  expired: { label: 'Expired', color: 'var(--text-muted)', bg: 'var(--bg-input)', border: 'var(--border-subtle)' },
};

const inputStyle = {
  width: '100%',
  background: 'var(--bg-input)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 8,
  padding: '0.7rem 0.8rem',
  color: 'var(--text-primary)',
  fontSize: '0.92rem',
  outline: 'none',
  lineHeight: 1.5,
};

const errorBoxStyle = {
  display: 'flex', alignItems: 'flex-start', gap: '0.45rem',
  background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
  borderRadius: 8, padding: '0.65rem 0.8rem', color: '#f87171',
  fontSize: '0.84rem', lineHeight: 1.45,
};

function detailText(detail, fallback) {
  return typeof detail === 'string' && detail ? detail : fallback;
}

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await apiFetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { data = {}; }
  return { ok: res.ok, status: res.status, data };
}

function timeAgo(ts) {
  if (!ts) return '';
  const s = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function Pill({ status }) {
  const info = STATUS_INFO[status] || STATUS_INFO.closed;
  return (
    <span
      style={{
        fontSize: '0.74rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: 9999,
        color: info.color, background: info.bg, border: `1px solid ${info.border}`, whiteSpace: 'nowrap',
      }}
    >
      {info.label}
    </span>
  );
}

function UrgentPill() {
  return (
    <span
      style={{
        fontSize: '0.74rem', fontWeight: 800, padding: '0.2rem 0.6rem', borderRadius: 9999,
        color: '#ffffff', background: '#dc2626', whiteSpace: 'nowrap',
      }}
    >
      URGENT
    </span>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
function HelperLogin({ onLoggedIn, notice }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!username.trim() || !password || busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, data } = await api('/api/helper/login', {
        method: 'POST',
        body: { username: username.trim().toLowerCase(), password },
      });
      if (!ok) {
        setError(detailText(data.detail, 'Could not log in. Please try again.'));
        return;
      }
      setPassword('');
      onLoggedIn(data.token);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.75rem', maxWidth: 440, margin: '3rem auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <LockKeyhole size={22} color="var(--accent-primary)" />
        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>Helper login</h2>
      </div>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        For verified Sahara helpers only. Use the username and password you chose when you applied.
      </p>
      {notice && (
        <div style={{ ...errorBoxStyle, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', color: 'var(--text-secondary)' }}>
          <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
          {notice}
        </div>
      )}
      <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
        type="text"
        value={username}
        onChange={(e) => { setUsername(e.target.value.toLowerCase()); setError(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
        placeholder="Username"
        autoComplete="username"
        spellCheck={false}
        style={inputStyle}
      />
      <div style={{ position: 'relative' }}>
        <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
          type={show ? 'text' : 'password'}
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder="Password"
          autoComplete="current-password"
          style={{ ...inputStyle, paddingRight: '2.75rem' }}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          style={{
            position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)',
            display: 'flex', alignItems: 'center', padding: 4,
          }}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={!username.trim() || !password || busy}
        className="btn-primary"
        style={{ padding: '0.65rem' }}
      >
        {busy ? (
          <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Logging in...</>
        ) : (
          <><LockKeyhole size={16} /> Log in</>
        )}
      </button>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
        Not a helper yet? <a href="/become-helper" style={{ color: 'var(--accent-primary)' }}>Apply to join</a>.
        {' '}Looking for support? <a href="/" style={{ color: 'var(--accent-primary)' }}>Go to the main site</a>.
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// One conversation
// ---------------------------------------------------------------------------
function HelperThread({ token, conversationId, onAuthLost, onChanged, onBack }) {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('pending');
  const [urgent, setUrgent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [fatal, setFatal] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [flagNotice, setFlagNotice] = useState('');
  const [acting, setActing] = useState(false);

  const lastIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const endedRef = useRef(false);
  const bottomRef = useRef(null);

  const ended = ENDED.includes(status);
  useEffect(() => { endedRef.current = ended; }, [ended]);

  const fetchThread = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const { ok, status: code, data } = await api(
        `/api/helper/conversations/${conversationId}?after_id=${lastIdRef.current}`,
        { token }
      );
      if (code === 401 || code === 403) { onAuthLost(); return; }
      if (code === 404) {
        setFatal('This conversation no longer exists. The person may have deleted it.');
        return;
      }
      if (!ok) return;
      setStatus(data.status);
      setUrgent(Boolean(data.urgent));
      const incoming = data.messages || [];
      if (incoming.length > 0) {
        lastIdRef.current = incoming[incoming.length - 1].id;
        setMessages((prev) => {
          const known = new Set(prev.map((m) => m.id));
          return [...prev, ...incoming.filter((m) => !known.has(m.id))];
        });
      }
    } catch {
      // network hiccup: the next poll will try again
    } finally {
      inFlightRef.current = false;
    }
  }, [conversationId, token, onAuthLost]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await fetchThread();
      if (!cancelled) setLoaded(true);
    })();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (endedRef.current) return;
      fetchThread();
    }, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [fetchThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending || ended) return;
    setSending(true);
    setError('');
    try {
      const { ok, status: code, data } = await api(
        `/api/helper/conversations/${conversationId}/send`,
        { method: 'POST', token, body: { message: text } }
      );
      if (code === 401 || code === 403) { onAuthLost(); return; }
      if (!ok) {
        setError(detailText(data.detail, 'Could not send your message. Please try again.'));
        return;
      }
      if (data.caution) {
        setFlagNotice(
          'Your last message triggered the automatic safety check. The person saw a reminder and administrators may review it. ' +
          'Remember: never ask for money, personal details or photos, never share phone numbers or links, and never arrange to meet.'
        );
      } else {
        setFlagNotice('');
      }
      setInput('');
      await fetchThread();
      onChanged();
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const act = async (action) => {
    if (acting) return;
    setActing(true);
    setError('');
    try {
      const { ok, status: code, data } = await api(
        `/api/helper/conversations/${conversationId}/${action}`,
        { method: 'POST', token }
      );
      if (code === 401 || code === 403) { onAuthLost(); return; }
      if (!ok) {
        setError(detailText(data.detail, 'That did not work. Please try again.'));
        return;
      }
      await fetchThread();
      onChanged();
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setActing(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      <div className="glass-card" style={{ padding: '0.9rem 1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Anonymous person</strong>
          <Pill status={status} />
          {urgent && <UrgentPill />}
        </div>
        <button type="button" onClick={onBack} className="btn-secondary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}>
          Close view
        </button>
      </div>

      {urgent && (
        <div className="emergency-inline-banner">
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>
            This person used words that suggest immediate danger. If it is safe to do so, mention 112 (emergency) and 181 (women&apos;s helpline).
          </span>
        </div>
      )}

      <details style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Helper Code of Conduct (read before replying)</summary>
        <ul style={{ paddingLeft: '1.2rem', marginTop: '0.4rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          <li>Never ask for money, fees or gifts.</li>
          <li>Never ask for photos or personal details such as address or workplace.</li>
          <li>Do not share your phone number or links, or move to another app.</li>
          <li>Do not arrange to meet in person.</li>
          <li>If the person tells you about abuse of a child, the law may require you to report it to the police or Childline.</li>
          <li>Messages that are flagged or reported may be reviewed by administrators.</li>
        </ul>
      </details>

      <div
        className="glass-card"
        style={{ padding: '1rem', height: '48vh', minHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
      >
        {!loaded && !fatal && (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
            <Loader2 size={26} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        )}
        {fatal && (
          <div style={{ ...errorBoxStyle, flexDirection: 'column', gap: '0.6rem' }}>
            <span>{fatal}</span>
            <button type="button" onClick={onBack} className="btn-secondary" style={{ alignSelf: 'flex-start', padding: '0.4rem 0.9rem' }}>
              Back to inbox
            </button>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender === 'helper';
          return (
            <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start' }}>
              <div
                style={{
                  maxWidth: '82%', padding: '0.7rem 0.95rem',
                  borderRadius: mine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: mine ? 'var(--accent-primary)' : 'var(--bg-input)',
                  color: mine ? '#ffffff' : 'var(--text-primary)',
                  border: mine ? 'none' : '1px solid var(--border-subtle)',
                  whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.93rem', lineHeight: 1.5,
                }}
              >
                {m.text}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {mine ? 'You' : 'Person'} &middot; {formatTime(m.created_at)}
              </span>
              {mine && m.caution && (
                <div
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: '0.4rem', maxWidth: '82%', marginTop: 4,
                    padding: '0.5rem 0.7rem', borderRadius: 8, background: 'rgba(245,158,11,0.12)',
                    border: '1px solid rgba(245,158,11,0.35)', color: 'var(--text-secondary)',
                    fontSize: '0.78rem', lineHeight: 1.45,
                  }}
                >
                  <AlertTriangle size={14} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Flagged by the safety check. The person saw: {m.caution}</span>
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {flagNotice && (
        <div style={{ ...errorBoxStyle, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', color: 'var(--text-secondary)' }}>
          <AlertTriangle size={15} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
          {flagNotice}
        </div>
      )}
      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      {status === 'pending' && loaded && (
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          New request. Sending a reply accepts it. If you cannot help, decline so the person can try another helper.
        </div>
      )}

      {ended ? (
        <div className="glass-card" style={{ padding: '0.9rem 1.1rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          This conversation has ended.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end' }}>
            <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              rows={2}
              maxLength={MAX_CHARS}
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(''); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              placeholder="Type your reply. Enter sends, Shift+Enter adds a new line."
              style={{ ...inputStyle, resize: 'none', flex: 1 }}
            />
            <button
              type="button"
              onClick={send}
              disabled={!input.trim() || sending}
              className="btn-primary"
              style={{ padding: '0.7rem 1rem' }}
              aria-label="Send reply"
            >
              {sending ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={18} />}
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {status === 'pending' && (
                <button type="button" onClick={() => act('decline')} disabled={acting} className="btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
                  Decline request
                </button>
              )}
              {status === 'active' && (
                <button type="button" onClick={() => act('close')} disabled={acting} className="btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
                  Close conversation
                </button>
              )}
            </div>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{input.length} / {MAX_CHARS}</span>
          </div>
        </div>
      )}
    </div>
  );
}


function HelperAccountSettings({ token, onAuthLost, onUsernameUpdated }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [username, setUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const submit = async () => {
    if (busy) return;
    if (!currentPassword) {
      setError('Enter your current password to confirm changes.');
      return;
    }
    if (!username.trim() && !newPassword) {
      setError('Enter a new username or a new password.');
      return;
    }

    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const body = { current_password: currentPassword };
      if (username.trim()) body.username = username.trim().toLowerCase();
      if (newPassword) body.new_password = newPassword;

      const { ok, status, data } = await api('/api/helper/account', {
        method: 'PATCH',
        token,
        body,
      });

      if (status === 401 && data.detail === 'Current password is incorrect.') {
        setError(detailText(data.detail, 'Could not update account settings.'));
        return;
      }
      if (status === 401 || status === 403) {
        onAuthLost();
        return;
      }
      if (!ok) {
        setError(detailText(data.detail, 'Could not update account settings.'));
        return;
      }

      if (data.sessions_invalidated) {
        setCurrentPassword('');
        setUsername('');
        setNewPassword('');
        onAuthLost('Password updated successfully. Your session was ended for security. Please log in with your new password.');
        return;
      }

      if (data.username) onUsernameUpdated(data.username);
      setCurrentPassword('');
      setUsername('');
      setNewPassword('');
      setSuccess('Account settings updated successfully.');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      <div style={{ fontWeight: 750, color: 'var(--text-primary)' }}>Account settings</div>
      <div style={{ position: 'relative' }}>
        <input
        data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
          type={showCurrentPassword ? 'text' : 'password'}
          value={currentPassword}
          onChange={(e) => { setCurrentPassword(e.target.value); setError(''); }}
          placeholder="Current password (required)"
          autoComplete="current-password"
          style={{ ...inputStyle, paddingRight: '2.75rem' }}
        />
        <button type="button"
          onClick={() => setShowCurrentPassword((s) => !s)}
          aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
          title={showCurrentPassword ? 'Hide password' : 'Show password'}
          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 4 }}
        >
          {showCurrentPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <input
        data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
        type="text"
        value={username}
        onChange={(e) => { setUsername(e.target.value.toLowerCase()); setError(''); }}
        placeholder="New username (optional)"
        autoComplete="username"
        spellCheck={false}
        style={inputStyle}
      />
      <div style={{ position: 'relative' }}>
        <input
        data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
          type={showNewPassword ? 'text' : 'password'}
          value={newPassword}
          onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
          placeholder="New password (optional)"
          autoComplete="new-password"
          style={{ ...inputStyle, paddingRight: '2.75rem' }}
        />
        <button type="button"
          onClick={() => setShowNewPassword((s) => !s)}
          aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
          title={showNewPassword ? 'Hide password' : 'Show password'}
          style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 4 }}
        >
          {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
        Username: 4–30 lowercase letters, numbers, dots or underscores. Password: 10–100 characters. Changing your password ends all active sessions.
      </div>
      {error && <div style={errorBoxStyle}><AlertTriangle size={15} />{error}</div>}
      {success && <div style={{ fontSize: '0.84rem', color: '#10b981' }}>{success}</div>}
      <button type="button" onClick={submit} disabled={busy || !currentPassword} className="btn-primary" style={{ padding: '0.6rem' }}>
        {busy ? 'Updating...' : 'Update account'}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inbox
// ---------------------------------------------------------------------------
function HelperHome({ token, onLogout, onAuthLost }) {
  const [me, setMe] = useState(null);
  const [convos, setConvos] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [showAccountSettings, setShowAccountSettings] = useState(false);

  const loadList = useCallback(async () => {
    try {
      const { ok, status, data } = await api('/api/helper/conversations', { token });
      if (status === 401 || status === 403) { onAuthLost(); return; }
      if (!ok) {
        setListError(detailText(data.detail, 'Could not load your conversations.'));
        return;
      }
      setListError('');
      setConvos(Array.isArray(data) ? data : []);
    } catch {
      setListError('Could not reach the server.');
    } finally {
      setLoadingList(false);
    }
  }, [token, onAuthLost]);

  useEffect(() => {
    (async () => {
      try {
        const { ok, status, data } = await api('/api/helper/me', { token });
        if (status === 401 || status === 403) { onAuthLost(); return; }
        if (ok) setMe(data);
      } catch {
        // the inbox will show a connection error on its own
      }
    })();
  }, [token, onAuthLost]);

  useEffect(() => {
    loadList();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadList();
    }, 10000);
    return () => clearInterval(timer);
  }, [loadList]);

  const counts = {
    all: convos.length,
    pending: convos.filter((c) => c.status === 'pending').length,
    active: convos.filter((c) => c.status === 'active').length,
    ended: convos.filter((c) => ENDED.includes(c.status)).length,
  };
  const visible = convos.filter((c) => {
    if (filter === 'all') return true;
    if (filter === 'ended') return ENDED.includes(c.status);
    return c.status === filter;
  });

  const chips = [
    ['all', 'All'], ['pending', 'New requests'], ['active', 'Active'], ['ended', 'Ended'],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
            {me ? `Welcome, ${me.name}` : 'Helper inbox'}
          </div>
          {me && (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              {me.specialty} &middot; {me.languages}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setShowAccountSettings((v) => !v)} className="btn-secondary" style={{ padding: '0.45rem 0.95rem', fontSize: '0.84rem' }}>
            Account settings
          </button>
          <button type="button" onClick={onLogout} className="btn-secondary" style={{ padding: '0.45rem 0.95rem', fontSize: '0.84rem' }}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </div>

      {showAccountSettings && (
        <HelperAccountSettings
          token={token}
          onAuthLost={onAuthLost}
          onUsernameUpdated={(username) => setMe((current) => current ? { ...current, username } : current)}
        />
      )}

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Left: list */}
        <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {chips.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                style={{
                  cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600, padding: '0.3rem 0.7rem', borderRadius: 9999,
                  border: filter === key ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                  background: filter === key ? 'rgba(99,102,241,0.12)' : 'var(--bg-input)',
                  color: 'var(--text-primary)',
                }}
              >
                {label} ({counts[key]})
              </button>
            ))}
          </div>

          {listError && (
            <div style={errorBoxStyle}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              {listError}
            </div>
          )}

          {loadingList ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
              <Loader2 size={26} style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          ) : visible.length === 0 ? (
            <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              <Inbox size={22} style={{ marginBottom: 6 }} />
              <div>No conversations here yet. New requests appear within a few seconds.</div>
            </div>
          ) : (
            visible.map((c) => (
              <button
                key={c.conversation_id}
                type="button"
                onClick={() => setSelectedId(c.conversation_id)}
                className="glass-card"
                style={{
                  textAlign: 'left', cursor: 'pointer', padding: '0.85rem 1rem', width: '100%',
                  border: selectedId === c.conversation_id ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                  display: 'flex', flexDirection: 'column', gap: '0.4rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Pill status={c.status} />
                  {c.urgent && <UrgentPill />}
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>
                    {timeAgo(c.last_activity)}
                  </span>
                </div>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.45, wordBreak: 'break-word' }}>
                  {c.preview || '(no message)'}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Right: thread */}
        <div style={{ flex: '2 1 420px', minWidth: 0 }}>
          {selectedId ? (
            <HelperThread
              key={selectedId}
              token={token}
              conversationId={selectedId}
              onAuthLost={onAuthLost}
              onChanged={loadList}
              onBack={() => setSelectedId(null)}
            />
          ) : (
            <div className="glass-card" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Select a conversation to read and reply.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('sahara_theme', next);
}

export default function HelperPortal() {
  const [token, setToken] = useState(null);
  const [notice, setNotice] = useState('');

  const onAuthLost = useCallback((reason) => {
    setToken(null);
    setNotice(reason || 'Your session ended. Please log in again.');
  }, []);

  const onLogout = async () => {
    const current = token;
    setToken(null);
    setNotice('');
    if (current) {
      try { await api('/api/helper/logout', { method: 'POST', token: current }); } catch { /* ignore */ }
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.1rem' }}>
          Sahara Helper Portal
        </div>
        <button type="button" onClick={toggleTheme} className="btn-secondary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}>
          Switch theme
        </button>
      </div>
      {token ? (
        <HelperHome token={token} onLogout={onLogout} onAuthLost={onAuthLost} />
      ) : (
        <HelperLogin
          notice={notice}
          onLoggedIn={(t) => { setNotice(''); setToken(t); }}
        />
      )}
    </div>
  );
}

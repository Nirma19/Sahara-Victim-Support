import { apiFetch } from '../api.js';
import React, { useState, useContext, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LockKeyhole, Send, Loader2, AlertTriangle, ShieldAlert,
  Star, Flag, Trash2, LogOut,
} from 'lucide-react';
import { ConversationContext } from '../App';

// The conversation id and the private code live ONLY in React memory
// (ConversationContext). They are never written to localStorage,
// sessionStorage, cookies, the URL or the console.

const ENDED = ['declined', 'closed', 'expired'];
const MAX_CHARS = 1000;

const STATUS_LABEL = {
  pending: 'Waiting for the helper',
  active: 'Active',
  declined: 'Ended',
  closed: 'Ended',
  expired: 'Ended',
};

function detailText(detail, fallback) {
  return typeof detail === 'string' && detail ? detail : fallback;
}

async function postJson(path, body) {
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { data = {}; }
  return { ok: res.ok, status: res.status, data };
}

function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function statusPillStyle(status) {
  const base = {
    fontSize: '0.78rem', fontWeight: 700, padding: '0.25rem 0.7rem',
    borderRadius: 9999, border: '1px solid',
  };
  if (status === 'active') {
    return { ...base, color: '#10b981', borderColor: 'rgba(16,185,129,0.4)', background: 'rgba(16,185,129,0.1)' };
  }
  if (status === 'pending') {
    return { ...base, color: '#d97706', borderColor: 'rgba(245,158,11,0.4)', background: 'rgba(245,158,11,0.1)' };
  }
  return { ...base, color: 'var(--text-muted)', borderColor: 'var(--border-subtle)', background: 'var(--bg-input)' };
}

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

// ---------------------------------------------------------------------------
// Enter a private code to open a conversation
// ---------------------------------------------------------------------------
function OpenByCode({ onOpened }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const typed = code.trim();
    if (!typed || busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, data } = await postJson('/api/conversations/open', { secret: typed });
      if (!ok) {
        setError(detailText(data.detail, 'Could not open the conversation. Please try again.'));
        return;
      }
      onOpened(data.conversation_id, typed);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.75rem', maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <LockKeyhole size={22} color="var(--accent-primary)" />
        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          Enter your private code
        </h2>
      </div>
      <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        Type the code you wrote down when you started your conversation. Nothing is remembered on this device, so you will need it each time.
      </p>
      <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
        type="text"
        value={code}
        onChange={(e) => { setCode(e.target.value); setError(''); }}
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
        placeholder="XXXX-XXXX-XXXX-XXXX"
        autoComplete="off"
        spellCheck={false}
        style={{ ...inputStyle, fontFamily: 'monospace', letterSpacing: '0.08em' }}
      />
      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={!code.trim() || busy}
        className="btn-primary"
        style={{ padding: '0.65rem' }}
      >
        {busy ? (
          <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Opening...</>
        ) : (
          <><LockKeyhole size={16} /> Open conversation</>
        )}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small modal pieces
// ---------------------------------------------------------------------------
function ModalShell({ title, onClose, children }) {
  return (
    <div
      className="convo-modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
    >
      <div className="convo-modal-card">
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '0.8rem' }}>
          {title}
        </h3>
        {children}
      </div>
    </div>
  );
}

function RateModal({ conversationId, secret, onClose, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (rating < 1 || busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, data } = await postJson(`/api/conversations/${conversationId}/rate`, {
        secret, rating, comment: comment.trim(),
      });
      if (!ok) {
        setError(detailText(data.detail, 'Could not save your rating.'));
        return;
      }
      onDone();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Rate this helper" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
            >
              <Star size={30} color="#fbbf24" fill={n <= rating ? '#fbbf24' : 'none'} />
            </button>
          ))}
        </div>
        <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
          rows={3}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment (only Sahara administrators can read it)"
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        {error && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '0.55rem 1.1rem' }}>
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={rating < 1 || busy} className="btn-primary" style={{ padding: '0.55rem 1.2rem' }}>
            {busy ? 'Saving...' : 'Submit rating'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function ReportModal({ conversationId, secret, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, data } = await postJson(`/api/conversations/${conversationId}/report`, {
        secret, reason: reason.trim(),
      });
      if (!ok) {
        setError(detailText(data.detail, 'Could not send the report.'));
        return;
      }
      onDone();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Report this helper" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          The last few messages will be shared with Sahara administrators for review.
        </p>
        <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Optional: tell us what happened"
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        {error && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '0.55rem 1.1rem' }}>
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={busy} className="btn-primary" style={{ padding: '0.55rem 1.2rem' }}>
            {busy ? 'Sending...' : 'Send report'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function DeleteModal({ conversationId, secret, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirmDelete = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, data } = await postJson(`/api/conversations/${conversationId}/delete`, { secret });
      if (!ok) {
        setError(detailText(data.detail, 'Could not delete the conversation.'));
        return;
      }
      onDeleted();
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Delete this conversation?" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          This permanently deletes the conversation from our servers. A copy of any flagged or reported messages may be kept for review.
        </p>
        {error && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '0.55rem 1.1rem' }}>
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            disabled={busy}
            className="btn-primary"
            style={{ padding: '0.55rem 1.2rem', background: '#dc2626' }}
          >
            {busy ? 'Deleting...' : 'Delete permanently'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// ---------------------------------------------------------------------------
// The chat itself
// ---------------------------------------------------------------------------
function ChatView({ conversationId, secret, onLeave }) {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('pending');
  const [canRate, setCanRate] = useState(false);
  const [helper, setHelper] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [fatal, setFatal] = useState('');
  const [banner, setBanner] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [modal, setModal] = useState(null); // 'rate' | 'report' | 'delete' | null
  const [notice, setNotice] = useState('');

  const lastIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const endedRef = useRef(false);
  const bottomRef = useRef(null);

  const ended = ENDED.includes(status);
  useEffect(() => { endedRef.current = ended; }, [ended]);

  const fetchMessages = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const { ok, status: code, data } = await postJson(
        `/api/conversations/${conversationId}/messages`,
        { secret, after_id: lastIdRef.current }
      );
      if (!ok) {
        if (code === 404) {
          setFatal(detailText(data.detail, 'This conversation could not be found.'));
        }
        return;
      }
      setStatus(data.status);
      setCanRate(Boolean(data.can_rate));
      setHelper(data.helper || null);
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
  }, [conversationId, secret]);

  // First load, then poll every 5 seconds while the tab is visible
  useEffect(() => {
    let cancelled = false;
    lastIdRef.current = 0;
    setMessages([]);
    (async () => {
      await fetchMessages();
      if (!cancelled) setLoaded(true);
    })();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (endedRef.current) return;
      fetchMessages();
    }, 5000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending || ended) return;
    setSending(true);
    setSendError('');
    try {
      const { ok, data } = await postJson(`/api/conversations/${conversationId}/send`, {
        secret, message: text,
      });
      if (!ok) {
        setSendError(detailText(data.detail, 'Could not send your message. Please try again.'));
        return;
      }
      if (data.urgent && data.emergency_banner) setBanner(data.emergency_banner);
      setInput('');
      await fetchMessages();
    } catch {
      setSendError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {banner && (
        <div className="emergency-inline-banner">
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{banner}</span>
        </div>
      )}

      {/* Header */}
      <div
        className="glass-card"
        style={{
          padding: '1rem 1.25rem', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <LockKeyhole size={20} color="var(--accent-primary)" />
            <strong style={{ color: 'var(--text-primary)', fontSize: '1.05rem' }}>
              {helper ? helper.specialty : 'Private conversation'}
            </strong>
          </div>
          {helper && (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
              Languages: {helper.languages}
            </div>
          )}
        </div>
        <span style={statusPillStyle(status)}>{STATUS_LABEL[status] || status}</span>
      </div>

      {/* Messages */}
      <div
        className="glass-card"
        style={{
          padding: '1rem', height: '52vh', minHeight: 300, overflowY: 'auto',
          display: 'flex', flexDirection: 'column', gap: '0.75rem',
        }}
      >
        {!loaded && !fatal && (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
            <Loader2 size={26} style={{ animation: 'spin 1s linear infinite' }} />
          </div>
        )}
        {fatal && (
          <div style={{ ...errorBoxStyle, flexDirection: 'column', gap: '0.6rem' }}>
            <span>{fatal}</span>
            <button type="button" onClick={onLeave} className="btn-secondary" style={{ alignSelf: 'flex-start', padding: '0.4rem 0.9rem' }}>
              Back to helpers
            </button>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender === 'victim';
          return (
            <div
              key={m.id}
              style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start' }}
            >
              <div
                style={{
                  maxWidth: '82%', padding: '0.7rem 0.95rem',
                  borderRadius: mine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: mine ? 'var(--accent-primary)' : 'var(--bg-input)',
                  color: mine ? '#ffffff' : 'var(--text-primary)',
                  border: mine ? 'none' : '1px solid var(--border-subtle)',
                  whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                  fontSize: '0.93rem', lineHeight: 1.5,
                }}
              >
                {m.text}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                {formatTime(m.created_at)}
              </span>
              {m.caution && (
                <div
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: '0.4rem', maxWidth: '82%',
                    marginTop: 4, padding: '0.5rem 0.7rem', borderRadius: 8,
                    background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)',
                    color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.45,
                  }}
                >
                  <AlertTriangle size={14} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{m.caution}</span>
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Pending notice */}
      {status === 'pending' && loaded && (
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, padding: '0 0.25rem' }}>
          Waiting for the helper to reply. Requests that get no reply expire after 48 hours. If it is urgent, call 112 or 181.
        </div>
      )}

      {/* Composer, or the "ended" panel */}
      {ended ? (
        <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
          <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            This conversation has ended. You can start a new one with another helper, or call 181.
          </span>
          <button type="button" onClick={onLeave} className="btn-primary" style={{ alignSelf: 'flex-start', padding: '0.55rem 1.1rem' }}>
            Find another helper
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {sendError && (
            <div style={errorBoxStyle}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              {sendError}
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-end' }}>
            <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              rows={2}
              maxLength={MAX_CHARS}
              value={input}
              onChange={(e) => { setInput(e.target.value); setSendError(''); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              placeholder="Type a message. Enter sends, Shift+Enter adds a new line."
              style={{ ...inputStyle, resize: 'none', flex: 1 }}
            />
            <button
              type="button"
              onClick={send}
              disabled={!input.trim() || sending}
              className="btn-primary"
              style={{ padding: '0.7rem 1rem' }}
              aria-label="Send message"
            >
              {sending ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={18} />}
            </button>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'right' }}>
            {input.length} / {MAX_CHARS}
          </div>
        </div>
      )}

      {notice && (
        <div style={{ fontSize: '0.86rem', color: '#10b981', fontWeight: 600, padding: '0 0.25rem' }}>{notice}</div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        {canRate && (
          <button type="button" onClick={() => setModal('rate')} className="btn-secondary" style={{ padding: '0.5rem 0.95rem', fontSize: '0.84rem' }}>
            <Star size={15} /> Rate this helper
          </button>
        )}
        <button type="button" onClick={() => setModal('report')} className="btn-secondary" style={{ padding: '0.5rem 0.95rem', fontSize: '0.84rem' }}>
          <Flag size={15} /> Report this helper
        </button>
        <button type="button" onClick={() => setModal('delete')} className="btn-secondary" style={{ padding: '0.5rem 0.95rem', fontSize: '0.84rem' }}>
          <Trash2 size={15} /> Delete this conversation
        </button>
        <button type="button" onClick={onLeave} className="btn-secondary" style={{ padding: '0.5rem 0.95rem', fontSize: '0.84rem' }}>
          <LogOut size={15} /> Leave
        </button>
      </div>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5, padding: '0 0.25rem' }}>
        Leaving clears this conversation from your screen. Your private code stays valid, so you can come back with it.
      </p>

      {modal === 'rate' && (
        <RateModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); setCanRate(false); setNotice('Thank you for your rating.'); }}
        />
      )}
      {modal === 'report' && (
        <ReportModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setModal(null)}
          onDone={() => { setModal(null); setNotice('Report sent. Thank you.'); }}
        />
      )}
      {modal === 'delete' && (
        <DeleteModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setModal(null)}
          onDeleted={onLeave}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function PrivateChatScreen() {
  const navigate = useNavigate();
  const { conversationId, secret, setConversation } = useContext(ConversationContext);

  const leave = () => {
    setConversation({ conversationId: null, secret: null });
    navigate('/helpers');
  };

  if (!conversationId || !secret) {
    return (
      <OpenByCode
        onOpened={(id, code) => setConversation({ conversationId: id, secret: code })}
      />
    );
  }

  return <ChatView conversationId={conversationId} secret={secret} onLeave={leave} />;
}

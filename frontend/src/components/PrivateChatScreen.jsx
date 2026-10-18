import React, { useState, useContext, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Lock, KeyRound, Loader2, LockKeyhole, CheckCircle2, AlertTriangle,
  Star, Flag, Trash2, LogOut, ShieldAlert, Send,
  Clock, Users,
} from 'lucide-react';
import { ConversationContext } from '../App';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTime(unixSec) {
  const d = new Date(unixSec * 1000);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtDate(unixSec) {
  const d = new Date(unixSec * 1000);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}

const ENDED_STATUSES = new Set(['declined', 'closed', 'expired']);

function statusLabel(status) {
  if (status === 'pending') return { text: 'Waiting for helper', cls: 'pc-badge-amber' };
  if (status === 'active')  return { text: 'Active',             cls: 'pc-badge-green' };
  return                          { text: 'Ended',               cls: 'pc-badge-grey'  };
}

// ─── Star rating widget ────────────────────────────────────────────────────────
function StarPicker({ value, onChange }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div style={{ display: 'flex', gap: '0.25rem' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(n)}
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: '0.1rem',
            color: n <= (hovered || value) ? '#fbbf24' : 'var(--text-muted)',
            fontSize: '1.5rem', lineHeight: 1, transition: 'color 0.12s',
          }}
          aria-label={`${n} star`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

// ─── Modal wrapper ─────────────────────────────────────────────────────────────
function Modal({ onClose, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  return (
    <div
      className="convo-modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      role="dialog"
      aria-modal="true"
    >
      <div className="convo-modal-card" style={{ maxWidth: 460 }}>
        {children}
      </div>
    </div>
  );
}

// ─── Rate Modal ────────────────────────────────────────────────────────────────
function RateModal({ conversationId, secret, onClose, onSuccess }) {
  const [rating, setRating]   = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleSubmit = async () => {
    if (!rating) { setError('Please select a star rating.'); return; }
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/conversations/${conversationId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, rating, comment: comment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.detail || 'Could not submit rating.'); return; }
      onSuccess();
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <h3 className="pc-modal-title"><Star size={18} /> Rate this helper</h3>
      <p className="pc-modal-sub">Your feedback is anonymous and helps us maintain quality.</p>

      <div style={{ marginBottom: '1rem' }}>
        <StarPicker value={rating} onChange={setRating} />
      </div>

      <label className="pc-label">Comment (optional, max 500 chars)</label>
      <textarea
        rows={3}
        maxLength={500}
        value={comment}
        onChange={(e) => { setComment(e.target.value); setError(''); }}
        placeholder="Share your experience…"
        className="pc-textarea"
      />
      <div className="pc-char-counter">{comment.length} / 500</div>

      {error && <div className="pc-error"><AlertTriangle size={14} />{error}</div>}

      <div className="pc-modal-actions">
        <button className="btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
        <button
          className="btn-primary"
          onClick={handleSubmit}
          disabled={loading || !rating}
          style={{ flex: 1 }}
        >
          {loading ? <><Loader2 size={15} className="pc-spin" /> Submitting…</> : <><Star size={15} /> Submit</>}
        </button>
      </div>
    </Modal>
  );
}

// ─── Report Modal ──────────────────────────────────────────────────────────────
function ReportModal({ conversationId, secret, onClose }) {
  const [reason, setReason]   = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [done, setDone]       = useState(false);

  const handleSubmit = async () => {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/conversations/${conversationId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.detail || 'Could not send report.'); return; }
      setDone(true);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  if (done) return (
    <Modal onClose={onClose}>
      <div style={{ textAlign: 'center', padding: '0.5rem 0' }}>
        <CheckCircle2 size={40} color="var(--accent-success)" style={{ marginBottom: '0.75rem' }} />
        <h3 className="pc-modal-title">Report sent</h3>
        <p className="pc-modal-sub" style={{ marginBottom: '1.25rem' }}>
          Thank you. Sahara administrators will review the conversation.
        </p>
        <button className="btn-primary" onClick={onClose} style={{ width: '100%' }}>Close</button>
      </div>
    </Modal>
  );

  return (
    <Modal onClose={onClose}>
      <h3 className="pc-modal-title"><Flag size={18} /> Report this helper</h3>
      <div className="pc-info-box" style={{ marginBottom: '1rem' }}>
        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>The last few messages will be shared with Sahara administrators for review.</span>
      </div>

      <label className="pc-label">Reason (optional, max 300 chars)</label>
      <textarea
        rows={3}
        maxLength={300}
        value={reason}
        onChange={(e) => { setReason(e.target.value); setError(''); }}
        placeholder="Describe what happened…"
        className="pc-textarea"
      />
      <div className="pc-char-counter">{reason.length} / 300</div>

      {error && <div className="pc-error"><AlertTriangle size={14} />{error}</div>}

      <div className="pc-modal-actions">
        <button className="btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
        <button
          className="btn-primary pc-btn-danger"
          onClick={handleSubmit}
          disabled={loading}
          style={{ flex: 1 }}
        >
          {loading ? <><Loader2 size={15} className="pc-spin" /> Sending…</> : <><Flag size={15} /> Send report</>}
        </button>
      </div>
    </Modal>
  );
}

// ─── Delete Modal ──────────────────────────────────────────────────────────────
function DeleteModal({ conversationId, secret, onClose, onDeleted }) {
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleDelete = async () => {
    setLoading(true); setError('');
    try {
      const res  = await fetch(`/api/conversations/${conversationId}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data?.detail || 'Could not delete conversation.'); return; }
      onDeleted();
    } catch {
      setError('Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal onClose={onClose}>
      <h3 className="pc-modal-title"><Trash2 size={18} /> Delete conversation?</h3>
      <div className="pc-info-box pc-info-box-danger" style={{ marginBottom: '1rem' }}>
        <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          This permanently deletes the conversation from our servers. A copy of any flagged or
          reported messages may be kept for review.
        </span>
      </div>
      {error && <div className="pc-error"><AlertTriangle size={14} />{error}</div>}

      <div className="pc-modal-actions">
        <button className="btn-secondary" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
        <button
          className="btn-primary pc-btn-danger"
          onClick={handleDelete}
          disabled={loading}
          style={{ flex: 1 }}
        >
          {loading ? <><Loader2 size={15} className="pc-spin" /> Deleting…</> : <><Trash2 size={15} /> Delete permanently</>}
        </button>
      </div>
    </Modal>
  );
}

// ─── Chat view (conversation open) ────────────────────────────────────────────
function ChatView({ conversationId, secret }) {
  const navigate = useNavigate();
  const { setConversation } = useContext(ConversationContext);

  // ── State ──────────────────────────────────────────────────────────────────
  const [messages,        setMessages]        = useState([]);
  const [lastId,          setLastId]          = useState(0);
  const [status,          setStatus]          = useState('pending');
  const [canRate,         setCanRate]         = useState(false);
  const [helper,          setHelper]          = useState(null);
  const [loadError,       setLoadError]       = useState('');

  const [draft,           setDraft]           = useState('');
  const [sending,         setSending]         = useState(false);
  const [sendError,       setSendError]       = useState('');

  const [emergencyBanner, setEmergencyBanner] = useState('');

  // Modals
  const [showRate,        setShowRate]        = useState(false);
  const [rateDone,        setRateDone]        = useState(false);
  const [showReport,      setShowReport]      = useState(false);
  const [showDelete,      setShowDelete]      = useState(false);

  const bottomRef   = useRef(null);
  const textareaRef = useRef(null);
  const pollRef     = useRef(null);

  // ── Fetch messages ─────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async (afterId) => {
    try {
      const res  = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, after_id: afterId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (afterId === 0) setLoadError(data?.detail || 'Could not load messages.');
        return;
      }
      setStatus(data.status);
      setCanRate(!!data.can_rate);
      if (data.helper) setHelper(data.helper);

      if (data.messages && data.messages.length > 0) {
        setMessages((prev) => {
          // De-duplicate by id
          const existing = new Set(prev.map((m) => m.id));
          const fresh    = data.messages.filter((m) => !existing.has(m.id));
          return [...prev, ...fresh];
        });
        const maxId = Math.max(...data.messages.map((m) => m.id));
        setLastId((prev) => Math.max(prev, maxId));
      }
    } catch {
      if (afterId === 0) setLoadError('Could not reach the server. Check your connection.');
    }
  }, [conversationId, secret]);

  // ── Initial load ───────────────────────────────────────────────────────────
  useEffect(() => {
    fetchMessages(0);
  }, [fetchMessages]);

  // ── Polling ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (ENDED_STATUSES.has(status)) {
      clearInterval(pollRef.current);
      return;
    }

    const tick = () => {
      if (document.visibilityState === 'visible') {
        fetchMessages(lastId);
      }
    };

    clearInterval(pollRef.current);
    pollRef.current = setInterval(tick, 5000);
    return () => clearInterval(pollRef.current);
  }, [status, lastId, fetchMessages]);

  // ── Auto-scroll on new messages ────────────────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send message ───────────────────────────────────────────────────────────
  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError('');
    try {
      const res  = await fetch(`/api/conversations/${conversationId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, message: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 || res.status === 429) {
          setSendError(data?.detail || 'Could not send message.');
        } else {
          setSendError(data?.detail || 'Something went wrong.');
        }
        return;
      }
      // Optimistically add victim message
      const optimistic = {
        id: Date.now(), // temporary; real id comes from poll
        sender: 'victim',
        text,
        caution: '',
        created_at: Math.floor(Date.now() / 1000),
        _optimistic: true,
      };
      setMessages((prev) => [...prev, optimistic]);
      setDraft('');
      if (data?.urgent && data?.emergency_banner) {
        setEmergencyBanner(data.emergency_banner);
      }
    } catch {
      setSendError('Could not reach the server.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (draft.trim().length > 0 && draft.length <= 1000) handleSend();
    }
  };

  // ── Leave (clear memory, go to /helpers) ──────────────────────────────────
  const handleLeave = () => {
    setConversation({ conversationId: null, secret: null });
    navigate('/helpers');
  };

  // ── After delete ──────────────────────────────────────────────────────────
  const handleDeleted = () => {
    setConversation({ conversationId: null, secret: null });
    navigate('/helpers');
  };

  // ── Group messages by date ────────────────────────────────────────────────
  const grouped = [];
  let lastDate  = '';
  messages.forEach((m) => {
    const d = fmtDate(m.created_at);
    if (d !== lastDate) { grouped.push({ type: 'date', label: d }); lastDate = d; }
    grouped.push({ type: 'msg', msg: m });
  });

  const isEnded    = ENDED_STATUSES.has(status);
  const isPending  = status === 'pending';
  const draftLen   = draft.length;
  const canSend    = draftLen > 0 && draftLen <= 1000 && !isEnded;
  const { text: sText, cls: sCls } = statusLabel(status);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="pc-shell">

      {/* ── Emergency banner (urgent flag from send response) ── */}
      {emergencyBanner && (
        <div className="emergency-inline-banner pc-emergency-top">
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{emergencyBanner}</span>
          <button
            type="button"
            onClick={() => setEmergencyBanner('')}
            style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '1rem', lineHeight: 1 }}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* ── Chat container ── */}
      <div className="pc-container">

        {/* ── Header ── */}
        <div className="pc-header">
          <div className="pc-header-left">
            <LockKeyhole size={18} color="var(--accent-primary)" />
            <div>
              {helper ? (
                <>
                  <div className="pc-header-specialty">{helper.specialty}</div>
                  <div className="pc-header-lang">💬 {helper.languages}</div>
                </>
              ) : (
                <div className="pc-header-specialty">Private Conversation</div>
              )}
            </div>
          </div>
          <div className="pc-header-right">
            <span className={`pc-status-badge ${sCls}`}>{sText}</span>
            <div className="pc-header-actions">
              {canRate && !rateDone && (
                <button
                  id="rate-helper-btn"
                  className="pc-action-btn pc-action-star"
                  onClick={() => setShowRate(true)}
                  title="Rate this helper"
                >
                  <Star size={15} /> Rate
                </button>
              )}
              {rateDone && (
                <span className="pc-rated-note"><CheckCircle2 size={13} /> Thank you!</span>
              )}
              <button
                id="report-helper-btn"
                className="pc-action-btn"
                onClick={() => setShowReport(true)}
                title="Report this helper"
              >
                <Flag size={15} /> Report
              </button>
              <button
                id="delete-conversation-btn"
                className="pc-action-btn pc-action-danger"
                onClick={() => setShowDelete(true)}
                title="Delete conversation"
              >
                <Trash2 size={15} /> Delete
              </button>
              <button
                id="leave-conversation-btn"
                className="pc-action-btn"
                onClick={handleLeave}
                title="Leave (keeps code valid)"
              >
                <LogOut size={15} /> Leave
              </button>
            </div>
          </div>
        </div>

        {/* ── Messages ── */}
        <div className="pc-messages" id="pc-messages-area">
          {loadError && (
            <div className="pc-load-error">
              <AlertTriangle size={16} />
              {loadError}
            </div>
          )}

          {!loadError && messages.length === 0 && (
            <div className="pc-empty-state">
              <LockKeyhole size={32} color="var(--text-muted)" />
              <p>No messages yet.</p>
            </div>
          )}

          {grouped.map((item, i) => {
            if (item.type === 'date') return (
              <div key={`date-${i}`} className="pc-date-divider">
                <span>{item.label}</span>
              </div>
            );
            const m        = item.msg;
            const isVictim = m.sender === 'victim';
            return (
              <div key={m.id} className={`pc-msg-row ${isVictim ? 'pc-msg-row-right' : 'pc-msg-row-left'}`}>
                <div className={`pc-bubble ${isVictim ? 'pc-bubble-victim' : 'pc-bubble-helper'}`}>
                  <div className="pc-bubble-text">{m.text}</div>
                  <div className="pc-bubble-time">{fmtTime(m.created_at)}</div>
                </div>
                {!isVictim && m.caution && (
                  <div className="pc-caution-note">
                    <TriangleAlert size={12} style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{m.caution}</span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Pending notice */}
          {isPending && (
            <div className="pc-pending-notice">
              <Clock size={15} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                Waiting for the helper to reply. Requests that get no reply expire after 48 hours.{' '}
                <strong>If it is urgent, call 112 or 181.</strong>
              </span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* ── Ended notice ── */}
        {isEnded && (
          <div className="pc-ended-bar">
            <span>This conversation has ended. You can start a new one with another helper, or call 181.</span>
            <Link to="/helpers" className="btn-secondary pc-ended-btn">
              <Users size={14} /> Find a helper
            </Link>
          </div>
        )}

        {/* ── Composer ── */}
        {!isEnded && (
          <div className="pc-composer">
            {sendError && (
              <div className="pc-send-error">
                <AlertTriangle size={13} style={{ flexShrink: 0 }} />
                {sendError}
                <button
                  type="button"
                  onClick={() => setSendError('')}
                  style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
                  aria-label="Dismiss"
                >×</button>
              </div>
            )}
            <div className="pc-composer-row">
              <textarea
                ref={textareaRef}
                id="chat-message-input"
                rows={1}
                value={draft}
                onChange={(e) => { setDraft(e.target.value); setSendError(''); }}
                onKeyDown={handleKeyDown}
                placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
                maxLength={1001}
                disabled={sending}
                className="pc-composer-input"
              />
              <button
                id="send-message-btn"
                type="button"
                onClick={handleSend}
                disabled={!canSend || sending}
                className="btn-primary pc-send-btn"
                aria-label="Send"
              >
                {sending
                  ? <Loader2 size={18} className="pc-spin" />
                  : <Send size={18} />
                }
              </button>
            </div>
            <div className={`pc-composer-footer ${draftLen > 1000 ? 'pc-counter-over' : ''}`}>
              <span className="pc-composer-hint">Shift+Enter for new line</span>
              <span className="pc-char-counter-inline">{draftLen} / 1000</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {showRate && !rateDone && (
        <RateModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setShowRate(false)}
          onSuccess={() => { setShowRate(false); setRateDone(true); setCanRate(false); }}
        />
      )}
      {showReport && (
        <ReportModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setShowReport(false)}
        />
      )}
      {showDelete && (
        <DeleteModal
          conversationId={conversationId}
          secret={secret}
          onClose={() => setShowDelete(false)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}

// ─── Enter-code view (no conversation in memory) ──────────────────────────────
function EnterCodeView() {
  const navigate = useNavigate();
  const { setConversation } = useContext(ConversationContext);

  const [codeInput, setCodeInput] = useState('');
  const [opening,   setOpening]   = useState(false);
  const [openError, setOpenError] = useState('');

  const handleOpen = async () => {
    const trimmed = codeInput.trim();
    if (!trimmed) return;
    setOpening(true);
    setOpenError('');
    try {
      const res  = await fetch('/api/conversations/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOpenError(data?.detail || 'Something went wrong. Please try again.');
        return;
      }
      setConversation({ conversationId: data.conversation_id, secret: trimmed });
    } catch {
      setOpenError('Could not reach the server. Check your connection and try again.');
    } finally {
      setOpening(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: 560, margin: '0 auto' }}>
      <div className="glass-card" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
          <LockKeyhole size={24} color="var(--accent-primary)" />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Enter your private code
          </h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1.75rem', lineHeight: 1.55 }}>
          Paste or type the 16-character code you received when you started your conversation.
          Nothing is stored on this device — your code is the only key.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <div style={{ position: 'relative' }}>
            <Lock
              size={16}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              id="private-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => { setCodeInput(e.target.value); setOpenError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleOpen(); }}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: openError ? '1px solid #f87171' : '1px solid var(--border-subtle)',
                borderRadius: 8,
                padding: '0.75rem 0.75rem 0.75rem 2.5rem',
                color: 'var(--text-primary)',
                fontSize: '1rem',
                fontFamily: 'monospace',
                letterSpacing: '0.06em',
                outline: 'none',
                transition: 'border-color 0.2s',
              }}
            />
          </div>

          {openError && (
            <div className="pc-error"><AlertTriangle size={14} />{openError}</div>
          )}

          <button
            id="open-conversation-btn"
            onClick={handleOpen}
            disabled={opening || !codeInput.trim()}
            className="btn-primary"
            style={{ width: '100%', padding: '0.75rem', marginTop: '0.25rem' }}
          >
            {opening ? (
              <><Loader2 size={17} className="pc-spin" /> Opening…</>
            ) : (
              <><KeyRound size={17} /> Open conversation</>
            )}
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.76rem', marginTop: '1.25rem', lineHeight: 1.5 }}>
          Your code is processed over an encrypted connection and is never logged by this device.
          A page refresh will clear everything from memory.
        </p>
      </div>
    </div>
  );
}

// ─── Root export ──────────────────────────────────────────────────────────────
export default function PrivateChatScreen() {
  const { conversationId, secret } = useContext(ConversationContext);

  if (conversationId && secret) {
    return <ChatView conversationId={conversationId} secret={secret} />;
  }
  return <EnterCodeView />;
}

import { apiFetch } from '../api.js';
import React, { useState, useEffect, useCallback } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// ─── Shared admin fetch using the configured API base URL ────────────────────
async function adminFetch(path, adminKey, options = {}) {
  const res = await apiFetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Key': adminKey,
      ...(options.headers || {}),
    },
  });
  return res;
}

// ─── Theme helpers (shared with App.jsx via localStorage + data-theme attr) ───
function readTheme() { return localStorage.getItem('sahara_theme') || 'dark'; }
function applyTheme(t) {
  localStorage.setItem('sahara_theme', t);
  document.documentElement.setAttribute('data-theme', t);
}

// ─── Utility ──────────────────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const fmtDate = (iso) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    const day = d.getDate();
    const month = MONTHS[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${day} ${month} ${year}, ${hours}:${minutes} ${ampm}`;
  } catch {
    return iso;
  }
};

const stars = (r) => {
  if (!r) return '—';
  const n = Number(r);
  return isNaN(n) ? String(r) : '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
};

const getHelperLocation = (info) => {
  if (!info) return '';
  const city = (info.city || '').trim();
  const state = (info.state || '').trim();
  if (city && state) {
    return `${city}, ${state}`;
  }
  return '';
};

// ─── Helper Name & Location Cell Component ─────────────────────────────────────
function HelperNameCell({ helperId, helperLookup = {}, fallbackHelper = null, onSelectHelper }) {
  if (!helperId && !fallbackHelper) return <span>—</span>;
  const fromLookup = helperId ? helperLookup[helperId] : null;
  const name = fromLookup?.name || fallbackHelper?.name || fallbackHelper?.full_name || '—';
  const city = fromLookup?.city ?? fallbackHelper?.city;
  const state = fromLookup?.state ?? fallbackHelper?.state;
  const location = getHelperLocation({ city, state });

  const isClickable = Boolean(onSelectHelper && helperId);

  const innerContent = (
    <>
      <span
        style={{
          fontWeight: '600',
          color: isClickable ? '#818cf8' : 'inherit',
          textDecoration: isClickable ? 'underline dotted' : 'none',
          textUnderlineOffset: '2px',
          lineHeight: 1.25,
        }}
      >
        {name}
      </span>
      {location ? (
        <span
          style={{
            fontSize: '0.75rem',
            color: 'var(--text-muted, #94a3b8)',
            marginTop: '2px',
            lineHeight: 1.2,
            textDecoration: 'none',
            fontWeight: 'normal',
          }}
        >
          {location}
        </span>
      ) : null}
    </>
  );

  if (isClickable) {
    return (
      <button
        type="button"
        className="admin-helper-id-link"
        onClick={() => onSelectHelper(helperId)}
        style={{
          textAlign: 'left',
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
          fontFamily: 'inherit',
        }}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        textAlign: 'left',
      }}
    >
      {innerContent}
    </div>
  );
}

// ─── Confirmation Modal ──────────────────────────────────────────────────────
function ConfirmModal({ title, message, confirmLabel, confirmClassName, onConfirm, onCancel }) {
  return (
    <div
      className="admin-modal-overlay"
      onClick={e => e.target === e.currentTarget && onCancel()}
      style={{ zIndex: 1100 }}
    >
      <div
        className="admin-modal"
        style={{
          maxWidth: '420px',
          padding: '2rem',
          textAlign: 'center',
          borderRadius: '16px',
        }}
      >
        <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>⚠️</div>
        {title && (
          <h2
            style={{
              fontSize: '1.1rem',
              fontWeight: '700',
              marginBottom: '0.5rem',
              color: 'var(--text-primary, #f1f5f9)',
            }}
          >
            {title}
          </h2>
        )}
        <p
          style={{
            fontSize: '0.9rem',
            color: 'var(--text-secondary, #94a3b8)',
            lineHeight: 1.55,
            marginBottom: '1.5rem',
          }}
        >
          {message}
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
          <button
            className="admin-btn-ghost"
            onClick={onCancel}
            style={{ minWidth: '90px' }}
          >
            Cancel
          </button>
          <button
            className={confirmClassName || 'admin-btn-revoke'}
            onClick={onConfirm}
            style={{ minWidth: '90px' }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Helper History Modal ─────────────────────────────────────────────────────
function HelperHistoryModal({ helperId, helperLookup = {}, adminKey, onClose }) {
  const [flagged, setFlagged] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resolvedHelper, setResolvedHelper] = useState(helperLookup[helperId] || null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [fr, fbr, hr] = await Promise.all([
          adminFetch('/api/admin/flagged-messages', adminKey),
          adminFetch('/api/admin/helper-feedback', adminKey),
          (!resolvedHelper?.name || !resolvedHelper?.city || !resolvedHelper?.state)
            ? adminFetch('/api/admin/helpers', adminKey)
            : Promise.resolve(null),
        ]);
        if (cancelled) return;
        const fd = fr.ok ? await fr.json() : [];
        const fbd = fbr.ok ? await fbr.json() : [];
        const fl = (Array.isArray(fd) ? fd : fd.flagged || fd.messages || [])
          .filter(m => String(m.helper_id) === String(helperId))
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const fbl = (Array.isArray(fbd) ? fbd : fbd.feedback || [])
          .filter(m => String(m.helper_id) === String(helperId))
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        setFlagged(fl);
        setFeedback(fbl);

        if (hr && hr.ok) {
          const hd = await hr.json();
          const hl = Array.isArray(hd) ? hd : hd.helpers || [];
          const found = hl.find(h => String(h.helper_id || h.id) === String(helperId));
          if (found) {
            setResolvedHelper({
              name: found.name || found.full_name || '',
              city: found.city || '',
              state: found.state || '',
            });
          }
        }
      } catch { if (!cancelled) setError('Failed to load helper history.'); }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [helperId, adminKey, resolvedHelper]);

  const helperInfo = helperLookup[helperId] || resolvedHelper;
  const displayName = helperInfo?.name || 'Helper';
  const location = getHelperLocation(helperInfo);

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <h2 className="admin-modal-title">{displayName}</h2>
            {location ? (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted, #9ca3af)', display: 'block', marginTop: '2px' }}>
                {location}
              </span>
            ) : null}
          </div>
          <button className="admin-modal-close" onClick={onClose}>✕</button>
        </div>

        {loading && <div className="admin-loader" style={{ padding: '1.5rem 0' }}>Loading…</div>}
        {error && <div className="admin-error-bar">{error}</div>}

        {!loading && !error && (<>
          <div className="admin-modal-section">
            <h3 className="admin-modal-sub-title">
              <span className="admin-section-dot dot-red" />
              Flagged Messages ({flagged.length})
            </h3>
            {flagged.length === 0
              ? <div className="admin-empty" style={{ padding: '0.4rem 0' }}>None.</div>
              : <div className="admin-table-wrap"><table className="admin-table">
                  <thead><tr><th>Session</th><th>Message</th><th>Explanation</th><th>Date</th><th>Status</th></tr></thead>
                  <tbody>{flagged.map((m, i) => (
                    <tr key={m.id ?? i} className={m.reviewed ? 'row-reviewed' : ''}>
                      <td className="cell-mono">{m.session_id || '—'}</td>
                      <td className="cell-message">{m.message || '—'}</td>
                      <td className="cell-explanation">{m.explanation || '—'}</td>
                      <td className="cell-date">{fmtDate(m.created_at)}</td>
                      <td>{m.reviewed
                        ? <span className="admin-badge badge-done">Reviewed</span>
                        : <span className="admin-badge badge-pending">Pending</span>}
                      </td>
                    </tr>
                  ))}</tbody>
                </table></div>
            }
          </div>

          <div className="admin-modal-section">
            <h3 className="admin-modal-sub-title">
              <span className="admin-section-dot dot-blue" />
              Feedback ({feedback.length})
            </h3>
            {feedback.length === 0
              ? <div className="admin-empty" style={{ padding: '0.4rem 0' }}>None.</div>
              : <div className="admin-table-wrap"><table className="admin-table">
                  <thead><tr><th>Session</th><th>Rating</th><th>Comment</th><th>Date</th></tr></thead>
                  <tbody>{feedback.map((m, i) => (
                    <tr key={m.id ?? i}>
                      <td className="cell-mono">{m.session_id || '—'}</td>
                      <td className="cell-rating">{stars(m.rating)}</td>
                      <td className="cell-message">{m.comment || '—'}</td>
                      <td className="cell-date">{fmtDate(m.created_at)}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
            }
          </div>
        </>)}
      </div>
    </div>
  );
}

// ─── Auth Gate (premium redesign) ────────────────────────────────────────────
function AuthGate({ onAuth, theme, toggleTheme }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [showKey, setShowKey] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!key.trim()) { setError('Please enter the admin key.'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await adminFetch('/api/admin/pending-helpers', key.trim());
      if (res.ok) {
        onAuth(key.trim());
      } else if (res.status === 401) {
        setError('Invalid admin key. Try again.');
      } else {
        setError('Authentication failed. Please try again.');
      }
    } catch {
      setError('Could not reach the server. Is the backend running?');
    } finally { setLoading(false); }
  };

  return (
    <div className="admin-auth-gate">
      {/* Top right theme toggle */}
      <button
        id="admin-auth-theme-toggle"
        onClick={toggleTheme}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        style={{
          position: 'absolute',
          top: '1.25rem',
          right: '1.25rem',
          zIndex: 20,
          background: 'rgba(255, 255, 255, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          color: '#ffffff',
          padding: '0.45rem 0.85rem',
          borderRadius: '20px',
          fontSize: '0.85rem',
          fontWeight: '600',
          cursor: 'pointer',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          transition: 'all 0.2s ease'
        }}
      >
        {theme === 'dark' ? '🌙 Dark mode' : '☀️ Light mode'}
      </button>

      {/* Layered animated background */}
      <div className="admin-auth-grid-bg" />
      <div className="admin-auth-scanline" />
      <div className="admin-auth-orb orb-1" />
      <div className="admin-auth-orb orb-2" />
      <div className="admin-auth-orb orb-3" />

      {/* Floating classification badge */}
      <div className="admin-auth-classify-badge">⬡ RESTRICTED ACCESS ⬡</div>

      <div className="admin-auth-card">
        {/* Animated corner accents */}
        <div className="auth-corner auth-corner-tl" />
        <div className="auth-corner auth-corner-tr" />
        <div className="auth-corner auth-corner-bl" />
        <div className="auth-corner auth-corner-br" />

        <div className="admin-auth-icon-wrap">
          <div className="admin-auth-icon-ring r1" />
          <div className="admin-auth-icon-ring r2" />
          <div className="admin-auth-icon-bg" />
          <span className="admin-auth-icon">🛡️</span>
        </div>

        <div className="admin-auth-title-group">
          <h1 className="admin-auth-title">Sahara Admin</h1>
          <div className="admin-auth-title-line" />
        </div>
        <p className="admin-auth-sub">Restricted internal access only. Verify your credentials to continue.</p>

        <form onSubmit={handleSubmit} className="admin-auth-form">
          <div className={`admin-input-wrap ${focused ? 'input-focused' : ''}`}>
            <span className="admin-input-prefix">🔑</span>
            <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              id="admin-key-input"
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={e => setKey(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="Enter admin key"
              className="admin-input admin-input-prefixed"
              style={{ paddingRight: '2.75rem' }}
              autoFocus
            />
            <button
              type="button"
              id="toggle-admin-key-visibility"
              onClick={() => setShowKey(prev => !prev)}
              title={showKey ? 'Hide admin key' : 'Show admin key'}
              aria-label={showKey ? 'Hide admin key' : 'Show admin key'}
              style={{
                position: 'absolute',
                right: '0.75rem',
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary, #94a3b8)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.25rem',
                borderRadius: '4px',
                transition: 'opacity 0.2s ease, color 0.2s ease',
                opacity: focused || key ? 0.9 : 0.5,
                zIndex: 2,
              }}
            >
              {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p className="admin-auth-error">⚠ {error}</p>}
          <button type="submit" className="admin-btn-primary full-width admin-unlock-btn" disabled={loading}>
            {loading
              ? <><span className="admin-spinner" /> Verifying…</>
              : <><span className="unlock-icon">⬢</span> Authenticate &amp; Enter</>}
          </button>
        </form>

        <div className="admin-auth-footer-row">
          <span className="admin-auth-footer-dot" />
          <p className="admin-auth-footer">Sahara Support Network • Admin Console</p>
          <span className="admin-auth-footer-dot" />
        </div>
      </div>
    </div>
  );
}

// ─── Pending Helper Applications ──────────────────────────────────────────────
function PendingHelpers({ adminKey, onUnauthorized, onSelectHelper, onCountsChanged, helperLookup }) {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionStates, setActionStates] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await adminFetch('/api/admin/pending-helpers', adminKey);
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setError(`Error ${res.status}: Failed to load.`); setLoading(false); return; }
      const d = await res.json();
      setHelpers(Array.isArray(d) ? d : d.helpers || []);
    } catch { setError('Network error.'); }
    setLoading(false);
  }, [adminKey, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  const [confirmReject, setConfirmReject] = useState(null); // { id, name }

  const review = async (helper_id, approve) => {
    setActionStates(s => ({ ...s, [helper_id]: 'pending' }));
    try {
      const res = await adminFetch('/api/admin/review-helper', adminKey, {
        method: 'POST', body: JSON.stringify({ helper_id, approve }),
      });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setActionStates(s => ({ ...s, [helper_id]: 'error' })); return; }
      setActionStates(s => ({ ...s, [helper_id]: 'done' }));
      setHelpers(p => p.filter(h => (h.helper_id ?? h.id) !== helper_id));
      if (onCountsChanged) onCountsChanged();
    } catch { setActionStates(s => ({ ...s, [helper_id]: 'error' })); }
  };

  const handleRejectClick = (id, name) => {
    setConfirmReject({ id, name });
  };

  return (
    <>
    {confirmReject && (
      <ConfirmModal
        title={`Reject ${confirmReject.name}?`}
        message={`Revoke ${confirmReject.name}? They will disappear from the public directory and will not be able to log in. You can restore them later from All Helpers.`}
        confirmLabel="Reject"
        confirmClassName="admin-btn-reject"
        onCancel={() => setConfirmReject(null)}
        onConfirm={() => {
          const id = confirmReject.id;
          setConfirmReject(null);
          review(id, false);
        }}
      />
    )}
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title"><span className="admin-section-dot dot-amber" />Pending Helper Applications</h2>
        <button className="admin-btn-ghost" onClick={() => { load(); if (onCountsChanged) onCountsChanged(); }} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && helpers.length === 0 && <div className="admin-empty">No pending applications.</div>}
      {!loading && helpers.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>#</th>
              <th>Name</th>
              <th>Credential Type</th>
              <th>Credential No.</th>
              <th>Specialty</th>
              <th>Languages</th>
              <th>City</th>
              <th>State</th>
              <th>Application IP</th>
              <th className="col-actions">Actions</th>
            </tr>
          </thead>
          <tbody>{helpers.map((h, idx) => {
            const id = h.helper_id ?? h.id;
            const st = actionStates[id];
            const name = h.name || h.full_name || 'this helper';
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            return (
              <tr key={id}>
                <td className="cell-mono" style={{ textAlign: 'center', color: 'var(--text-muted, #94a3b8)' }}>{idx + 1}</td>
                <td>
                  <HelperNameCell helperId={id} helperLookup={helperLookup} fallbackHelper={h} onSelectHelper={onSelectHelper} />
                </td>
                <td>{h.credential_type || '—'}</td>
                <td className="cell-mono">{h.credential_number || '—'}</td>
                <td>{h.specialty || '—'}</td>
                <td>{langs}</td>
                <td>{h.city || '—'}</td>
                <td>{h.state || '—'}</td>
                <td className="cell-mono">{h.apply_ip || '—'}</td>
                <td>
                  {st === 'done' ? <span className="admin-badge badge-done">Reviewed</span>
                    : st === 'error' ? <span className="admin-badge badge-error">Failed</span>
                    : <div className="action-btns">
                        <button className="admin-btn-approve" disabled={st === 'pending'} onClick={() => review(id, true)} id={`approve-helper-${id}`}>
                          {st === 'pending' ? '…' : '✓ Approve'}
                        </button>
                        <button className="admin-btn-reject" disabled={st === 'pending'} onClick={() => handleRejectClick(id, name)} id={`reject-helper-${id}`}>
                          {st === 'pending' ? '…' : '✗ Reject'}
                        </button>
                      </div>
                  }
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
    </>
  );
}

// ─── All Helpers Tab (GET /api/admin/helpers) ─────────────────────────────────
const ALL_HELPERS_FILTERS = [
  { key: 'verified', label: 'Active' },
  { key: 'pending',  label: 'Pending' },
  { key: 'rejected', label: 'Revoked / Rejected' },
  { key: 'all',      label: 'All' },
];

function AllHelpers({ adminKey, onUnauthorized, onSelectHelper, onCountsChanged, helperLookup }) {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('verified'); // default: Active
  const [restoreStates, setRestoreStates] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await adminFetch('/api/admin/helpers', adminKey);
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setError(`Error ${res.status}: Failed to load.`); setLoading(false); return; }
      const d = await res.json();
      setHelpers(Array.isArray(d) ? d : d.helpers || []);
    } catch { setError('Network error.'); }
    setLoading(false);
  }, [adminKey, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  const restore = async (helper_id) => {
    setRestoreStates(s => ({ ...s, [helper_id]: 'pending' }));
    try {
      const res = await adminFetch('/api/admin/review-helper', adminKey, {
        method: 'POST', body: JSON.stringify({ helper_id, approve: true }),
      });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setRestoreStates(s => ({ ...s, [helper_id]: 'error' })); return; }
      // Update local status to 'verified' so it moves out of rejected filter
      setHelpers(prev => prev.map(h =>
        (h.helper_id ?? h.id) === helper_id ? { ...h, status: 'verified' } : h
      ));
      setRestoreStates(s => ({ ...s, [helper_id]: 'done' }));
      if (onCountsChanged) onCountsChanged();
    } catch { setRestoreStates(s => ({ ...s, [helper_id]: 'error' })); }
  };

  // Counts per status group
  const counts = {
    verified: helpers.filter(h => h.status === 'verified').length,
    pending:  helpers.filter(h => h.status === 'pending').length,
    rejected: helpers.filter(h => h.status === 'rejected').length,
    all:      helpers.length,
  };

  const filtered = filter === 'all' ? helpers : helpers.filter(h => h.status === filter);

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'verified':
        return <span className="admin-badge badge-done">Verified</span>;
      case 'pending':
        return <span className="admin-badge badge-pending">Pending</span>;
      case 'rejected':
        return <span className="admin-badge badge-revoked">Revoked / Rejected</span>;
      default:
        return <span className="admin-badge">{status || '—'}</span>;
    }
  };

  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title">
          <span className="admin-section-dot dot-blue" />
          All Helpers
          {!loading && <span className="admin-count-badge">{helpers.length}</span>}
        </h2>
        <button className="admin-btn-ghost" onClick={() => { load(); if (onCountsChanged) onCountsChanged(); }} disabled={loading}>↻ Refresh</button>
      </div>

      {/* Filter chips */}
      {!loading && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          {ALL_HELPERS_FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.85rem',
                borderRadius: '9999px',
                fontSize: '0.82rem',
                fontWeight: '600',
                cursor: 'pointer',
                border: filter === f.key
                  ? '1.5px solid var(--accent, #818cf8)'
                  : '1.5px solid var(--border-subtle, rgba(255,255,255,0.12))',
                background: filter === f.key
                  ? 'rgba(129, 140, 248, 0.15)'
                  : 'rgba(255,255,255,0.04)',
                color: filter === f.key
                  ? 'var(--accent, #818cf8)'
                  : 'var(--text-secondary, #94a3b8)',
                transition: 'all 0.15s ease',
              }}
            >
              {f.label}
              <span
                style={{
                  background: filter === f.key
                    ? 'rgba(129,140,248,0.25)'
                    : 'rgba(255,255,255,0.08)',
                  color: filter === f.key
                    ? 'var(--accent, #818cf8)'
                    : 'var(--text-muted, #64748b)',
                  borderRadius: '9999px',
                  padding: '0.05rem 0.45rem',
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  minWidth: '1.4rem',
                  textAlign: 'center',
                }}
              >
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
      )}

      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && filtered.length === 0 && <div className="admin-empty">No helper records found.</div>}
      {!loading && filtered.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>#</th>
              <th>Helper</th>
              <th>Credential Type</th>
              <th>Credential No.</th>
              <th>Specialty</th>
              <th>Languages</th>
              <th>City</th>
              <th>State</th>
              <th>Status</th>
              <th>Application IP</th>
              <th>Last Login IP</th>
              <th>Last Login</th>
              <th>Last Chat IP</th>
              <th>Last Chat</th>
              {filter === 'rejected' || filter === 'all' ? <th className="col-actions">Action</th> : null}
            </tr>
          </thead>
          <tbody>{filtered.map((h, idx) => {
            const id = h.helper_id ?? h.id;
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            const isRevoked = h.status === 'rejected';
            const rst = restoreStates[id];
            return (
              <tr
                key={id}
                style={isRevoked ? { opacity: 0.45, filter: 'grayscale(0.4)' } : undefined}
              >
                <td className="cell-mono" style={{ textAlign: 'center', color: 'var(--text-muted, #94a3b8)' }}>{idx + 1}</td>
                <td>
                  <HelperNameCell helperId={id} helperLookup={helperLookup} fallbackHelper={h} onSelectHelper={onSelectHelper} />
                </td>
                <td>{h.credential_type || '—'}</td>
                <td className="cell-mono">{h.credential_number || '—'}</td>
                <td>{h.specialty || '—'}</td>
                <td>{langs}</td>
                <td>{h.city || '—'}</td>
                <td>{h.state || '—'}</td>
                <td>{renderStatusBadge(h.status)}</td>
                <td className="cell-mono">{h.apply_ip || '—'}</td>
                <td className="cell-mono">{h.last_login_ip || '—'}</td>
                <td>{h.last_login_at != null ? new Date(h.last_login_at * 1000).toLocaleString() : 'Never'}</td>
                <td className="cell-mono">{h.last_chat_ip || '—'}</td>
                <td>{h.last_chat_at != null ? new Date(h.last_chat_at * 1000).toLocaleString() : 'Never chatted'}</td>
                {(filter === 'rejected' || filter === 'all') && (
                  <td>
                    {isRevoked && (
                      rst === 'done'
                        ? <span className="admin-badge badge-done">Restored</span>
                        : rst === 'error'
                          ? <span className="admin-badge badge-error">Failed</span>
                          : <button
                              className="admin-btn-approve"
                              disabled={rst === 'pending'}
                              onClick={() => restore(id)}
                              id={`restore-helper-${id}`}
                              style={{ whiteSpace: 'nowrap' }}
                            >
                              {rst === 'pending' ? '…' : '↩ Restore'}
                            </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

// ─── Verified Helpers ────────────────────────────────────────────────────────
function VerifiedHelpers({ adminKey, onUnauthorized, onSelectHelper, onCountsChanged, helperLookup }) {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revokeStates, setRevokeStates] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await adminFetch('/api/helpers', adminKey);
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setError(`Error ${res.status}: Failed to load.`); setLoading(false); return; }
      const d = await res.json();
      setHelpers(Array.isArray(d) ? d : d.helpers || []);
    } catch { setError('Network error.'); }
    setLoading(false);
  }, [adminKey, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  const [confirmRevoke, setConfirmRevoke] = useState(null); // { id, name }

  const revoke = async (helper_id) => {
    setRevokeStates(s => ({ ...s, [helper_id]: 'pending' }));
    try {
      const res = await adminFetch('/api/admin/review-helper', adminKey, {
        method: 'POST', body: JSON.stringify({ helper_id, approve: false }),
      });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setRevokeStates(s => ({ ...s, [helper_id]: 'error' })); return; }
      setRevokeStates(s => ({ ...s, [helper_id]: 'done' }));
      setHelpers(p => p.filter(h => (h.helper_id ?? h.id) !== helper_id));
      if (onCountsChanged) onCountsChanged();
    } catch { setRevokeStates(s => ({ ...s, [helper_id]: 'error' })); }
  };

  const handleRevokeClick = (id, name) => {
    setConfirmRevoke({ id, name });
  };

  return (
    <>
    {confirmRevoke && (
      <ConfirmModal
        title={`Revoke ${confirmRevoke.name}?`}
        message={`Revoke ${confirmRevoke.name}? They will disappear from the public directory and will not be able to log in. You can restore them later from All Helpers.`}
        confirmLabel="Revoke"
        confirmClassName="admin-btn-revoke"
        onCancel={() => setConfirmRevoke(null)}
        onConfirm={() => {
          const id = confirmRevoke.id;
          setConfirmRevoke(null);
          revoke(id);
        }}
      />
    )}
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title">
          <span className="admin-section-dot dot-green" />
          Verified Helpers
          {!loading && <span className="admin-count-badge">{helpers.length}</span>}
        </h2>
        <button className="admin-btn-ghost" onClick={() => { load(); if (onCountsChanged) onCountsChanged(); }} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && helpers.length === 0 && <div className="admin-empty">No verified helpers found.</div>}
      {!loading && helpers.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th style={{ width: '40px', textAlign: 'center' }}>#</th><th>Helper</th><th>Specialty</th><th>Languages</th><th className="col-actions">Action</th></tr></thead>
          <tbody>{helpers.map((h, idx) => {
            const id = h.helper_id ?? h.id;
            const st = revokeStates[id];
            const name = h.name || h.full_name || 'this helper';
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            return (
              <tr key={id}>
                <td className="cell-mono" style={{ textAlign: 'center', color: 'var(--text-muted, #94a3b8)' }}>{idx + 1}</td>
                <td>
                  <HelperNameCell helperId={id} helperLookup={helperLookup} fallbackHelper={h} onSelectHelper={onSelectHelper} />
                </td>
                <td>{h.specialty || '—'}</td>
                <td>{langs}</td>
                <td>
                  {st === 'done' ? <span className="admin-badge badge-revoked">Revoked</span>
                    : st === 'error' ? <span className="admin-badge badge-error">Failed</span>
                    : <button className="admin-btn-revoke" disabled={st === 'pending'} onClick={() => handleRevokeClick(id, name)} id={`revoke-helper-${id}`}>
                        {st === 'pending' ? '…' : '⊘ Revoke'}
                      </button>
                  }
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
    </>
  );
}

// ─── Flagged Messages ─────────────────────────────────────────────────────────
function FlaggedMessages({ adminKey, onUnauthorized, onSelectHelper, onCountsChanged, helperLookup }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewStates, setReviewStates] = useState({});
  const [purging, setPurging] = useState(false);
  const [purgeResult, setPurgeResult] = useState('');
  const [holds, setHolds] = useState({});
  const [holdStates, setHoldStates] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [res, holdRes] = await Promise.all([
        adminFetch('/api/admin/flagged-messages', adminKey),
        adminFetch('/api/admin/flagged-message-holds', adminKey),
      ]);
      if (res.status === 401 || holdRes.status === 401) { onUnauthorized(); return; }
      if (!res.ok || !holdRes.ok) {
        setError(`Error ${res.status !== 200 ? res.status : holdRes.status}: Failed to load.`);
        setLoading(false);
        return;
      }
      const d = await res.json();
      const hd = await holdRes.json();
      setItems(Array.isArray(d) ? d : d.flagged || d.messages || []);
      setHolds(Object.fromEntries(
        (Array.isArray(hd) ? hd : []).map(h => [h.flagged_message_id, h])
      ));
    } catch { setError('Network error.'); }
    setLoading(false);
  }, [adminKey, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  const markReviewed = async (item) => {
    const fid = item.flagged_id ?? item.id;
    setReviewStates(s => ({ ...s, [fid]: 'pending' }));
    try {
      const res = await adminFetch(`/api/admin/mark-reviewed?flagged_id=${fid}`, adminKey, { method: 'POST' });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setReviewStates(s => ({ ...s, [fid]: 'error' })); return; }
      setReviewStates(s => ({ ...s, [fid]: 'reviewed' }));
      setItems(p => p.map(m => (m.flagged_id ?? m.id) === fid ? { ...m, reviewed: true } : m));
      if (onCountsChanged) onCountsChanged();
    } catch { setReviewStates(s => ({ ...s, [fid]: 'error' })); }
  };

  const manageLegalHold = async (fid, releasing) => {
    const reason = window.prompt(
      releasing ? 'Reason for releasing this legal hold:' : 'Reason for placing this legal hold:'
    );
    if (reason === null) return;
    if (!reason.trim() || reason.trim().length > 500) {
      window.alert('Please enter a reason between 1 and 500 characters.');
      return;
    }

    setHoldStates(s => ({ ...s, [fid]: 'pending' }));
    try {
      const endpoint = releasing
        ? `/api/admin/flagged-messages/${fid}/legal-hold/release`
        : `/api/admin/flagged-messages/${fid}/legal-hold`;
      const res = await adminFetch(endpoint, adminKey, {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) {
        setHoldStates(s => ({ ...s, [fid]: 'error' }));
        return;
      }
      setHoldStates(s => ({ ...s, [fid]: 'done' }));
      await load();
    } catch {
      setHoldStates(s => ({ ...s, [fid]: 'error' }));
    }
  };

  const handlePurge = async () => {
    setPurging(true);
    setPurgeResult('');
    try {
      const res = await adminFetch('/api/admin/purge-old', adminKey, { method: 'POST' });
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) {
        setPurgeResult('Cleanup failed.');
        setPurging(false);
        return;
      }
      const d = await res.json();
      const count = d.deleted ?? 0;
      setPurgeResult(`Deleted ${count} old reviewed messages`);
      await load();
      if (onCountsChanged) onCountsChanged();
    } catch {
      setPurgeResult('Cleanup failed.');
    }
    setPurging(false);
  };

  const pendingCount = items.filter(m => !m.reviewed).length;

  // Unreviewed first, then newest-first within each group
  const sorted = [...items].sort((a, b) => {
    const aR = a.reviewed || reviewStates[a.flagged_id ?? a.id] === 'reviewed';
    const bR = b.reviewed || reviewStates[b.flagged_id ?? b.id] === 'reviewed';
    if (aR !== bR) return aR ? 1 : -1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title">
          <span className="admin-section-dot dot-red" />
          Flagged Messages
          {!loading && <span className="admin-count-badge">{pendingCount} pending</span>}
        </h2>
        <button className="admin-btn-ghost" onClick={() => { load(); if (onCountsChanged) onCountsChanged(); }} disabled={loading}>↻ Refresh</button>
      </div>

      {/* 180-day retention note & Run cleanup now */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          borderRadius: '8px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid var(--border-subtle, rgba(255, 255, 255, 0.08))',
          fontSize: '0.84rem',
          color: 'var(--text-secondary, #94a3b8)',
          lineHeight: 1.4
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 300px' }}>
          <span style={{ fontSize: '1rem' }}>ℹ️</span>
          <span>
            Cleanup runs when the server starts or when an administrator selects Run cleanup now. It deletes reviewed flagged messages older than 180 days, except messages associated with rejected helpers or protected by an active legal hold. Unreviewed messages are retained.
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {purgeResult && (
            <span style={{ color: '#34d399', fontSize: '0.82rem', fontWeight: '600' }}>
              ✓ {purgeResult}
            </span>
          )}
          <button
            className="admin-btn-ghost"
            onClick={handlePurge}
            disabled={purging || loading}
            style={{ whiteSpace: 'nowrap', padding: '0.4rem 0.85rem' }}
          >
            {purging ? 'Running cleanup…' : 'Run cleanup now'}
          </button>
        </div>
      </div>

      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && items.length === 0 && <div className="admin-empty">No flagged messages.</div>}
      {!loading && items.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th style={{ width: '40px', textAlign: 'center' }}>#</th><th>Helper</th><th>Session ID</th><th>Message</th><th>Explanation</th><th>Created At</th><th>Status</th><th className="col-actions">Legal Hold</th></tr></thead>
          <tbody>{sorted.map((item, idx) => {
            const fid = item.flagged_id ?? item.id;
            const isReviewed = item.reviewed || reviewStates[fid] === 'reviewed';
            const st = reviewStates[fid];
            return (
              <tr key={fid ?? idx} className={isReviewed ? 'row-reviewed' : ''}>
                <td className="cell-mono" style={{ textAlign: 'center', color: 'var(--text-muted, #94a3b8)' }}>{idx + 1}</td>
                <td>
                  <HelperNameCell helperId={item.helper_id} helperLookup={helperLookup} onSelectHelper={onSelectHelper} />
                </td>
                <td className="cell-mono">{item.session_id || '—'}</td>
                <td className="cell-message">{item.message || '—'}</td>
                <td className="cell-explanation">{item.explanation || '—'}</td>
                <td className="cell-date">{fmtDate(item.created_at)}</td>
                <td>
                  {isReviewed
                    ? <span className="admin-badge badge-done">Reviewed</span>
                    : st === 'error'
                      ? <span className="admin-badge badge-error">Failed</span>
                      : <button className="admin-btn-mark-reviewed" disabled={st === 'pending'} onClick={() => markReviewed(item)} id={`mark-reviewed-${fid}`}>
                          {st === 'pending' ? '…' : '✓ Mark Reviewed'}
                        </button>
                  }
                </td>
                <td>
                  {holds[fid] ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <span className="admin-badge badge-pending">Protected</span>
                      <small>{holds[fid].reason}</small>
                      <button
                        className="admin-btn-reject"
                        disabled={holdStates[fid] === 'pending'}
                        onClick={() => manageLegalHold(fid, true)}
                      >
                        {holdStates[fid] === 'pending' ? '…' : 'Release Hold'}
                      </button>
                    </div>
                  ) : (
                    <button
                      className="admin-btn-ghost"
                      disabled={holdStates[fid] === 'pending'}
                      onClick={() => manageLegalHold(fid, false)}
                    >
                      {holdStates[fid] === 'pending' ? '…' : 'Place Hold'}
                    </button>
                  )}
                  {holdStates[fid] === 'error' && (
                    <span className="admin-badge badge-error">Failed</span>
                  )}
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

// ─── Helper Feedback ──────────────────────────────────────────────────────────
function HelperFeedback({ adminKey, onUnauthorized, onSelectHelper, onCountsChanged, helperLookup }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await adminFetch('/api/admin/helper-feedback', adminKey);
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setError(`Error ${res.status}: Failed to load.`); setLoading(false); return; }
      const d = await res.json();
      const list = Array.isArray(d) ? d : d.feedback || [];
      list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setItems(list);
    } catch { setError('Network error.'); }
    setLoading(false);
  }, [adminKey, onUnauthorized]);

  useEffect(() => { load(); }, [load]);

  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title">
          <span className="admin-section-dot dot-blue" />
          Helper Feedback
          {!loading && <span className="admin-count-badge">{items.length}</span>}
        </h2>
        <button className="admin-btn-ghost" onClick={() => { load(); if (onCountsChanged) onCountsChanged(); }} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && items.length === 0 && <div className="admin-empty">No feedback submitted yet.</div>}
      {!loading && items.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th style={{ width: '40px', textAlign: 'center' }}>#</th><th>Helper</th><th>Session ID</th><th>Rating</th><th>Comment</th><th>Created At</th></tr></thead>
          <tbody>{items.map((item, idx) => (
            <tr key={item.id ?? idx}>
              <td className="cell-mono" style={{ textAlign: 'center', color: 'var(--text-muted, #94a3b8)' }}>{idx + 1}</td>
              <td>
                <HelperNameCell helperId={item.helper_id} helperLookup={helperLookup} onSelectHelper={onSelectHelper} />
              </td>
              <td className="cell-mono">{item.session_id || '—'}</td>
              <td className="cell-rating">{stars(item.rating)}</td>
              <td className="cell-message">{item.comment || '—'}</td>
              <td className="cell-date">{fmtDate(item.created_at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'pending',     label: '📋 Pending Applications' },
  { id: 'all_helpers', label: '👥 All Helpers' },
  { id: 'verified',    label: '✅ Verified Helpers' },
  { id: 'flagged',     label: '🚩 Flagged Messages' },
  { id: 'feedback',    label: '⭐ Helper Feedback' },
];

// ─── Root ─────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [adminKey, setAdminKey] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedHelper, setSelectedHelper] = useState(null);
  const [theme, setThemeState] = useState(readTheme);
  const [tabCounts, setTabCounts] = useState({
    pending: 0,
    all_helpers: 0,
    verified: 0,
    flagged: 0,
    feedback: 0,
  });
  const [helperLookup, setHelperLookup] = useState({});

  const lockDashboard = useCallback(() => {
    setAdminKey(null);
    setActiveTab('pending');
    setSelectedHelper(null);
    setTabCounts({
      pending: 0,
      all_helpers: 0,
      verified: 0,
      flagged: 0,
      feedback: 0,
    });
    setHelperLookup({});
  }, []);

  const refreshCountsAndHelpers = useCallback(async () => {
    if (!adminKey) return;
    try {
      const [pendingRes, allHelpersRes, verifiedRes, flaggedRes, feedbackRes] = await Promise.all([
        adminFetch('/api/admin/pending-helpers', adminKey),
        adminFetch('/api/admin/helpers', adminKey),
        adminFetch('/api/helpers', adminKey),
        adminFetch('/api/admin/flagged-messages', adminKey),
        adminFetch('/api/admin/helper-feedback', adminKey),
      ]);

      if (
        pendingRes.status === 401 ||
        allHelpersRes.status === 401 ||
        flaggedRes.status === 401 ||
        feedbackRes.status === 401
      ) {
        lockDashboard();
        return;
      }

      let pCount = 0;
      let aCount = 0;
      let vCount = 0;
      let fCount = 0;
      let fbCount = 0;

      if (pendingRes.ok) {
        const pd = await pendingRes.json();
        const pList = Array.isArray(pd) ? pd : pd.helpers || [];
        pCount = pList.length;
      }

      if (allHelpersRes.ok) {
        const ad = await allHelpersRes.json();
        const aList = Array.isArray(ad) ? ad : ad.helpers || [];
        aCount = aList.length;
        const lookup = {};
        aList.forEach(h => {
          const id = h.helper_id || h.id;
          const name = h.name || h.full_name || '';
          if (id) {
            lookup[id] = {
              name,
              city: h.city || '',
              state: h.state || '',
            };
          }
        });
        setHelperLookup(lookup);
      }

      if (verifiedRes.ok) {
        const vd = await verifiedRes.json();
        const vList = Array.isArray(vd) ? vd : vd.helpers || [];
        vCount = vList.length;
      }

      if (flaggedRes.ok) {
        const fd = await flaggedRes.json();
        const fList = Array.isArray(fd) ? fd : fd.flagged || fd.messages || [];
        fCount = fList.filter(m => !m.reviewed).length;
      }

      if (feedbackRes.ok) {
        const fbd = await feedbackRes.json();
        const fbList = Array.isArray(fbd) ? fbd : fbd.feedback || [];
        fbCount = fbList.length;
      }

      setTabCounts({
        pending: pCount,
        all_helpers: aCount,
        verified: vCount,
        flagged: fCount,
        feedback: fbCount,
      });
    } catch {
      // quiet fail
    }
  }, [adminKey, lockDashboard]);

  useEffect(() => {
    if (adminKey) {
      refreshCountsAndHelpers();
    }
  }, [adminKey, refreshCountsAndHelpers]);

  // Apply theme on mount (bypasses App.jsx shell)
  useEffect(() => { applyTheme(theme); }, []); // eslint-disable-line

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setThemeState(next);
  };

  const handleUnauthorized = () => lockDashboard();

  if (!adminKey) return <AuthGate onAuth={setAdminKey} theme={theme} toggleTheme={toggleTheme} />;

  return (
    <>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-brand">
            <span className="admin-sidebar-icon">🛡️</span>
            <div>
              <div className="admin-sidebar-title">Sahara</div>
              <div className="admin-sidebar-sub">Admin Console</div>
            </div>
          </div>

          <nav className="admin-sidebar-nav">
            {TABS.map(t => {
              const count = tabCounts[t.id] ?? 0;
              const isAttention = (t.id === 'pending' || t.id === 'flagged') && count > 0;
              return (
                <button
                  key={t.id}
                  id={`admin-tab-${t.id}`}
                  className={`admin-sidebar-tab ${activeTab === t.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(t.id)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}
                >
                  <span>{t.label}</span>
                  <span
                    className="admin-tab-badge"
                    style={
                      isAttention
                        ? (t.id === 'flagged'
                            ? {
                                background: theme === 'dark' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(239, 68, 68, 0.15)',
                                color: theme === 'dark' ? '#f87171' : '#dc2626',
                                border: `1px solid ${theme === 'dark' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.35)'}`,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '9999px',
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                lineHeight: 1.2,
                              }
                            : {
                                background: theme === 'dark' ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.15)',
                                color: theme === 'dark' ? '#fbbf24' : '#b45309',
                                border: `1px solid ${theme === 'dark' ? 'rgba(245, 158, 11, 0.4)' : 'rgba(245, 158, 11, 0.35)'}`,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '9999px',
                                fontSize: '0.72rem',
                                fontWeight: '700',
                                lineHeight: 1.2,
                              })
                        : {
                            background: theme === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
                            color: theme === 'dark' ? '#94a3b8' : '#64748b',
                            border: `1px solid ${theme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.1)'}`,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '9999px',
                            fontSize: '0.72rem',
                            fontWeight: '600',
                            lineHeight: 1.2,
                          }
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="admin-sidebar-bottom">
            <button className="admin-theme-btn" onClick={toggleTheme} title="Toggle light/dark mode">
              {theme === 'dark' ? '🌙 Dark mode' : '☀️ Light mode'}
            </button>
            <button className="admin-sidebar-logout" onClick={() => lockDashboard()}>
              🔓 Lock Dashboard
            </button>
          </div>
        </aside>

        <main className="admin-main">
          {activeTab === 'pending'     && <PendingHelpers  adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} onCountsChanged={refreshCountsAndHelpers} helperLookup={helperLookup} />}
          {activeTab === 'all_helpers' && <AllHelpers      adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} onCountsChanged={refreshCountsAndHelpers} helperLookup={helperLookup} />}
          {activeTab === 'verified'    && <VerifiedHelpers adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} onCountsChanged={refreshCountsAndHelpers} helperLookup={helperLookup} />}
          {activeTab === 'flagged'     && <FlaggedMessages adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} onCountsChanged={refreshCountsAndHelpers} helperLookup={helperLookup} />}
          {activeTab === 'feedback'    && <HelperFeedback  adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} onCountsChanged={refreshCountsAndHelpers} helperLookup={helperLookup} />}
        </main>
      </div>

      {selectedHelper && (
        <HelperHistoryModal
          helperId={selectedHelper}
          helperLookup={helperLookup}
          adminKey={adminKey}
          onClose={() => setSelectedHelper(null)}
        />
      )}
    </>
  );
}

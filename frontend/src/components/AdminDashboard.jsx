import React, { useState, useEffect, useCallback } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// ─── Shared admin fetch (relative path → Vite proxy) ──────────────────────────
async function adminFetch(path, adminKey, options = {}) {
  const res = await fetch(path, {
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
const fmtDate = (iso) => {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};
const stars = (r) => {
  if (!r) return '—';
  const n = Number(r);
  return isNaN(n) ? String(r) : '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
};

// ─── Helper History Modal ─────────────────────────────────────────────────────
function HelperHistoryModal({ helperId, adminKey, onClose }) {
  const [flagged, setFlagged] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [fr, fbr] = await Promise.all([
          adminFetch('/api/admin/flagged-messages', adminKey),
          adminFetch('/api/admin/helper-feedback', adminKey),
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
      } catch { if (!cancelled) setError('Failed to load helper history.'); }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [helperId, adminKey]);

  return (
    <div className="admin-modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="admin-modal">
        <div className="admin-modal-header">
          <div>
            <h2 className="admin-modal-title">Helper History</h2>
            <span className="cell-mono" style={{ fontSize: '0.8rem', color: '#9ca3af' }}>ID: {helperId}</span>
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
      if (res.status === 401) { setError('Invalid admin key. Try again.'); }
      else { onAuth(key.trim()); }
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
            <input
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
function PendingHelpers({ adminKey, onUnauthorized, onSelectHelper }) {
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
    } catch { setActionStates(s => ({ ...s, [helper_id]: 'error' })); }
  };

  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title"><span className="admin-section-dot dot-amber" />Pending Helper Applications</h2>
        <button className="admin-btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && helpers.length === 0 && <div className="admin-empty">No pending applications.</div>}
      {!loading && helpers.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead>
            <tr>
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
          <tbody>{helpers.map(h => {
            const id = h.helper_id ?? h.id;
            const st = actionStates[id];
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            return (
              <tr key={id}>
                <td>
                  {h.helper_id ? (
                    <button className="admin-helper-id-link" onClick={() => onSelectHelper && onSelectHelper(h.helper_id)}>
                      {h.name || h.full_name || '—'}
                    </button>
                  ) : (
                    <span className="cell-strong">{h.name || h.full_name || '—'}</span>
                  )}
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
                        <button className="admin-btn-reject" disabled={st === 'pending'} onClick={() => review(id, false)} id={`reject-helper-${id}`}>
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
  );
}

// ─── All Helpers Tab (GET /api/admin/helpers) ─────────────────────────────────
function AllHelpers({ adminKey, onUnauthorized, onSelectHelper }) {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'verified':
        return <span className="admin-badge badge-done">Verified</span>;
      case 'pending':
        return <span className="admin-badge badge-pending">Pending</span>;
      case 'rejected':
        return <span className="admin-badge badge-error">Rejected</span>;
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
        <button className="admin-btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && helpers.length === 0 && <div className="admin-empty">No helper records found.</div>}
      {!loading && helpers.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead>
            <tr>
              <th>Helper ID</th>
              <th>Name</th>
              <th>Credential Type</th>
              <th>Credential No.</th>
              <th>Specialty</th>
              <th>Languages</th>
              <th>City</th>
              <th>State</th>
              <th>Status</th>
              <th>Application IP</th>
            </tr>
          </thead>
          <tbody>{helpers.map(h => {
            const id = h.helper_id ?? h.id;
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            return (
              <tr key={id}>
                <td>
                  <button className="admin-helper-id-link" onClick={() => onSelectHelper && onSelectHelper(h.helper_id || id)}>
                    {h.helper_id || id || '—'}
                  </button>
                </td>
                <td className="cell-strong">{h.name || h.full_name || '—'}</td>
                <td>{h.credential_type || '—'}</td>
                <td className="cell-mono">{h.credential_number || '—'}</td>
                <td>{h.specialty || '—'}</td>
                <td>{langs}</td>
                <td>{h.city || '—'}</td>
                <td>{h.state || '—'}</td>
                <td>{renderStatusBadge(h.status)}</td>
                <td className="cell-mono">{h.apply_ip || '—'}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

// ─── Verified Helpers ────────────────────────────────────────────────────────
function VerifiedHelpers({ adminKey, onUnauthorized, onSelectHelper }) {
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
    } catch { setRevokeStates(s => ({ ...s, [helper_id]: 'error' })); }
  };

  return (
    <section className="admin-section">
      <div className="admin-section-header">
        <h2 className="admin-section-title">
          <span className="admin-section-dot dot-green" />
          Verified Helpers
          {!loading && <span className="admin-count-badge">{helpers.length}</span>}
        </h2>
        <button className="admin-btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && helpers.length === 0 && <div className="admin-empty">No verified helpers found.</div>}
      {!loading && helpers.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Helper ID</th><th>Specialty</th><th>Languages</th><th className="col-actions">Action</th></tr></thead>
          <tbody>{helpers.map(h => {
            const id = h.helper_id ?? h.id;
            const st = revokeStates[id];
            const langs = Array.isArray(h.languages) ? h.languages.join(', ') : h.languages || '—';
            return (
              <tr key={id}>
                <td>
                  <button className="admin-helper-id-link" onClick={() => onSelectHelper && onSelectHelper(h.helper_id || id)}>
                    {h.helper_id || id || '—'}
                  </button>
                </td>
                <td>{h.specialty || '—'}</td>
                <td>{langs}</td>
                <td>
                  {st === 'done' ? <span className="admin-badge badge-revoked">Revoked</span>
                    : st === 'error' ? <span className="admin-badge badge-error">Failed</span>
                    : <button className="admin-btn-revoke" disabled={st === 'pending'} onClick={() => revoke(id)} id={`revoke-helper-${id}`}>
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
  );
}

// ─── Flagged Messages ─────────────────────────────────────────────────────────
function FlaggedMessages({ adminKey, onUnauthorized, onSelectHelper }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewStates, setReviewStates] = useState({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await adminFetch('/api/admin/flagged-messages', adminKey);
      if (res.status === 401) { onUnauthorized(); return; }
      if (!res.ok) { setError(`Error ${res.status}: Failed to load.`); setLoading(false); return; }
      const d = await res.json();
      setItems(Array.isArray(d) ? d : d.flagged || d.messages || []);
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
    } catch { setReviewStates(s => ({ ...s, [fid]: 'error' })); }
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
        <button className="admin-btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && items.length === 0 && <div className="admin-empty">No flagged messages.</div>}
      {!loading && items.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Helper ID</th><th>Session ID</th><th>Message</th><th>Explanation</th><th>Created At</th><th className="col-actions">Status</th></tr></thead>
          <tbody>{sorted.map((item, idx) => {
            const fid = item.flagged_id ?? item.id;
            const isReviewed = item.reviewed || reviewStates[fid] === 'reviewed';
            const st = reviewStates[fid];
            return (
              <tr key={fid ?? idx} className={isReviewed ? 'row-reviewed' : ''}>
                <td>
                  <button className="admin-helper-id-link" onClick={() => item.helper_id && onSelectHelper(item.helper_id)}>
                    {item.helper_id || '—'}
                  </button>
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
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

// ─── Helper Feedback ──────────────────────────────────────────────────────────
function HelperFeedback({ adminKey, onUnauthorized, onSelectHelper }) {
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
        <button className="admin-btn-ghost" onClick={load} disabled={loading}>↻ Refresh</button>
      </div>
      {loading && <div className="admin-loader">Loading…</div>}
      {error && <div className="admin-error-bar">{error}</div>}
      {!loading && !error && items.length === 0 && <div className="admin-empty">No feedback submitted yet.</div>}
      {!loading && items.length > 0 && (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Helper ID</th><th>Session ID</th><th>Rating</th><th>Comment</th><th>Created At</th></tr></thead>
          <tbody>{items.map((item, idx) => (
            <tr key={item.id ?? idx}>
              <td>
                <button className="admin-helper-id-link" onClick={() => item.helper_id && onSelectHelper(item.helper_id)}>
                  {item.helper_id || '—'}
                </button>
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

  // Apply theme on mount (bypasses App.jsx shell)
  useEffect(() => { applyTheme(theme); }, []); // eslint-disable-line

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setThemeState(next);
  };

  const handleUnauthorized = () => setAdminKey(null);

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
            {TABS.map(t => (
              <button
                key={t.id}
                id={`admin-tab-${t.id}`}
                className={`admin-sidebar-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="admin-sidebar-bottom">
            <button className="admin-theme-btn" onClick={toggleTheme} title="Toggle light/dark mode">
              {theme === 'dark' ? '🌙 Dark mode' : '☀️ Light mode'}
            </button>
            <button className="admin-sidebar-logout" onClick={() => setAdminKey(null)}>
              🔓 Lock Dashboard
            </button>
          </div>
        </aside>

        <main className="admin-main">
          {activeTab === 'pending'     && <PendingHelpers  adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} />}
          {activeTab === 'all_helpers' && <AllHelpers      adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} />}
          {activeTab === 'verified'    && <VerifiedHelpers adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} />}
          {activeTab === 'flagged'     && <FlaggedMessages adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} />}
          {activeTab === 'feedback'    && <HelperFeedback  adminKey={adminKey} onUnauthorized={handleUnauthorized} onSelectHelper={setSelectedHelper} />}
        </main>
      </div>

      {selectedHelper && (
        <HelperHistoryModal helperId={selectedHelper} adminKey={adminKey} onClose={() => setSelectedHelper(null)} />
      )}
    </>
  );
}

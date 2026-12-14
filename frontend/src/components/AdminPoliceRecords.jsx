import { apiFetch } from '../api.js';
import React, { useState, useMemo, useEffect } from 'react';
import { Eye, EyeOff, Loader2, AlertTriangle, LockKeyhole, Download, RefreshCw } from 'lucide-react';

// Admin view of police advisor records. It shows who, when and which sections,
// and how often the final choice matched the suggestions.
// It never shows the facts an officer typed (the server does not send them).
// The admin key lives only in memory and is never written to storage.

const inputStyle = {
  width: '100%',
  background: 'var(--bg-input)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 8,
  padding: '0.7rem 0.8rem',
  color: 'var(--text-primary)',
  fontSize: '0.92rem',
  outline: 'none',
};

const errorBoxStyle = {
  display: 'flex', alignItems: 'flex-start', gap: '0.45rem',
  background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
  borderRadius: 8, padding: '0.65rem 0.8rem', color: '#f87171',
  fontSize: '0.84rem', lineHeight: 1.45,
};

const MATCH_LABEL = {
  manual: 'No AI suggestions',
  all: 'All chosen were suggested',
  some: 'Some chosen were suggested',
  none: 'None of the suggestions used',
};

function toList(csv) {
  return csv ? csv.split(',').filter(Boolean).map(Number) : [];
}

function matchKind(suggestedCsv, finalCsv) {
  const suggested = toList(suggestedCsv);
  const chosen = toList(finalCsv);
  if (suggested.length === 0) return 'manual';
  const hits = chosen.filter((n) => suggested.includes(n)).length;
  if (hits === chosen.length) return 'all';
  if (hits > 0) return 'some';
  return 'none';
}

function sectionText(csv) {
  const list = toList(csv);
  return list.length ? list.map((n) => 'BNS ' + n).join(', ') : '-';
}

function formatWhen(ts) {
  return ts ? new Date(ts * 1000).toLocaleString() : '';
}

function csvCell(value) {
  let s = String(value === null || value === undefined ? '' : value);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // stops spreadsheet formulas
  return '"' + s.replace(/"/g, '""') + '"';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('sahara_theme', next);
}

async function fetchRecords(key) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await apiFetch('/api/admin/police-records', {
      headers: { 'X-Admin-Key': key },
      signal: controller.signal,
    });
    let data = null;
    try { data = await res.json(); } catch { data = null; }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function KeyGate({ onUnlocked }) {
  const [keyInput, setKeyInput] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!keyInput || busy) return;
    setBusy(true);
    setError('');
    try {
      const { ok, status, data } = await fetchRecords(keyInput);
      if (status === 401) {
        setError('Invalid Police Admin key.');
        return;
      }
      if (!ok || !Array.isArray(data)) {
        setError('Could not load the records. Please try again.');
        return;
      }
      onUnlocked(keyInput, data);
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
        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>Police advisor records</h2>
      </div>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        Enter the Police Admin key. It is kept in memory only.
      </p>
      <div style={{ position: 'relative' }}>
        <input
          type={show ? 'text' : 'password'}
          value={keyInput}
          onChange={(e) => { setKeyInput(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder="Police Admin key"
          autoComplete="off"
          style={{ ...inputStyle, paddingRight: '2.75rem' }}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide key' : 'Show key'}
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
      <button type="button" onClick={submit} disabled={!keyInput || busy} className="btn-primary" style={{ padding: '0.65rem' }}>
        {busy ? (
          <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Checking...</>
        ) : (
          <><LockKeyhole size={16} /> Open</>
        )}
      </button>
      <a href="/admin" style={{ color: 'var(--accent-primary)', fontSize: '0.84rem' }}>Back to the admin dashboard</a>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="glass-card" style={{ padding: '0.8rem 1rem', flex: '1 1 150px' }}>
      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>{value}</div>
      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{label}</div>
    </div>
  );
}


function DeletionRequests({ adminKey, onLock }) {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadRequests = async (signal) => {
    setLoading(true);
    setError('');
    try {
      const query = statusFilter === 'all'
        ? ''
        : `?status=${encodeURIComponent(statusFilter)}`;
      const res = await apiFetch(`/api/admin/police/deletion-requests${query}`, {
        headers: { 'X-Admin-Key': adminKey },
        signal,
      });

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.detail || 'Could not load deletion requests.');
      }
      if (!Array.isArray(data)) {
        throw new Error('Unexpected response while loading deletion requests.');
      }
      setRequests(data);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Could not reach the server.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadRequests(controller.signal);
    return () => controller.abort();
  }, [adminKey, statusFilter]);

  const review = async (request, approve) => {
    const reason = (reasons[request.request_id] || '').trim();

    if (reason.length < 10 || reason.length > 500) {
      setError('Admin reason must contain 10–500 characters after trimming.');
      setSuccess('');
      return;
    }

    setBusyId(request.request_id);
    setError('');
    setSuccess('');

    try {
      const res = await apiFetch(
        `/api/admin/police/deletion-requests/${encodeURIComponent(request.request_id)}/review`,
        {
          method: 'POST',
          headers: {
            'X-Admin-Key': adminKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ approve, admin_reason: reason }),
        }
      );

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.detail || 'The request could not be reviewed.');
      }

      setSuccess(
        `Request ${approve ? 'approved' : 'rejected'} successfully. No record was deleted.`
      );
      setReasons((current) => {
        const next = { ...current };
        delete next[request.request_id];
        return next;
      });
      await loadRequests();
    } catch (err) {
      setError(err.message || 'Could not reach the server.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{
        padding: '1rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        flexWrap: 'wrap',
      }}>
        <div>
          <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
            Deletion Requests
          </div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: 3 }}>
            Reviewing a request does not permanently delete its record.
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadRequests()}
          disabled={loading || busyId !== null}
          className="btn-secondary"
          style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}
        >
          <RefreshCw size={14} /> {loading ? 'Loading...' : 'Refresh requests'}
        </button>
      </div>

      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
        Filter by status
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          disabled={busyId !== null}
          style={inputStyle}
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="completed">Completed</option>
        </select>
      </label>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: '0.7rem 0.85rem',
          borderRadius: 8,
          background: 'rgba(34,197,94,0.08)',
          border: '1px solid rgba(34,197,94,0.25)',
          color: '#4ade80',
          fontSize: '0.84rem',
        }}>
          {success}
        </div>
      )}

      {loading && requests.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading deletion requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          No deletion requests found for this filter.
        </div>
      ) : (
        requests.map((request) => {
          const pending = request.status === 'pending';
          const actionBusy = busyId === request.request_id;

          return (
            <div key={request.request_id} className="glass-card" style={{
              padding: '1rem 1.1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.75rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: 'var(--text-primary)', fontWeight: 750, fontSize: '0.9rem', overflowWrap: 'anywhere' }}>
                    Record: {request.record_id}
                  </div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.76rem', marginTop: 3, overflowWrap: 'anywhere' }}>
                    Request ID: {request.request_id}
                  </div>
                </div>
                <span style={{
                  alignSelf: 'flex-start',
                  padding: '0.25rem 0.55rem',
                  borderRadius: 6,
                  fontSize: '0.75rem',
                  fontWeight: 750,
                  color: request.status === 'pending' ? '#f59e0b' : 'var(--text-primary)',
                  background: 'var(--bg-input)',
                  textTransform: 'uppercase',
                }}>
                  {request.status}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                <span>Officer ID: {request.officer_id || '-'}</span>
                <span>Initiated by: {request.initiated_by || '-'}</span>
                <span>Created: {formatWhen(request.created_at)}</span>
              </div>

              <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                <strong>Officer's request reason:</strong>
                <div style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {request.request_reason || 'No officer request reason recorded.'}
                </div>
              </div>

              {request.admin_reason && (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                  <strong>Admin decision reason:</strong>
                  <div style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {request.admin_reason}
                  </div>
                </div>
              )}

              {request.decided_at && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  Decided: {formatWhen(request.decided_at)}
                </div>
              )}

              {request.completed_at && (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  Completed: {formatWhen(request.completed_at)}
                </div>
              )}

              {pending && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <label style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                    Police Admin decision reason (required, 10–500 characters)
                    <textarea
                      rows={3}
                      minLength={10}
                      maxLength={500}
                      value={reasons[request.request_id] || ''}
                      onChange={(e) => setReasons((current) => ({
                        ...current,
                        [request.request_id]: e.target.value,
                      }))}
                      placeholder="Enter the reason for approving or rejecting this request..."
                      style={{ ...inputStyle, display: 'block', marginTop: 6, resize: 'vertical' }}
                      disabled={busyId !== null}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busyId !== null}
                      onClick={() => review(request, true)}
                      style={{ padding: '0.55rem 0.9rem' }}
                    >
                      {actionBusy ? 'Processing...' : 'Approve request'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={busyId !== null}
                      onClick={() => review(request, false)}
                      style={{ padding: '0.55rem 0.9rem' }}
                    >
                      Reject request
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}


function DirectDeletion({ adminKey, records, onLock, onRefresh }) {
  const [recordId, setRecordId] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [confirmationReasons, setConfirmationReasons] = useState({});
  const [approvedRequests, setApprovedRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadApprovedRequests = async (signal) => {
    setLoading(true);
    setError('');

    try {
      const res = await apiFetch(
        '/api/admin/police/deletion-requests?status=approved',
        {
          headers: { 'X-Admin-Key': adminKey },
          signal,
        }
      );

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok || !Array.isArray(data)) {
        throw new Error(data?.detail || 'Could not load approved deletion requests.');
      }

      setApprovedRequests(data.filter((request) => request.status === 'approved'));
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Could not reach the server.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadApprovedRequests(controller.signal);
    return () => controller.abort();
  }, [adminKey]);

  const initiate = async () => {
    const reason = adminReason.trim();

    if (!recordId) {
      setError('Select a record first.');
      return;
    }
    if (reason.length < 10 || reason.length > 500) {
      setError('Admin reason must contain 10–500 characters after trimming.');
      return;
    }

    setBusy('initiate');
    setError('');
    setSuccess('');

    try {
      const res = await apiFetch(
        `/api/admin/police/records/${encodeURIComponent(recordId)}/initiate-deletion`,
        {
          method: 'POST',
          headers: {
            'X-Admin-Key': adminKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ admin_reason: reason }),
        }
      );

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.detail || 'Could not initiate deletion.');
      }

      setAdminReason('');
      setSuccess(
        `Deletion initiated for record ${data.record_id || recordId}. The record has NOT been deleted. A separate confirmation is required.`
      );
      await loadApprovedRequests();
    } catch (err) {
      setError(err.message || 'Could not reach the server.');
    } finally {
      setBusy('');
    }
  };

  const confirmDeletion = async (request) => {
    const reason = (confirmationReasons[request.request_id] || '').trim();

    if (reason.length < 10 || reason.length > 500) {
      setError('Confirmation reason must contain 10–500 characters after trimming.');
      setSuccess('');
      return;
    }

    setBusy(request.request_id);
    setError('');
    setSuccess('');

    try {
      const res = await apiFetch(
        `/api/admin/police/deletion-requests/${encodeURIComponent(request.request_id)}/confirm-deletion`,
        {
          method: 'POST',
          headers: {
            'X-Admin-Key': adminKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            confirm: true,
            confirmation_reason: reason,
          }),
        }
      );

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.detail || 'Permanent deletion could not be confirmed.');
      }

      setConfirmationReasons((current) => {
        const next = { ...current };
        delete next[request.request_id];
        return next;
      });
      setSuccess(`Record ${request.record_id} was permanently deleted.`);
      await loadApprovedRequests();
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Could not reach the server.');
    } finally {
      setBusy('');
    }
  };

  const selectableRecords = records.filter((record) => !record.legal_hold_active);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
          Direct Deletion
        </div>
        <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: 4, lineHeight: 1.5 }}>
          Initiation does not delete a record. Permanent deletion requires a separate confirmation and a second reason.
        </div>
      </div>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      {success && (
        <div style={{
          padding: '0.7rem 0.85rem',
          borderRadius: 8,
          background: 'rgba(34,197,94,0.08)',
          border: '1px solid rgba(34,197,94,0.25)',
          color: '#4ade80',
          fontSize: '0.84rem',
          lineHeight: 1.5,
        }}>
          {success}
        </div>
      )}

      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ fontWeight: 750, color: 'var(--text-primary)' }}>
          Step 1 — Initiate deletion
        </div>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
          Select record
          <select
            value={recordId}
            onChange={(e) => setRecordId(e.target.value)}
            style={inputStyle}
          >
            <option value="">Choose a record...</option>
            {records.map((record) => (
              <option key={record.record_id} value={record.record_id}>
                {record.record_id} — {record.officer || 'Unknown officer'}
                {record.legal_hold_active ? ' (ACTIVE LEGAL HOLD)' : ''}
              </option>
            ))}
          </select>
        </label>

        {recordId && records.find((record) => record.record_id === recordId)?.legal_hold_active && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} />
            This record has an active legal hold and cannot be selected for deletion.
          </div>
        )}

        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
          Police Admin initiation reason (10–500 characters)
          <textarea
            value={adminReason}
            onChange={(e) => setAdminReason(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Explain why deletion is being initiated..."
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </label>

        <button
          type="button"
          onClick={initiate}
          disabled={
            busy !== '' ||
            !recordId ||
            adminReason.trim().length < 10 ||
            adminReason.trim().length > 500 ||
            !selectableRecords.some((record) => record.record_id === recordId)
          }
          className="btn-primary"
          style={{ alignSelf: 'flex-start', padding: '0.55rem 0.95rem' }}
        >
          {busy === 'initiate' ? 'Initiating...' : 'Initiate deletion'}
        </button>
      </div>

      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ fontWeight: 750, color: 'var(--text-primary)' }}>
            Step 2 — Separate confirmation
          </div>
          <button
            type="button"
            onClick={() => loadApprovedRequests()}
            disabled={loading || busy !== ''}
            className="btn-secondary"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.82rem' }}
          >
            <RefreshCw size={14} /> {loading ? 'Loading...' : 'Refresh approved requests'}
          </button>
        </div>

        <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', lineHeight: 1.5 }}>
          Only approved requests appear here. Check the record and its reasons before entering a separate confirmation reason.
        </div>

        {loading && approvedRequests.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>Loading approved requests...</div>
        ) : approvedRequests.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>There are no approved deletion requests awaiting confirmation.</div>
        ) : (
          approvedRequests.map((request) => (
            <div key={request.request_id} style={{
              border: '1px solid var(--border-subtle)',
              borderRadius: 9,
              padding: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ color: 'var(--text-primary)', fontWeight: 750 }}>
                  Record: {request.record_id}
                </div>
                <div style={{ color: '#f59e0b', fontWeight: 750, fontSize: '0.78rem' }}>
                  APPROVED — AWAITING CONFIRMATION
                </div>
              </div>

              <div style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', lineHeight: 1.6, overflowWrap: 'anywhere' }}>
                <div>Request ID: {request.request_id}</div>
                <div>Initiated by: {request.initiated_by || 'officer'}</div>
                {request.officer_id && <div>Officer ID: {request.officer_id}</div>}
                <div>Approved: {formatWhen(request.decided_at)}</div>
                {request.request_reason && <div>Officer request reason: {request.request_reason}</div>}
                {request.admin_reason && <div>Police Admin reason: {request.admin_reason}</div>}
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.84rem' }}>
                Separate confirmation reason (10–500 characters)
                <textarea
                  value={confirmationReasons[request.request_id] || ''}
                  onChange={(e) => setConfirmationReasons((current) => ({
                    ...current,
                    [request.request_id]: e.target.value,
                  }))}
                  rows={3}
                  maxLength={500}
                  placeholder="Explain why permanent deletion is now being confirmed..."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </label>

              <button
                type="button"
                onClick={() => confirmDeletion(request)}
                disabled={
                  busy !== '' ||
                  (confirmationReasons[request.request_id] || '').trim().length < 10 ||
                  (confirmationReasons[request.request_id] || '').trim().length > 500
                }
                className="btn-primary"
                style={{ alignSelf: 'flex-start', padding: '0.55rem 0.95rem', background: '#b91c1c' }}
              >
                {busy === request.request_id ? 'Confirming...' : 'Permanently delete record'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}


function LegalHolds({ adminKey, records, onLock, onRefresh }) {
  const [reasons, setReasons] = useState({});
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const anyBusy = Boolean(busyId);

  const updateHold = async (record, release) => {
    const reason = (reasons[record.record_id] || '').trim();
    if (reason.length < 10 || reason.length > 500) {
      setError('Reason must contain between 10 and 500 characters.');
      setSuccess('');
      return;
    }

    setBusyId(record.record_id);
    setError('');
    setSuccess('');

    try {
      const endpoint = release
        ? `/api/admin/police/records/${encodeURIComponent(record.record_id)}/release-legal-hold`
        : `/api/admin/police/records/${encodeURIComponent(record.record_id)}/legal-hold`;

      const res = await apiFetch(endpoint, {
        method: 'POST',
        headers: {
          'X-Admin-Key': adminKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          release ? { release_reason: reason } : { hold_reason: reason }
        ),
      });

      let data = null;
      try { data = await res.json(); } catch { data = null; }

      if (res.status === 401) {
        onLock();
        return;
      }
      if (!res.ok) {
        throw new Error(data?.detail || 'The legal hold action failed.');
      }

      setReasons((current) => {
        const next = { ...current };
        delete next[record.record_id];
        return next;
      });
      setSuccess(
        release
          ? `Legal hold released for record ${record.record_id}.`
          : `Legal hold placed on record ${record.record_id}.`
      );
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Could not reach the server.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem' }}>
        <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>Legal holds</div>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>
          A record under an active legal hold cannot be deleted. Every placement and release requires a reason and is audit logged.
        </div>
      </div>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}
      {success && (
        <div className="glass-card" role="status" style={{ padding: '0.75rem 1rem', color: 'var(--text-primary)', fontSize: '0.84rem' }}>
          {success}
        </div>
      )}

      {records.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No records available.
        </div>
      ) : records.map((record) => {
        const active = Boolean(record.legal_hold_active);

        return (
          <div key={record.record_id} className="glass-card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 750, color: 'var(--text-primary)' }}>
                  Record {record.record_id}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {record.officer || 'Unknown officer'} · {record.case_ref || 'No case reference'}
                </div>
              </div>
              <div style={{ fontWeight: 750, fontSize: '0.8rem', color: active ? '#f59e0b' : 'var(--text-muted)' }}>
                {active ? 'ACTIVE LEGAL HOLD' : 'NO ACTIVE HOLD'}
              </div>
            </div>

            {active && record.legal_hold_placed_at && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Placed: {formatWhen(record.legal_hold_placed_at)}
              </div>
            )}

            <textarea
              value={reasons[record.record_id] || ''}
              onChange={(e) => setReasons((current) => ({
                ...current,
                [record.record_id]: e.target.value,
              }))}
              placeholder={active ? 'Reason for releasing this legal hold (10–500 characters)' : 'Reason for placing this legal hold (10–500 characters)'}
              rows={2}
              maxLength={500}
              style={{ ...inputStyle, resize: 'vertical', minHeight: 66 }}
              disabled={anyBusy}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {(reasons[record.record_id] || '').length}/500 characters
              </span>
              <button
                type="button"
                onClick={() => updateHold(record, active)}
                disabled={anyBusy || (reasons[record.record_id] || '').trim().length < 10}
                className="btn-primary"
                style={{
                  padding: '0.5rem 0.85rem',
                  background: active ? '#b45309' : undefined,
                }}
              >
                {busyId === record.record_id ? 'Saving...' : active ? 'Release legal hold' : 'Place legal hold'}
              </button>
            </div>
          </div>
        );
      })}

      <button type="button" onClick={onRefresh} disabled={anyBusy} className="btn-secondary" style={{ alignSelf: 'flex-start', padding: '0.5rem 0.85rem' }}>
        <RefreshCw size={14} /> Refresh records
      </button>
    </div>
  );
}

function AuditHistory({ adminKey, onLock }) {
  const [audits, setAudits] = useState([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const limit = 100;

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiFetch(
          `/api/admin/police/audits?limit=${limit}&offset=${offset}`,
          {
            headers: { 'X-Admin-Key': adminKey },
            signal: controller.signal,
          }
        );

        let data = null;
        try { data = await res.json(); } catch { data = null; }

        if (res.status === 401) {
          onLock();
          return;
        }
        if (!res.ok || !Array.isArray(data)) {
          throw new Error(data?.detail || 'Could not load audit history.');
        }
        setAudits(data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Could not reach the server.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, [adminKey, offset, reload]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>Police audit history</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 3 }}>
            Metadata-only history. Newest entries appear first.
          </div>
        </div>
        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          disabled={loading}
          className="btn-secondary"
          style={{ padding: '0.45rem 0.8rem' }}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading audit history...
        </div>
      ) : audits.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No audit entries on this page.
        </div>
      ) : (
        <div className="glass-card" style={{ padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-muted)' }}>
                {['When', 'Record ID', 'Action', 'Reason', 'Actor'].map((heading) => (
                  <th key={heading} style={{ padding: '0.7rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {audits.map((entry, index) => (
                <tr key={`${entry.record_id}-${entry.timestamp}-${entry.action_type}-${index}`} style={{ color: 'var(--text-primary)' }}>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>
                    {formatWhen(entry.timestamp)}
                  </td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>
                    {entry.record_id}
                  </td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>
                    {entry.action_type}
                  </td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', minWidth: 220, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {entry.reason || '-'}
                  </td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>
                    {entry.actor_role}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Showing {audits.length ? offset + 1 : 0}–{offset + audits.length}
        </span>
        <button
          type="button"
          onClick={() => setOffset((value) => Math.max(0, value - limit))}
          disabled={loading || offset === 0}
          className="btn-secondary"
          style={{ padding: '0.45rem 0.8rem' }}
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => setOffset((value) => value + limit)}
          disabled={loading || audits.length < limit}
          className="btn-secondary"
          style={{ padding: '0.45rem 0.8rem' }}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function Records({ adminKey, initial, onLock }) {
  const [records, setRecords] = useState(initial);
  const [activeTab, setActiveTab] = useState('records');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      const { ok, status, data } = await fetchRecords(adminKey);
      if (status === 401) { onLock(); return; }
      if (!ok || !Array.isArray(data)) { setError('Could not refresh the records.'); return; }
      setRecords(data);
    } catch {
      setError('Could not reach the server.');
    } finally {
      setBusy(false);
    }
  };

  const rows = useMemo(() => records.map((r) => ({ ...r, match: matchKind(r.suggested, r.final_sections) })), [records]);

  const counts = useMemo(() => {
    const c = { manual: 0, all: 0, some: 0, none: 0 };
    rows.forEach((r) => { c[r.match] += 1; });
    return c;
  }, [rows]);

  const withAi = counts.all + counts.some + counts.none;

  const shown = rows.filter((r) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return [r.officer, r.station, r.case_ref, r.record_id].some((v) => String(v || '').toLowerCase().includes(q));
  });

  const downloadCsv = () => {
    const header = ['record_id', 'created_at', 'officer', 'station', 'case_ref', 'legal_hold_active', 'suggested', 'final_sections', 'match'];
    const lines = [header.map(csvCell).join(',')];
    shown.forEach((r) => {
      lines.push([
        r.record_id, r.created_at ? new Date(r.created_at * 1000).toISOString() : '',
        r.officer, r.station, r.case_ref, r.legal_hold_active ? 'active' : 'inactive', r.suggested, r.final_sections, MATCH_LABEL[r.match],
      ].map(csvCell).join(','));
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'police-advisor-records.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>Police advisor records</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            The facts an officer typed are never shown here.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" onClick={refresh} disabled={busy} className="btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
            <RefreshCw size={14} /> {busy ? 'Refreshing...' : 'Refresh'}
          </button>
          <button type="button" onClick={downloadCsv} disabled={shown.length === 0} className="btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
            <Download size={14} /> Download CSV
          </button>
          <button type="button" onClick={onLock} className="btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.82rem' }}>
            <LockKeyhole size={14} /> Lock
          </button>
        </div>
      </div>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {[
          ['records', 'Records'],
          ['requests', 'Deletion Requests'],
          ['direct', 'Direct Deletion'],
          ['holds', 'Legal Holds'],
          ['audits', 'Audit History'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            disabled={false}
            aria-current={activeTab === id ? 'page' : undefined}
            title={label}
            className={activeTab === id ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '0.5rem 0.85rem', fontSize: '0.82rem', opacity: 1 }}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'records' && (
        <>
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <Stat label="Records" value={rows.length} />
        <Stat label="With AI suggestions" value={withAi} />
        <Stat label="Recorded without the AI" value={counts.manual} />
        <Stat label="All chosen sections were suggested" value={counts.all} />
        <Stat label="Only some were suggested" value={counts.some} />
        <Stat label="None of the suggestions used" value={counts.none} />
      </div>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter by officer, station, case reference or record id"
        style={inputStyle}
      />

      {shown.length === 0 ? (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          No records to show.
        </div>
      ) : (
        <div className="glass-card" style={{ padding: 0, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-muted)' }}>
                {['#', 'When', 'Officer', 'Station', 'Case ref', 'Legal hold', 'Suggested', 'Chosen', 'Match'].map((h) => (
                  <th key={h} style={{ padding: '0.7rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={r.record_id} style={{ color: 'var(--text-primary)' }}>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{i + 1}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', whiteSpace: 'nowrap' }}>{formatWhen(r.created_at)}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{r.officer}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{r.station || '-'}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{r.case_ref || '-'}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)', color: r.legal_hold_active ? '#f59e0b' : 'var(--text-muted)', fontWeight: r.legal_hold_active ? 700 : 400 }}>{r.legal_hold_active ? 'ACTIVE' : 'None'}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{sectionText(r.suggested)}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{sectionText(r.final_sections)}</td>
                  <td style={{ padding: '0.65rem 0.8rem', borderBottom: '1px solid var(--border-subtle)' }}>{MATCH_LABEL[r.match]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
        "Match" compares an officer's final choice with what the advisor suggested. It measures how often the advisor
        was used as given, not whether either was legally right. Only a lawyer can judge that.
      </div>
      <a href="/admin" style={{ color: 'var(--accent-primary)', fontSize: '0.86rem' }}>Back to the admin dashboard</a>
        </>
      )}

      {activeTab === 'requests' && (
        <DeletionRequests adminKey={adminKey} onLock={onLock} />
      )}

      {activeTab === 'direct' && (
        <DirectDeletion
          adminKey={adminKey}
          records={records}
          onLock={onLock}
          onRefresh={refresh}
        />
      )}

      {activeTab === 'holds' && (
        <LegalHolds
          adminKey={adminKey}
          records={records}
          onLock={onLock}
          onRefresh={refresh}
        />
      )}

      {activeTab === 'audits' && (
        <AuditHistory adminKey={adminKey} onLock={onLock} />
      )}
    </div>
  );
}

export default function AdminPoliceRecords() {
  const [adminKey, setAdminKey] = useState(null);
  const [initial, setInitial] = useState([]);

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
        <button type="button" onClick={toggleTheme} className="btn-secondary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}>
          Switch theme
        </button>
      </div>
      {adminKey ? (
        <Records
          adminKey={adminKey}
          initial={initial}
          onLock={() => { setAdminKey(null); setInitial([]); }}
        />
      ) : (
        <KeyGate onUnlocked={(key, data) => { setInitial(data); setAdminKey(key); }} />
      )}
    </div>
  );
}

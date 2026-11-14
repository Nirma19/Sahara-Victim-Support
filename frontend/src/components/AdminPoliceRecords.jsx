import React, { useState, useMemo } from 'react';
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
    const res = await fetch('/api/admin/police-records', {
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

function Records({ adminKey, initial, onLock }) {
  const [records, setRecords] = useState(initial);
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
    const header = ['record_id', 'created_at', 'officer', 'station', 'case_ref', 'suggested', 'final_sections', 'match'];
    const lines = [header.map(csvCell).join(',')];
    shown.forEach((r) => {
      lines.push([
        r.record_id, r.created_at ? new Date(r.created_at * 1000).toISOString() : '',
        r.officer, r.station, r.case_ref, r.suggested, r.final_sections, MATCH_LABEL[r.match],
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
                {['#', 'When', 'Officer', 'Station', 'Case ref', 'Suggested', 'Chosen', 'Match'].map((h) => (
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

import { apiFetch } from '../api.js';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LockKeyhole, LogOut, Eye, EyeOff, Loader2, AlertTriangle, Scale,
  Search, CheckCircle2, ClipboardList, Copy,
} from 'lucide-react';

// The login token and everything the officer types live ONLY in React memory.
// Nothing is written to localStorage, sessionStorage, cookies or the console.
// Refreshing the page logs the officer out.

const FACTS_MIN = 20;
const FACTS_MAX = 3000;

const DEFAULT_NOTICE =
  'Prototype. Decision support only, not legal advice. Use fictional cases only: ' +
  'the facts you type are sent to an outside AI service.';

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

const KIND = {
  strong: { label: 'Strong fit', color: '#10b981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.4)' },
  fits: { label: 'Fits', color: '#10b981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.4)' },
  partial: { label: 'Partial fit', color: '#d97706', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)' },
  partly_fits: { label: 'Partly fits', color: '#d97706', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.4)' },
  weak: { label: 'Weak fit', color: '#dc2626', bg: 'rgba(220,38,38,0.08)', border: 'rgba(220,38,38,0.35)' },
  does_not_fit: { label: 'Does not fit', color: '#dc2626', bg: 'rgba(220,38,38,0.08)', border: 'rgba(220,38,38,0.35)' },
};

function detailText(detail, fallback) {
  return typeof detail === 'string' && detail ? detail : fallback;
}

function friendlyError(e) {
  if (e && e.name === 'AbortError') {
    return 'The request took too long. The AI service may be busy. Please try again in a few minutes.';
  }
  return 'Could not reach the server. Check your connection and try again.';
}

async function api(path, { method = 'GET', token, body, timeoutMs = 200000 } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await apiFetch(path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    let data = {};
    try { data = await res.json(); } catch { data = {}; }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function formatWhen(ts) {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleString();
}

function buildNote({ me, facts, suggested, finals, caseRef, note, recordId, when }) {
  const sectionList = (list) => (list.length ? list.map((n) => 'BNS ' + n).join(', ') : 'none');
  return [
    'SECTION REASONING NOTE (decision support record)',
    'Record ID: ' + recordId,
    'Date: ' + when,
    'Officer: ' + ((me && me.name) || '') + (me && me.station ? ', ' + me.station : ''),
    caseRef ? 'Case reference: ' + caseRef : null,
    '',
    'Facts as entered:',
    facts,
    '',
    'Sections suggested by the advisor: ' + sectionList(suggested),
    'Sections chosen by the officer: ' + sectionList(finals),
    note ? 'Officer note: ' + note : null,
    '',
    'The advisor gives decision support only. The officer reviewed the suggestions and the official text ' +
      'and is responsible for the sections chosen.',
  ].filter((line) => line !== null).join('\n');
}

function Pill({ kind }) {
  const k = KIND[kind] || KIND.partial;
  return (
    <span
      style={{
        fontSize: '0.74rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: 9999,
        color: k.color, background: k.bg, border: `1px solid ${k.border}`, whiteSpace: 'nowrap',
      }}
    >
      {k.label}
    </span>
  );
}

function Notice({ text }) {
  return (
    <div
      style={{
        display: 'flex', alignItems: 'flex-start', gap: '0.5rem', padding: '0.7rem 0.95rem',
        borderRadius: 8, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)',
        color: 'var(--text-secondary)', fontSize: '0.82rem', lineHeight: 1.5,
      }}
    >
      <AlertTriangle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{text}</span>
    </div>
  );
}

function BulletList({ title, items, accent }) {
  if (!items || items.length === 0) return null;
  return (
    <div style={{ marginTop: '0.7rem' }}>
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: accent, marginBottom: '0.25rem' }}>{title}</div>
      <ul style={{ paddingLeft: '1.15rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
        {items.map((item, i) => (
          <li key={i} style={{ fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function OfficialText({ text }) {
  return (
    <details style={{ marginTop: '0.8rem' }}>
      <summary style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
        Official text of the section
      </summary>
      <pre
        style={{
          whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit', fontSize: '0.82rem',
          lineHeight: 1.55, color: 'var(--text-secondary)', background: 'var(--bg-input)',
          border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '0.7rem 0.85rem', marginTop: '0.4rem',
        }}
      >
        {text}
      </pre>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------
function OfficerLogin({ onLoggedIn, message }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [station, setStation] = useState('');
  const [rank, setRank] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const submit = async () => {
    if (!username.trim() || !password || busy) return;
    if (mode === 'register' && !name.trim()) {
      setError('Please enter your name.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');

    try {
      if (mode === 'login') {
        const { ok, data } = await api('/api/police/login', {
          method: 'POST',
          body: { username: username.trim().toLowerCase(), password },
          timeoutMs: 30000,
        });

        if (!ok) {
          setError(detailText(data.detail, 'Could not log in. Please try again.'));
          return;
        }

        setPassword('');
        onLoggedIn(data.token);
      } else {
        const { ok, data } = await api('/api/police/register', {
          method: 'POST',
          body: {
            username: username.trim().toLowerCase(),
            password,
            name: name.trim(),
            station: station.trim(),
            officer_rank: rank.trim(),
          },
          timeoutMs: 30000,
        });

        if (!ok) {
          setError(detailText(data.detail, 'Could not submit registration. Please try again.'));
          return;
        }

        setPassword('');
        setMode('login');
        setNotice('Registration submitted. Your account is pending Police Admin approval. You can log in after approval.');
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
  };

  return (
    <div className="glass-card" style={{ padding: '1.75rem', maxWidth: 460, margin: '2.5rem auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
        <Scale size={22} color="var(--accent-primary)" />
        <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
          {mode === 'login' ? 'Officer login' : 'Officer registration'}
        </h2>
      </div>

      <Notice text={DEFAULT_NOTICE} />

      {message && mode === 'login' && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {message}
        </div>
      )}

      {notice && (
        <div style={{ ...errorBoxStyle, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', color: 'var(--text-primary)' }}>
          <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {notice}
        </div>
      )}

      {mode === 'register' && (
        <>
          <input
            type="text"
            value={name}
            onChange={(e) => { setName(e.target.value); setError(''); }}
            placeholder="Full name"
            autoComplete="name"
            style={inputStyle}
          />
          <input
            type="text"
            value={station}
            onChange={(e) => { setStation(e.target.value); setError(''); }}
            placeholder="Police station (optional)"
            style={inputStyle}
          />
          <input
            type="text"
            value={rank}
            onChange={(e) => { setRank(e.target.value); setError(''); }}
            placeholder="Rank (optional)"
            style={inputStyle}
          />
        </>
      )}

      <input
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
        <input
          type={show ? 'text' : 'password'}
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          placeholder="Password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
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

      {mode === 'register' && (
        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Username: 4–30 characters using lowercase letters, numbers, dots or underscores.
          Password: 10–100 characters. Registration requires Police Admin approval before login.
        </div>
      )}

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={submit}
        disabled={!username.trim() || !password || busy || (mode === 'register' && !name.trim())}
        className="btn-primary"
        style={{ padding: '0.65rem' }}
      >
        {busy ? (
          <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> {mode === 'login' ? 'Logging in...' : 'Submitting...'}</>
        ) : (
          <><LockKeyhole size={16} /> {mode === 'login' ? 'Log in' : 'Submit registration'}</>
        )}
      </button>

      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
        {mode === 'login' ? (
          <>
            Need an officer account?{' '}
            <button type="button" onClick={() => switchMode('register')} style={{ border: 0, padding: 0, background: 'none', color: 'var(--accent-primary)', cursor: 'pointer', font: 'inherit' }}>
              Register here
            </button>
          </>
        ) : (
          <>
            Already registered?{' '}
            <button type="button" onClick={() => switchMode('login')} style={{ border: 0, padding: 0, background: 'none', color: 'var(--accent-primary)', cursor: 'pointer', font: 'inherit' }}>
              Back to login
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sign-off: the officer records the sections they finally chose
// ---------------------------------------------------------------------------
function SignOff({ token, me, facts, suggested, selected, setSelected, onAuthLost }) {
  const [titles, setTitles] = useState({});
  const [manual, setManual] = useState('');
  const [manualError, setManualError] = useState('');
  const [caseRef, setCaseRef] = useState('');
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);
  const [copied, setCopied] = useState(false);
  const requested = useRef(new Set());

  useEffect(() => {
    selected.forEach(async (n) => {
      if (requested.current.has(n)) return;
      requested.current.add(n);
      try {
        const { ok, status, data } = await api(`/api/police/section/${n}`, { token, timeoutMs: 20000 });
        if (status === 401 || status === 403) { onAuthLost(); return; }
        setTitles((t) => ({ ...t, [n]: ok ? data.title : '(not found)' }));
      } catch {
        requested.current.delete(n);
      }
    });
  }, [selected, token, onAuthLost]);

  const addManual = async () => {
    const n = parseInt(manual, 10);
    if (Number.isNaN(n)) return;
    setManualError('');
    try {
      const { ok, status, data } = await api(`/api/police/section/${n}`, { token, timeoutMs: 20000 });
      if (status === 401 || status === 403) { onAuthLost(); return; }
      if (!ok) {
        setManualError(detailText(data.detail, 'That section number is not in the loaded BNS text.'));
        return;
      }
      setTitles((t) => ({ ...t, [n]: data.title }));
      setSelected((s) => (s.includes(n) ? s : [...s, n]));
      setManual('');
    } catch (e) {
      setManualError(friendlyError(e));
    }
  };

  const save = async () => {
    if (!confirmed || selected.length === 0 || saving) return;
    setSaving(true);
    setError('');
    try {
      const { ok, status, data } = await api('/api/police/record', {
        method: 'POST',
        token,
        timeoutMs: 30000,
        body: {
          facts,
          suggested_sections: suggested,
          final_sections: selected,
          case_ref: caseRef.trim(),
          note: note.trim(),
          reviewed_confirmed: true,
        },
      });
      if (status === 401 || status === 403) { onAuthLost(); return; }
      if (!ok) {
        setError(detailText(data.detail, 'Could not save the record.'));
        return;
      }
      setSaved({
        recordId: data.record_id,
        noteText: buildNote({
          me, facts, suggested, finals: data.final_sections || selected,
          caseRef: caseRef.trim(), note: note.trim(), recordId: data.record_id,
          when: new Date().toLocaleString(),
        }),
      });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <ClipboardList size={18} color="var(--accent-primary)" />
        <strong style={{ color: 'var(--text-primary)' }}>Record your decision</strong>
      </div>

      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
        Sections you have chosen. Pick them from the suggestions above, or add a number yourself.
      </div>
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        {selected.length === 0 && (
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>None chosen yet.</span>
        )}
        {selected.map((n) => (
          <span
            key={n}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.25rem 0.65rem',
              borderRadius: 9999, background: 'rgba(99,102,241,0.12)', border: '1px solid var(--accent-primary)',
              fontSize: '0.8rem', color: 'var(--text-primary)',
            }}
          >
            BNS {n}{titles[n] ? ': ' + titles[n] : ''}
            <button
              type="button"
              onClick={() => setSelected((s) => s.filter((x) => x !== n))}
              aria-label={`Remove BNS ${n}`}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
            >
              x
            </button>
          </span>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="number"
          min="1"
          max="999"
          value={manual}
          onChange={(e) => { setManual(e.target.value); setManualError(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') addManual(); }}
          placeholder="Add a section number"
          style={{ ...inputStyle, maxWidth: 220 }}
        />
        <button type="button" onClick={addManual} disabled={!manual} className="btn-secondary" style={{ padding: '0.5rem 0.9rem', fontSize: '0.84rem' }}>
          Add
        </button>
        {manualError && <span style={{ fontSize: '0.8rem', color: '#f87171' }}>{manualError}</span>}
      </div>

      <input
        type="text"
        maxLength={60}
        value={caseRef}
        onChange={(e) => setCaseRef(e.target.value)}
        placeholder="Case reference (optional)"
        style={inputStyle}
      />
      <textarea
        rows={2}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Your note (optional). Why did you choose these sections?"
        style={{ ...inputStyle, resize: 'vertical' }}
      />

      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer', fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          style={{ marginTop: 3, width: 16, height: 16, accentColor: 'var(--accent-primary)' }}
        />
        <span>I reviewed the suggestions and the official text, and I am responsible for the sections chosen.</span>
      </label>

      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}

      {!saved ? (
        <button
          type="button"
          onClick={save}
          disabled={!confirmed || selected.length === 0 || saving}
          className="btn-primary"
          style={{ alignSelf: 'flex-start', padding: '0.6rem 1.2rem' }}
        >
          {saving ? (
            <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Saving...</>
          ) : (
            <><CheckCircle2 size={16} /> Save record</>
          )}
        </button>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ color: '#10b981', fontWeight: 700, fontSize: '0.9rem' }}>
            Record saved. ID: {saved.recordId}
          </div>
          <textarea readOnly rows={9} value={saved.noteText} style={{ ...inputStyle, fontFamily: 'monospace', fontSize: '0.8rem' }} />
          <button
            type="button"
            className="btn-secondary"
            style={{ alignSelf: 'flex-start', padding: '0.45rem 0.95rem', fontSize: '0.84rem' }}
            onClick={async () => {
              const ok = await copyText(saved.noteText);
              setCopied(ok);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            <Copy size={15} /> {copied ? 'Copied' : 'Copy note for the case file'}
          </button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 1: suggest sections
// ---------------------------------------------------------------------------
function SuggestPanel({ token, me, onAuthLost }) {
  const [facts, setFacts] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [advisedFacts, setAdvisedFacts] = useState('');
  const [selected, setSelected] = useState([]);
  const [manual, setManual] = useState(false);

  const run = async () => {
    const text = facts.trim();
    if (text.length < FACTS_MIN || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    setSelected([]);
    try {
      setManual(false);
      const { ok, status, data } = await api('/api/police/advise', { method: 'POST', token, body: { facts: text } });
      if (status === 401 || status === 403) { onAuthLost(); return; }
      if (!ok) {
        setError(detailText(data.detail, 'Could not get suggestions. Please try again.'));
        return;
      }
      setAdvisedFacts(text);
      setResult(data);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  const toggle = (n) => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        <label htmlFor="facts-box" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          Facts of the case
        </label>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Describe what happened in plain words (English or Hindi). Facts only. Do not type real names, phone numbers or addresses.
        </div>
        <textarea
          id="facts-box"
          rows={7}
          maxLength={FACTS_MAX}
          value={facts}
          onChange={(e) => { setFacts(e.target.value); setError(''); }}
          placeholder="Example: A man has been following a woman to her college every day for three weeks and messaging her on Instagram even after she told him to stop."
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', color: facts.trim().length < FACTS_MIN ? 'var(--text-muted)' : '#10b981' }}>
            {facts.length} / {FACTS_MAX} (at least {FACTS_MIN})
          </span>
          <button
            type="button"
            onClick={run}
            disabled={facts.trim().length < FACTS_MIN || loading}
            className="btn-primary"
            style={{ padding: '0.6rem 1.3rem' }}
          >
            {loading ? (
              <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Working...</>
            ) : (
              <><Search size={16} /> Suggest sections</>
            )}
          </button>
        </div>
        {loading && (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Searching the official BNS text and asking the AI. This can take up to a minute when the AI service is busy.
          </div>
        )}
        {!result && !loading && facts.trim().length >= FACTS_MIN && (
          <button
            type="button"
            onClick={() => { setAdvisedFacts(facts.trim()); setSelected([]); setManual(true); }}
            className="btn-secondary"
            style={{ alignSelf: 'flex-start', padding: '0.4rem 0.9rem', fontSize: '0.8rem' }}
          >
            Skip the AI and record my own decision
          </button>
        )}
        {error && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            {error}
          </div>
        )}
      </div>

      {!result && manual && (
        <SignOff
          token={token}
          me={me}
          facts={advisedFacts}
          suggested={[]}
          selected={selected}
          setSelected={setSelected}
          onAuthLost={onAuthLost}
        />
      )}

      {result && (
        <>
          {result.overall_note && (
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55, padding: '0 0.25rem' }}>
              {result.overall_note}
            </div>
          )}
          {result.suggestions.length === 0 && (
            <div className="glass-card" style={{ padding: '1.1rem 1.25rem', fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              No section clearly fits these facts. Add more detail, or consult a legal officer.
            </div>
          )}
          {result.suggestions.map((s) => (
            <div key={s.number} className="glass-card" style={{ padding: '1.1rem 1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '1.02rem', color: 'var(--text-primary)' }}>
                    BNS {s.number}: {s.title}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.chapter}</div>
                </div>
                <Pill kind={s.fit} />
              </div>
              <BulletList title="Facts that support it" items={s.supporting_facts} accent="#10b981" />
              <BulletList title="Elements the facts do not yet establish" items={s.missing_elements} accent="#d97706" />
              <BulletList title="Questions to ask the complainant" items={s.questions_for_complainant} accent="var(--accent-primary)" />
              {s.note && (
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.7rem', lineHeight: 1.5 }}>{s.note}</div>
              )}
              <OfficialText text={s.official_text} />
              <button
                type="button"
                onClick={() => toggle(s.number)}
                className={selected.includes(s.number) ? 'btn-primary' : 'btn-secondary'}
                style={{ marginTop: '0.85rem', padding: '0.45rem 1rem', fontSize: '0.84rem' }}
              >
                {selected.includes(s.number) ? 'Chosen (click to remove)' : 'Use this section'}
              </button>
            </div>
          ))}
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', padding: '0 0.25rem' }}>
            The AI was shown only these sections: {result.candidates_considered.map((n) => 'BNS ' + n).join(', ')}.
          </div>
          <SignOff
            token={token}
            me={me}
            facts={advisedFacts}
            suggested={result.suggestions.map((s) => s.number)}
            selected={selected}
            setSelected={setSelected}
            onAuthLost={onAuthLost}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 2: check the section I plan to use
// ---------------------------------------------------------------------------
function CheckPanel({ token, me, onAuthLost }) {
  const [facts, setFacts] = useState('');
  const [sectionInput, setSectionInput] = useState('');
  const [lookup, setLookup] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [checkedFacts, setCheckedFacts] = useState('');
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    const n = parseInt(sectionInput, 10);
    if (!sectionInput || Number.isNaN(n)) { setLookup(''); return undefined; }
    const timer = setTimeout(async () => {
      try {
        const { ok, status, data } = await api(`/api/police/section/${n}`, { token, timeoutMs: 20000 });
        if (status === 401 || status === 403) { onAuthLost(); return; }
        setLookup(ok ? `BNS ${n}: ${data.title}` : 'That section number is not in the loaded BNS text.');
      } catch {
        setLookup('');
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [sectionInput, token, onAuthLost]);

  const run = async () => {
    const text = facts.trim();
    const n = parseInt(sectionInput, 10);
    if (text.length < FACTS_MIN || Number.isNaN(n) || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    setSelected([]);
    try {
      const { ok, status, data } = await api('/api/police/check-section', {
        method: 'POST', token, body: { facts: text, section: n },
      });
      if (status === 401 || status === 403) { onAuthLost(); return; }
      if (!ok) {
        setError(detailText(data.detail, 'Could not check the section. Please try again.'));
        return;
      }
      setCheckedFacts(text);
      setResult(data);
      setSelected([n]);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  };

  const canRun = facts.trim().length >= FACTS_MIN && sectionInput && !loading;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        <label htmlFor="check-facts-box" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          Check the section you plan to use
        </label>
        <textarea
          id="check-facts-box"
          rows={6}
          maxLength={FACTS_MAX}
          value={facts}
          onChange={(e) => { setFacts(e.target.value); setError(''); }}
          placeholder="Facts of the case (facts only, no real names, phone numbers or addresses)."
          style={{ ...inputStyle, resize: 'vertical' }}
        />
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="number"
            min="1"
            max="999"
            value={sectionInput}
            onChange={(e) => { setSectionInput(e.target.value); setError(''); }}
            placeholder="BNS section number"
            style={{ ...inputStyle, maxWidth: 220 }}
          />
          <button type="button" onClick={run} disabled={!canRun} className="btn-primary" style={{ padding: '0.6rem 1.3rem' }}>
            {loading ? (
              <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Working...</>
            ) : (
              <><CheckCircle2 size={16} /> Check this section</>
            )}
          </button>
        </div>
        {lookup && <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{lookup}</div>}
        {loading && (
          <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Comparing the facts with the official text. This can take up to a minute when the AI service is busy.
          </div>
        )}
        {error && (
          <div style={errorBoxStyle}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            {error}
          </div>
        )}
      </div>

      {result && (
        <>
          <div className="glass-card" style={{ padding: '1.1rem 1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.02rem', color: 'var(--text-primary)' }}>
                  BNS {result.section.number}: {result.section.title}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>{result.section.chapter}</div>
              </div>
              <Pill kind={result.verdict} />
            </div>
            <BulletList title="Facts that support it" items={result.supporting_facts} accent="#10b981" />
            <BulletList title="Elements the facts do not yet establish" items={result.missing_elements} accent="#d97706" />
            <BulletList title="Questions to ask the complainant" items={result.questions_for_complainant} accent="var(--accent-primary)" />
            {result.note && (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.7rem', lineHeight: 1.5 }}>{result.note}</div>
            )}
            {result.closer_alternatives.length > 0 && (
              <div style={{ marginTop: '0.8rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#dc2626', marginBottom: '0.3rem' }}>
                  Sections that may fit better
                </div>
                {result.closer_alternatives.map((a) => (
                  <div key={a.number} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                    <span style={{ fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.5, flex: '1 1 260px' }}>
                      <strong>BNS {a.number}: {a.title}.</strong> {a.why}
                    </span>
                    <button
                      type="button"
                      onClick={() => { setSectionInput(String(a.number)); setResult(null); }}
                      className="btn-secondary"
                      style={{ padding: '0.3rem 0.75rem', fontSize: '0.78rem' }}
                    >
                      Check this one instead
                    </button>
                  </div>
                ))}
              </div>
            )}
            <OfficialText text={result.section.official_text} />
          </div>
          <SignOff
            token={token}
            me={me}
            facts={checkedFacts}
            suggested={result.closer_alternatives.map((a) => a.number)}
            selected={selected}
            setSelected={setSelected}
            onAuthLost={onAuthLost}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 3: my records
// ---------------------------------------------------------------------------
function RecordsPanel({ token, me, active, onAuthLost }) {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      try {
        const { ok, status, data } = await api('/api/police/records', { token, timeoutMs: 30000 });
        if (status === 401 || status === 403) { onAuthLost(); return; }
        if (cancelled) return;
        if (!ok) { setError(detailText(data.detail, 'Could not load your records.')); return; }
        setError('');
        setRecords(Array.isArray(data) ? data : []);
      } catch (e) {
        if (!cancelled) setError(friendlyError(e));
      }
    })();
    return () => { cancelled = true; };
  }, [active, token, onAuthLost]);

  const asList = (csv) => (csv ? csv.split(',').filter(Boolean).map(Number) : []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
      {error && (
        <div style={errorBoxStyle}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          {error}
        </div>
      )}
      {records === null && !error && (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
          <Loader2 size={26} style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      )}
      {records && records.length === 0 && (
        <div className="glass-card" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          No records yet. A record is saved when you sign off on your chosen sections.
        </div>
      )}
      {records && records.map((r) => (
        <div key={r.record_id} className="glass-card" style={{ padding: '1rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--text-primary)' }}>
              {r.case_ref ? `Case ${r.case_ref}` : 'No case reference'}
            </strong>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {formatWhen(r.created_at)} &middot; ID {r.record_id}
            </span>
          </div>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.4rem', lineHeight: 1.5 }}>
            Chosen: {asList(r.final_sections).map((n) => 'BNS ' + n).join(', ') || 'none'}
            <br />
            Suggested: {asList(r.suggested).map((n) => 'BNS ' + n).join(', ') || 'none'}
          </div>
          <details style={{ marginTop: '0.5rem' }}>
            <summary style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Facts and note
            </summary>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.84rem', color: 'var(--text-primary)', marginTop: '0.4rem', lineHeight: 1.5 }}>
              {r.facts}
              {r.note ? '\n\nNote: ' + r.note : ''}
            </div>
          </details>
          <button
            type="button"
            className="btn-secondary"
            style={{ marginTop: '0.6rem', padding: '0.4rem 0.9rem', fontSize: '0.8rem' }}
            onClick={async () => {
              const text = buildNote({
                me, facts: r.facts, suggested: asList(r.suggested), finals: asList(r.final_sections),
                caseRef: r.case_ref, note: r.note, recordId: r.record_id, when: formatWhen(r.created_at),
              });
              const ok = await copyText(text);
              setCopiedId(ok ? r.record_id : '');
              setTimeout(() => setCopiedId(''), 2000);
            }}
          >
            <Copy size={14} /> {copiedId === r.record_id ? 'Copied' : 'Copy note for the case file'}
          </button>
        </div>
      ))}
    </div>
  );
}


function OfficerAccountSettings({ token, onAuthLost, onUsernameUpdated }) {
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

      const { ok, status, data } = await api('/api/police/account', {
        method: 'PATCH',
        token,
        body,
        timeoutMs: 30000,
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
// After login
// ---------------------------------------------------------------------------
function PoliceHome({ token, onLogout, onAuthLost }) {
  const [me, setMe] = useState(null);
  const [tab, setTab] = useState('suggest');
  const [showAccountSettings, setShowAccountSettings] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { ok, status, data } = await api('/api/police/me', { token, timeoutMs: 20000 });
        if (status === 401 || status === 403) { onAuthLost(); return; }
        if (ok) setMe(data);
      } catch {
        // the panels will show their own connection errors
      }
    })();
  }, [token, onAuthLost]);

  const tabs = [['suggest', 'Suggest sections'], ['check', 'Check my section'], ['records', 'My records']];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="glass-card" style={{ padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.05rem' }}>
            {me ? `Welcome, ${me.name}` : 'Section advisor'}
          </div>
          {me && (me.station || me.rank) && (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              {[me.rank, me.station].filter(Boolean).join(' - ')}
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
        <OfficerAccountSettings
          token={token}
          onAuthLost={onAuthLost}
          onUsernameUpdated={(username) => setMe((current) => current ? { ...current, username } : current)}
        />
      )}

      <Notice text={(me && me.notice) || DEFAULT_NOTICE} />

      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            style={{
              cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600, padding: '0.5rem 1rem', borderRadius: 9999,
              border: tab === key ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
              background: tab === key ? 'rgba(99,102,241,0.12)' : 'var(--bg-input)',
              color: 'var(--text-primary)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      <div style={{ display: tab === 'suggest' ? 'block' : 'none' }}>
        <SuggestPanel token={token} me={me} onAuthLost={onAuthLost} />
      </div>
      <div style={{ display: tab === 'check' ? 'block' : 'none' }}>
        <CheckPanel token={token} me={me} onAuthLost={onAuthLost} />
      </div>
      <div style={{ display: tab === 'records' ? 'block' : 'none' }}>
        <RecordsPanel token={token} me={me} active={tab === 'records'} onAuthLost={onAuthLost} />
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

export default function PolicePortal() {
  const [token, setToken] = useState(null);
  const [message, setMessage] = useState('');

  const onAuthLost = useCallback((reason) => {
    setToken(null);
    setMessage(reason || 'Your session ended. Please log in again.');
  }, []);

  const onLogout = async () => {
    const current = token;
    setToken(null);
    setMessage('');
    if (current) {
      try { await api('/api/police/logout', { method: 'POST', token: current, timeoutMs: 15000 }); } catch { /* ignore */ }
    }
  };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: '1.1rem' }}>
          Sahara Police Section Advisor (prototype)
        </div>
        <button type="button" onClick={toggleTheme} className="btn-secondary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}>
          Switch theme
        </button>
      </div>
      {token ? (
        <PoliceHome token={token} onLogout={onLogout} onAuthLost={onAuthLost} />
      ) : (
        <OfficerLogin message={message} onLoggedIn={(t) => { setMessage(''); setToken(t); }} />
      )}
    </div>
  );
}

import { apiFetch } from '../api.js';
import React, { useState } from 'react';
import { FileText, Sparkles, Copy, Download, CheckCircle2, ShieldCheck, AlertCircle, FileCheck, Loader2, HelpCircle } from 'lucide-react';

export default function DraftGeneratorScreen({ sessionId }) {
  const [incidentType, setIncidentType] = useState('Cyber Financial Fraud');
  const [dateLocation, setDateLocation] = useState('');
  const [narrative, setNarrative] = useState('');
  const [evidenceList, setEvidenceList] = useState('');
  
  const [generating, setGenerating] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [isDraftType, setIsDraftType] = useState(false);
  const [copied, setCopied] = useState(false);

  // Claim verification state
  const [claimToVerify, setClaimToVerify] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null);

  const handleGenerateDraft = async () => {
    if (!narrative.trim()) {
      alert('Please enter a brief narrative of what happened.');
      return;
    }

    setGenerating(true);
    setDraftText('');
    setIsDraftType(false);

    const promptMessage = `Incident category: ${incidentType}. Date/time/location: ${dateLocation || 'Not specified'}. What happened: ${narrative}. Evidence available: ${evidenceList || 'None specified'}. Please write this as a formal complaint.`;

    try {
      const response = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: promptMessage,
          conversation_history: '',
          session_id: sessionId,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setDraftText(data.detail || 'Could not generate a formal draft. Please try again.');
        setIsDraftType(false);
        return;
      }
      if (data.type === 'draft' && data.reply) {
        setDraftText(data.reply);
        setIsDraftType(true);
      } else {
        setDraftText('Could not generate a formal draft, please add more detail and try again.');
        setIsDraftType(false);
      }
    } catch (err) {
      setDraftText('Could not generate a formal draft, please add more detail and try again.');
      setIsDraftType(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyDraft = () => {
    if (!isDraftType || !draftText) return;
    navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadDraft = () => {
    if (!isDraftType || !draftText) return;
    const element = document.createElement('a');
    const file = new Blob([draftText], { type: 'text/plain' });
    const downloadUrl = URL.createObjectURL(file);
    element.href = downloadUrl;
    element.download = `Sahara_Complaint_Draft_${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  const handleVerifyClaim = async () => {
    if (!claimToVerify.trim()) return;
    setVerifying(true);
    setVerificationResult(null);

    try {
      const response = await apiFetch('/api/verify-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: claimToVerify }),
      });

      const data = await response.json();
      if (!response.ok) {
        setVerificationResult({
          verdict: 'check_failed',
          explanation: data.detail || 'Claim verification service returned an error.',
          sources: []
        });
        return;
      }
      setVerificationResult(data);
    } catch (err) {
      setVerificationResult({
        verdict: 'check_failed',
        explanation: 'Failed to connect to verification service.',
        sources: []
      });
    } finally {
      setVerifying(false);
    }
  };

  // Format draft text with highlighted bracketed placeholders
  const renderFormattedDraft = (text) => {
    if (!text) return null;
    const parts = text.split(/(\[[A-Z0-9_ ]+\])/g);
    return parts.map((part, i) => {
      if (/^\[[A-Z0-9_ ]+\]$/.test(part)) {
        return (
          <span 
            key={i} 
            style={{ 
              background: 'rgba(245, 158, 11, 0.25)', 
              color: '#fef08a', 
              padding: '0.1rem 0.35rem', 
              borderRadius: '4px',
              border: '1px border rgba(245, 158, 11, 0.4)',
              fontWeight: '700' 
            }}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
      {/* Left Column: Form Controls */}
      <div className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <FileText size={22} color="var(--accent-primary)" />
          Complaint Draft Generator
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          Provide key facts about your case below. The AI will format a legal, ready-to-submit complaint with bracketed placeholders (`[NAME]`, `[DATE]`) for missing private details.
        </p>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
            Incident Category
          </label>
          <select
            value={incidentType}
            onChange={(e) => setIncidentType(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '0.65rem',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              outline: 'none'
            }}
          >
            <option value="Cyber Financial Fraud">Cyber Financial Fraud (Phishing, Unauthorized Debit)</option>
            <option value="Online Harassment & Stalking">Online Harassment / Cyberstalking / Morphing</option>
            <option value="Domestic / Physical Violence">Domestic / Physical Violence</option>
            <option value="Identity Theft & Defamation">Identity Theft & Defamation</option>
            <option value="General Police Complaint">General Police FIR / Incident Complaint</option>
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
            Date, Time & Location (Optional)
          </label>
          <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
            type="text"
            placeholder="e.g. 26 Sept 2026, 4:30 PM, Bengaluru / Online"
            value={dateLocation}
            onChange={(e) => setDateLocation(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '0.65rem',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              outline: 'none'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
            What Happened? (Key Facts)
          </label>
          <textarea data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
            rows={5}
            placeholder="Describe chronological events, unauthorized transactions, or threats received..."
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '0.65rem',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              outline: 'none',
              resize: 'vertical'
            }}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
            Evidence Available
          </label>
          <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
            type="text"
            placeholder="e.g. Screenshots of WhatsApp chats, Bank transaction ID #9821, Audio clip"
            value={evidenceList}
            onChange={(e) => setEvidenceList(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '0.65rem',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              outline: 'none'
            }}
          />
        </div>

        <button
          onClick={handleGenerateDraft}
          disabled={generating || !narrative.trim()}
          className="btn-primary"
          style={{ width: '100%', padding: '0.85rem' }}
        >
          {generating ? (
            <>
              <Loader2 size={18} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
              Drafting Legal Complaint...
            </>
          ) : (
            <>
              <Sparkles size={18} /> Generate Formal Draft
            </>
          )}
        </button>
      </div>

      {/* Right Column: Draft Preview & Verification */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        {/* Draft Output Box */}
        <div className="glass-card" style={{ flex: 1, padding: '1.5rem', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <FileCheck size={20} color="var(--accent-success)" />
              Generated Complaint Preview
            </h3>

            {draftText && (
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  onClick={handleCopyDraft} 
                  disabled={!isDraftType} 
                  className="btn-secondary" 
                  style={{ 
                    padding: '0.4rem 0.75rem', 
                    fontSize: '0.8rem',
                    opacity: !isDraftType ? 0.5 : 1,
                    cursor: !isDraftType ? 'not-allowed' : 'pointer'
                  }}
                >
                  {copied ? <CheckCircle2 size={14} color="#10b981" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button 
                  onClick={handleDownloadDraft} 
                  disabled={!isDraftType} 
                  className="btn-secondary" 
                  style={{ 
                    padding: '0.4rem 0.75rem', 
                    fontSize: '0.8rem',
                    opacity: !isDraftType ? 0.5 : 1,
                    cursor: !isDraftType ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Download size={14} /> Download TXT
                </button>
              </div>
            )}
          </div>

          <div
            style={{
              flex: 1,
              minHeight: '260px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '10px',
              padding: '1.25rem',
              fontFamily: isDraftType ? 'monospace' : 'inherit',
              fontSize: '0.88rem',
              color: 'var(--text-primary)',
              whiteSpace: 'pre-wrap',
              overflowY: 'auto'
            }}
          >
            {draftText ? (
              isDraftType ? (
                renderFormattedDraft(draftText)
              ) : (
                <span style={{ color: 'var(--text-secondary, #94a3b8)', fontStyle: 'italic' }}>
                  {draftText}
                </span>
              )
            ) : (
              <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                Your generated legal complaint draft will appear here once created. Fill in the incident narrative and click "Generate Formal Draft".
              </span>
            )}
          </div>
        </div>

        {/* Fact-Checker Verification Section */}
        <div className="glass-card" style={{ padding: '1.25rem' }}>
          <h4 style={{ fontSize: '0.98rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <ShieldCheck size={18} color="var(--accent-primary)" />
            Verify Legal Fact / Procedure Claim
          </h4>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            Have a specific legal claim or procedure in your draft? Test it against verified legal knowledge base:
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
              type="text"
              placeholder="e.g. Police must register Zero FIR regardless of jurisdiction"
              value={claimToVerify}
              onChange={(e) => setClaimToVerify(e.target.value)}
              style={{
                flex: 1,
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                padding: '0.5rem 0.8rem',
                color: 'var(--text-primary)',
                fontSize: '0.85rem'
              }}
            />
            <button
              onClick={handleVerifyClaim}
              disabled={verifying || !claimToVerify.trim()}
              className="btn-primary"
              style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem' }}
            >
              {verifying ? 'Checking...' : 'Verify Claim'}
            </button>
          </div>

          {verificationResult && (
            <div 
              style={{ 
                background: 'var(--bg-input)', 
                border: '1px solid var(--border-subtle)', 
                borderRadius: '8px', 
                padding: '0.75rem',
                fontSize: '0.84rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
                <span style={{ fontWeight: '700', color: 'var(--text-primary)' }}>Verdict:</span>
                {verificationResult.verdict === 'supported' && (
                  <span className="badge badge-emerald">✓ Verified & Supported</span>
                )}
                {verificationResult.verdict === 'contradicted' && (
                  <span className="badge badge-amber">⚠️ Contradicted by Law</span>
                )}
                {verificationResult.verdict === 'not_covered' && (
                  <span className="badge badge-indigo">ℹ️ Not Covered in Corpus</span>
                )}
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                {verificationResult.explanation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

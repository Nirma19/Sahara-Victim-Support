import React, { useState } from 'react';
import { UserCheck, Shield, Lock, Copy, Check, Search, AlertCircle, Clock, CheckCircle, XCircle, Loader2, FileBadge, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function HelperApplicationScreen() {
  const navigate = useNavigate();

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    credential_type: 'Bar Council License',
    credential_number: '',
    specialty: 'Legal Aid',
    languages: '',
    city: '',
    state: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [submittedApp, setSubmittedApp] = useState(null); // { helper_id, status }

  // Status Check State
  const [statusInputId, setStatusInputId] = useState('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusResult, setStatusResult] = useState(null); // { status } or null
  const [statusError, setStatusError] = useState('');

  // Copy state
  const [copied, setCopied] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    setApplyError('');

    if (!formData.name.trim()) {
      setApplyError('Please enter your full name.');
      return;
    }
    if (!formData.credential_number.trim()) {
      setApplyError('Please enter your credential or license number.');
      return;
    }
    if (!formData.languages.trim()) {
      setApplyError('Please specify the languages you speak (e.g. English, Hindi).');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/helper/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${response.status})`);
      }

      const data = await response.json();
      setSubmittedApp(data);
      // Pre-fill status input box with the newly generated helper_id
      if (data.helper_id) {
        setStatusInputId(data.helper_id);
      }
    } catch (err) {
      setApplyError(err.message || 'Failed to submit application. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckStatus = async (e) => {
    if (e) e.preventDefault();
    setStatusError('');
    setStatusResult(null);

    const cleanId = statusInputId.trim();
    if (!cleanId) {
      setStatusError('Please enter an Application ID.');
      return;
    }

    setCheckingStatus(true);

    try {
      const response = await fetch(`/api/helper/status?helper_id=${encodeURIComponent(cleanId)}`);

      if (response.status === 404) {
        setStatusError('Application not found. Check the ID and try again.');
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error (${response.status})`);
      }

      const data = await response.json();
      setStatusResult(data);
    } catch (err) {
      setStatusError(err.message || 'Failed to retrieve application status. Please try again.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.3)', color: '#fbbf24' }}>
            <Clock size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Pending Review</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>Your application has been received and is under manual review by our team.</div>
            </div>
          </div>
        );
      case 'verified':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', color: '#34d399' }}>
            <CheckCircle size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Verified Specialist</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>Congratulations! Your application is approved and you are now active as a verified helper.</div>
            </div>
          </div>
        );
      case 'rejected':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.85rem 1.1rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#f87171' }}>
            <XCircle size={22} />
            <div>
              <div style={{ fontWeight: '700', fontSize: '0.98rem' }}>Application Rejected</div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}>This application was not approved. If you believe this is an error, please reach out to admin support.</div>
            </div>
          </div>
        );
      default:
        return (
          <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Status: <strong>{status}</strong>
          </div>
        );
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', maxWidth: '840px', margin: '0 auto' }}>
      
      {/* Header Banner */}
      <div className="glass-card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ background: 'rgba(99, 102, 241, 0.15)', padding: '0.6rem', borderRadius: '12px', border: '1px solid rgba(99, 102, 241, 0.3)', display: 'flex' }}>
              <UserCheck size={26} color="var(--accent-primary)" />
            </div>
            <div>
              <h1 style={{ fontSize: '1.45rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                Become a Sahara Verified Helper
              </h1>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Join our network of verified legal aid professionals, counselors, and cybercrime specialists.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/')}
            className="btn-secondary"
            style={{ padding: '0.45rem 0.9rem', fontSize: '0.82rem' }}
          >
            <ArrowLeft size={14} /> Back to Main Site
          </button>
        </div>
      </div>

      {/* Primary Application Area */}
      {!submittedApp ? (
        <div className="glass-card" style={{ padding: '1.75rem' }}>
          
          {/* Privacy Note Required by Spec */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem',
              background: 'rgba(99, 102, 241, 0.08)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: '12px',
              padding: '1rem 1.15rem',
              marginBottom: '1.5rem',
              color: 'var(--text-primary)',
              fontSize: '0.88rem',
              lineHeight: 1.5,
            }}
          >
            <Lock size={20} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong style={{ color: 'var(--accent-primary)', display: 'block', marginBottom: '0.15rem', fontSize: '0.9rem' }}>
                Privacy & Confidentiality Notice
              </strong>
              Your name, credential details, location and the IP address used to submit this application are visible only to Sahara administrators. They are never shown to people seeking help, and may be shared with law enforcement on a lawful request.
            </div>
          </div>

          {/* Form Title */}
          <h2 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileBadge size={20} color="var(--accent-primary)" /> Helper Credential Application
          </h2>

          {/* Error Message Bar */}
          {applyError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                fontSize: '0.88rem',
                marginBottom: '1.25rem',
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{applyError}</span>
            </div>
          )}

          {/* Application Form */}
          <form onSubmit={handleApplySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            
            {/* Full Name */}
            <div>
              <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                Full Name <span style={{ color: 'var(--accent-sos)' }}>*</span>
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                placeholder="e.g. Adv. Rajesh Sharma"
                style={{
                  width: '100%',
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '0.7rem 0.9rem',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* Grid for Credential Type & Number */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Credential Type <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <select
                  name="credential_type"
                  value={formData.credential_type}
                  onChange={handleInputChange}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                >
                  <option value="Bar Council License">Bar Council License</option>
                  <option value="Psychology/Counseling License">Psychology/Counseling License</option>
                  <option value="NGO Letter">NGO Letter</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Credential / License Number <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <input
                  type="text"
                  name="credential_number"
                  value={formData.credential_number}
                  onChange={handleInputChange}
                  placeholder="e.g. MAH/10422/2018"
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Grid for Specialty & Languages */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Primary Specialty <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <select
                  name="specialty"
                  value={formData.specialty}
                  onChange={handleInputChange}
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                >
                  <option value="Legal Aid">Legal Aid</option>
                  <option value="Trauma Counselor">Trauma Counselor</option>
                  <option value="Cybercrime Specialist">Cybercrime Specialist</option>
                  <option value="Emergency Shelter & Advocacy">Emergency Shelter & Advocacy</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  Languages Spoken <span style={{ color: 'var(--accent-sos)' }}>*</span>
                </label>
                <input
                  type="text"
                  name="languages"
                  value={formData.languages}
                  onChange={handleInputChange}
                  placeholder='e.g. "English, Hindi"'
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Grid for City & State */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  City
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  placeholder="e.g. Mumbai"
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.86rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                  State
                </label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleInputChange}
                  placeholder="e.g. Maharashtra"
                  style={{
                    width: '100%',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '0.7rem 0.9rem',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {/* Submit Button */}
            <div style={{ marginTop: '0.5rem' }}>
              <button
                type="submit"
                className="btn-primary"
                disabled={submitting}
                style={{ width: '100%', padding: '0.85rem', fontSize: '0.95rem' }}
              >
                {submitting ? (
                  <>
                    <Loader2 size={18} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                    Submitting Application...
                  </>
                ) : (
                  <>Submit Helper Application</>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Confirmation Screen on Successful Application */
        <div className="glass-card" style={{ padding: '2rem', textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '1rem', borderRadius: '50%', marginBottom: '1rem' }}>
            <CheckCircle size={48} />
          </div>

          <h2 style={{ fontSize: '1.4rem', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
            Application Submitted Successfully!
          </h2>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem', maxWidth: '560px', margin: '0 auto 1.5rem' }}>
            Thank you for applying to support victims on Sahara. Your credentials have been securely stored for administrator review.
          </p>

          {/* Helper ID Prominent Box */}
          <div
            style={{
              background: 'var(--bg-input)',
              border: '1px solid var(--border-glow)',
              borderRadius: '12px',
              padding: '1.25rem',
              maxWidth: '480px',
              margin: '0 auto 1.5rem',
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.15)',
            }}
          >
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.4rem', fontWeight: '600' }}>
              Your Application ID
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <code style={{ fontFamily: 'monospace', fontSize: '1.2rem', fontWeight: '700', color: 'var(--accent-primary)', letterSpacing: '0.05em' }}>
                {submittedApp.helper_id}
              </code>
              <button
                onClick={() => copyToClipboard(submittedApp.helper_id)}
                className="btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                title="Copy Application ID"
              >
                {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Prominent Mandatory Note */}
          <div
            style={{
              background: 'rgba(245, 158, 11, 0.1)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: 'var(--text-primary)',
              borderRadius: '10px',
              padding: '0.9rem 1.25rem',
              maxWidth: '560px',
              margin: '0 auto 1.5rem',
              fontSize: '0.88rem',
              lineHeight: 1.5,
              textAlign: 'left',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.65rem',
            }}
          >
            <Shield size={20} color="#fbbf24" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              Save this Application ID. Applications are reviewed manually by our team. You can check your status below at any time.
            </div>
          </div>

          <button
            onClick={() => setSubmittedApp(null)}
            className="btn-secondary"
            style={{ padding: '0.5rem 1.2rem', fontSize: '0.85rem' }}
          >
            Submit Another Application
          </button>
        </div>
      )}

      {/* Standalone / Below-Confirmation Application Status Box */}
      <div className="glass-card" style={{ padding: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <Search size={22} color="var(--accent-primary)" />
          <h2 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)' }}>
            Check My Application Status
          </h2>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', marginBottom: '1.25rem' }}>
          Already applied? Enter your Application ID below to check your current verification status.
        </p>

        {/* Status Form */}
        <form onSubmit={handleCheckStatus} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Enter Application ID (UUID)"
            value={statusInputId}
            onChange={(e) => setStatusInputId(e.target.value)}
            style={{
              flex: 1,
              minWidth: '260px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '0.7rem 0.9rem',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              fontFamily: 'monospace',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={checkingStatus}
            style={{ padding: '0.7rem 1.4rem', fontSize: '0.88rem', whiteSpace: 'nowrap' }}
          >
            {checkingStatus ? (
              <>
                <Loader2 size={16} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                Checking...
              </>
            ) : (
              <>Check Status</>
            )}
          </button>
        </form>

        {/* Status Error Result (e.g. 404 or empty ID) */}
        {statusError && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              fontSize: '0.88rem',
              marginTop: '0.75rem',
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{statusError}</span>
          </div>
        )}

        {/* Status Result Display */}
        {statusResult && (
          <div style={{ marginTop: '1rem' }}>
            {renderStatusBadge(statusResult.status)}
          </div>
        )}
      </div>

    </div>
  );
}

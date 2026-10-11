import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, PhoneCall, MessageSquareText, FileCheck2, Users, AlertTriangle, ExternalLink, ShieldCheck, HeartHandshake, EyeOff } from 'lucide-react';
import { useEmergencyModal, isMobileDevice } from './EmergencyModal';

export default function EntryScreen({ setActiveTab, onEmergencyClick }) {
  const navigate = useNavigate();
  const modalContext = useEmergencyModal();
  const openModal = onEmergencyClick || modalContext?.openEmergencyModal || (() => {});
  const isMobile = isMobileDevice();
  const [copiedNumber, setCopiedNumber] = useState(null);

  const handleNav = (path) => {
    navigate(path);
    if (setActiveTab) setActiveTab(path);
  };

  const handleCopy = (number, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(number);
    } else {
      const el = document.createElement('textarea');
      el.value = number;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedNumber(number);
    setTimeout(() => {
      setCopiedNumber(null);
    }, 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {/* SOS Hero Banner */}
      <div 
        className="glass-card entry-hero-banner" 
        style={{ 
          padding: '2.5rem 2rem', 
          textAlign: 'center', 
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f43f5e', fontWeight: '700', fontSize: '0.9rem', letterSpacing: '0.05em' }}>
          <ShieldAlert size={20} />
          EMERGENCY ASSISTANCE NETWORK
        </div>

        <h1 style={{ fontSize: '2.2rem', fontWeight: '800', color: 'var(--text-primary)', maxWidth: '700px', lineHeight: 1.2 }}>
          Immediate Crisis Support & Confidential Legal Assistance
        </h1>

        <p style={{ color: 'var(--text-secondary)', maxWidth: '650px', fontSize: '1rem' }}>
          Sahara provides AI-powered grounded guidance, legal draft creation, and access to verified support specialists. If you are in physical danger, tap the panic button below.
        </p>

        {/* Big Panic SOS Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {isMobile ? (
            <a
              href="tel:112"
              className="sos-button"
              style={{
                background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                color: '#ffffff',
                padding: '1.25rem 2.5rem',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '1.2rem',
                fontWeight: '800',
                letterSpacing: '0.05em',
                textDecoration: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: '0 8px 24px rgba(225, 29, 72, 0.4)'
              }}
            >
              <PhoneCall size={26} />
              EMERGENCY SOS / PANIC DIAL
            </a>
          ) : (
            <button
              type="button"
              onClick={() => openModal('112')}
              className="sos-button"
              style={{
                background: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                color: '#ffffff',
                padding: '1.25rem 2.5rem',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '1.2rem',
                fontWeight: '800',
                letterSpacing: '0.05em',
                textDecoration: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.75rem',
                boxShadow: '0 8px 24px rgba(225, 29, 72, 0.4)'
              }}
            >
              <PhoneCall size={26} />
              EMERGENCY SOS / PANIC DIAL
            </button>
          )}
          <button
            type="button"
            onClick={(e) => handleCopy('112', e)}
            className="btn-secondary"
            style={{
              padding: '0.65rem 1.1rem',
              fontSize: '0.85rem',
              fontWeight: '600',
              borderRadius: '9999px',
              cursor: 'pointer'
            }}
            title="Copy 112 to clipboard"
          >
            {copiedNumber === '112' ? 'Copied' : 'Copy 112'}
          </button>
        </div>

        {/* Muted Call History Warning */}
        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '0.25rem', maxWidth: '580px', lineHeight: 1.45, textAlign: 'center' }}>
          Calls appear in your phone's call history. If someone else checks your phone, you may want to delete the entry afterwards.
        </p>
      </div>

      {/* Quick Action Hub */}
      <div>
        <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={22} color="var(--accent-primary)" />
          Key Support Tools
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
          {/* Card 1: AI Chat */}
          <div 
            className="glass-card" 
            style={{ padding: '1.5rem', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            onClick={() => handleNav('/chat')}
          >
            <div>
              <div style={{ width: 44, height: 44, borderRadius: '12px', background: 'rgba(99, 102, 241, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#818cf8', marginBottom: '1rem' }}>
                <MessageSquareText size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>AI Legal Assistant</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Ask questions about Indian law, cybercrime rights, FIR procedures, or attach evidence photos/audio.
              </p>
            </div>
            <span style={{ color: 'var(--accent-primary)', fontWeight: '600', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              Launch Chat &rarr;
            </span>
          </div>

          {/* Card 2: Complaint Generator */}
          <div 
            className="glass-card" 
            style={{ padding: '1.5rem', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            onClick={() => handleNav('/draft')}
          >
            <div>
              <div style={{ width: 44, height: 44, borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34d399', marginBottom: '1rem' }}>
                <FileCheck2 size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>Complaint Draft Generator</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Generate a ready-to-submit formal complaint draft for police, cyber cells, or legal authorities.
              </p>
            </div>
            <span style={{ color: 'var(--accent-success)', fontWeight: '600', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              Create Complaint &rarr;
            </span>
          </div>

          {/* Card 3: Helper Directory */}
          <div 
            className="glass-card" 
            style={{ padding: '1.5rem', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            onClick={() => handleNav('/helpers')}
          >
            <div>
              <div style={{ width: 44, height: 44, borderRadius: '12px', background: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fbbf24', marginBottom: '1rem' }}>
                <Users size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: '700', marginBottom: '0.4rem', color: 'var(--text-primary)' }}>Verified Helper Directory</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Browse anonymized vetted legal aid, psychological counselors, and cyber experts.
              </p>
            </div>
            <span style={{ color: 'var(--accent-warning)', fontWeight: '600', fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              Browse Directory &rarr;
            </span>
          </div>
        </div>
      </div>

      {/* Safety Protocol Guidance */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '700', marginBottom: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HeartHandshake size={20} color="var(--accent-primary)" />
          Immediate Action Guide for Victims
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
          <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <EyeOff size={16} color="#38bdf8" /> 1. Privacy First
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Use the top red <strong>Quick Exit</strong> button at any time to instantly redirect this browser tab to a neutral web site.
            </p>
          </div>

          <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <FileCheck2 size={16} color="#34d399" /> 2. Preserve Evidence
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Take clear screenshots of messages, transaction IDs, URLs, and call history before blocking any offender.
            </p>
          </div>

          <div style={{ background: 'var(--bg-input)', padding: '1rem', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <PhoneCall size={16} color="#fbbf24" /> 3. Official Helpline Numbers
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                Cyber: {isMobile ? (
                  <a href="tel:1930" style={{ color: 'var(--accent-warning)', textDecoration: 'none', fontWeight: '700' }}>1930</a>
                ) : (
                  <button type="button" onClick={() => openModal('1930')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'var(--accent-warning)', textDecoration: 'none', fontWeight: '700', cursor: 'pointer' }}>1930</button>
                )}
                <button type="button" onClick={(e) => handleCopy('1930', e)} className={`helpline-copy-btn ${copiedNumber === '1930' ? 'copied' : ''}`}>{copiedNumber === '1930' ? 'Copied' : 'Copy'}</button>
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                Women: {isMobile ? (
                  <a href="tel:181" style={{ color: '#818cf8', textDecoration: 'none', fontWeight: '700' }}>181</a>
                ) : (
                  <button type="button" onClick={() => openModal('181')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: '#818cf8', textDecoration: 'none', fontWeight: '700', cursor: 'pointer' }}>181</button>
                )}
                <button type="button" onClick={(e) => handleCopy('181', e)} className={`helpline-copy-btn ${copiedNumber === '181' ? 'copied' : ''}`}>{copiedNumber === '181' ? 'Copied' : 'Copy'}</button>
              </span>
              <span>/</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                {isMobile ? (
                  <a href="tel:14490" style={{ color: '#818cf8', textDecoration: 'none', fontWeight: '700' }}>14490</a>
                ) : (
                  <button type="button" onClick={() => openModal('14490')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: '#818cf8', textDecoration: 'none', fontWeight: '700', cursor: 'pointer' }}>14490</button>
                )}
                <button type="button" onClick={(e) => handleCopy('14490', e)} className={`helpline-copy-btn ${copiedNumber === '14490' ? 'copied' : ''}`}>{copiedNumber === '14490' ? 'Copied' : 'Copy'}</button>
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                Police: {isMobile ? (
                  <a href="tel:112" style={{ color: '#f43f5e', textDecoration: 'none', fontWeight: '700' }}>112</a>
                ) : (
                  <button type="button" onClick={() => openModal('112')} style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: '#f43f5e', textDecoration: 'none', fontWeight: '700', cursor: 'pointer' }}>112</button>
                )}
                <button type="button" onClick={(e) => handleCopy('112', e)} className={`helpline-copy-btn ${copiedNumber === '112' ? 'copied' : ''}`}>{copiedNumber === '112' ? 'Copied' : 'Copy'}</button>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Become a Helper Card (At very bottom, below safety guide) */}
      <div 
        className="glass-card" 
        style={{ 
          padding: '1.75rem 2rem', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          gap: '1.5rem',
          flexWrap: 'wrap',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)'
        }}
      >
        <div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.35rem' }}>
            Are you a counselor, lawyer or NGO worker?
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', margin: 0 }}>
            Join as a verified helper. Your details stay private.
          </p>
        </div>
        <button
          onClick={() => handleNav('/become-helper')}
          className="btn-secondary"
          style={{
            padding: '0.7rem 1.4rem',
            fontSize: '0.9rem',
            fontWeight: '600',
            whiteSpace: 'nowrap',
            cursor: 'pointer'
          }}
        >
          Become a verified helper &rarr;
        </button>
      </div>
    </div>
  );
}

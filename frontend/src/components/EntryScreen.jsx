import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, PhoneCall, MessageSquareText, FileCheck2, Users, AlertTriangle, ExternalLink, ShieldCheck, HeartHandshake, EyeOff } from 'lucide-react';

export default function EntryScreen({ setActiveTab }) {
  const navigate = useNavigate();
  const [showSosModal, setShowSosModal] = useState(false);

  const handleNav = (path) => {
    navigate(path);
    if (setActiveTab) setActiveTab(path);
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
        <button
          onClick={() => setShowSosModal(true)}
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
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.75rem',
            marginTop: '0.5rem',
            boxShadow: '0 8px 24px rgba(225, 29, 72, 0.4)'
          }}
        >
          <PhoneCall size={26} />
          EMERGENCY SOS / PANIC DIAL
        </button>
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
            <div style={{ fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <PhoneCall size={16} color="#fbbf24" /> 3. Official Helpline Numbers
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Cyber Fraud: <strong>1930</strong> | Women's Helpline: <strong>181 / 14490</strong> | Police Emergency: <strong>112</strong>
            </p>
          </div>
        </div>
      </div>

      {/* SOS Modal Dialog */}
      {showSosModal && (
        <div 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: 'rgba(0, 0, 0, 0.75)', 
            backdropFilter: 'blur(8px)',
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            zIndex: 2000,
            padding: '1rem' 
          }}
        >
          <div 
            className="glass-card" 
            style={{ 
              maxWidth: '500px', 
              width: '100%', 
              padding: '2rem', 
              border: '2px solid var(--accent-sos)', 
              background: 'var(--bg-card)',
              textAlign: 'center'
            }}
          >
            <div style={{ color: 'var(--accent-sos)', marginBottom: '0.75rem' }}>
              <AlertTriangle size={48} style={{ margin: '0 auto' }} />
            </div>
            <h2 style={{ fontSize: '1.6rem', fontWeight: '800', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
              Emergency Direct Call
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: '1.5rem' }}>
              If you are in immediate danger or facing severe distress, please connect directly to national emergency helplines:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
              <a 
                href="tel:112" 
                style={{ 
                  background: 'var(--accent-sos)', 
                  color: '#ffffff', 
                  padding: '1rem', 
                  borderRadius: '10px', 
                  fontWeight: '700', 
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.6rem'
                }}
              >
                <PhoneCall size={20} /> Call Police Emergency: 112
              </a>

              <a 
                href="tel:181" 
                style={{ 
                  background: '#6366f1', 
                  color: '#ffffff', 
                  padding: '0.85rem', 
                  borderRadius: '10px', 
                  fontWeight: '700', 
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.6rem'
                }}
              >
                <PhoneCall size={20} /> Call Women Helpline: 181 / 14490
              </a>

              <a 
                href="tel:1930" 
                style={{ 
                  background: '#d97706', 
                  color: '#ffffff', 
                  padding: '0.85rem', 
                  borderRadius: '10px', 
                  fontWeight: '700', 
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.6rem'
                }}
              >
                <PhoneCall size={20} /> Call Cybercrime Portal: 1930
              </a>
            </div>

            <button
              onClick={() => setShowSosModal(false)}
              className="btn-secondary"
              style={{ width: '100%' }}
            >
              Close Window
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Users, ShieldCheck, Star, Search, Filter, MessageCircle, Heart, CheckCircle2, AlertTriangle, Loader2, Info } from 'lucide-react';

export default function HelperDirectoryScreen({ sessionId }) {
  const [helpers, setHelpers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [languageFilter, setLanguageFilter] = useState('ALL');

  // Contact Drawer state
  const [selectedHelper, setSelectedHelper] = useState(null);

  // Rating Drawer state
  const [ratingHelper, setRatingHelper] = useState(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSuccess, setRatingSuccess] = useState(false);

  useEffect(() => {
    fetchHelpers();
  }, []);

  const fetchHelpers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/helpers');
      const data = await res.json();
      setHelpers(data || []);
    } catch (err) {
      console.error('Failed to load helpers', err);
    } finally {
      setLoading(false);
    }
  };

  // Filter logic
  const filteredHelpers = helpers.filter((h) => {
    const matchesSearch =
      h.specialty.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.languages.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesSpecialty =
      specialtyFilter === 'ALL' || h.specialty.toLowerCase().includes(specialtyFilter.toLowerCase());

    const matchesLang =
      languageFilter === 'ALL' || h.languages.toLowerCase().includes(languageFilter.toLowerCase());

    return matchesSearch && matchesSpecialty && matchesLang;
  });

  // Handle Submit Rating Feedback
  const handleSubmitFeedback = async () => {
    if (!ratingHelper) return;
    setSubmittingRating(true);
    setRatingSuccess(false);

    try {
      await fetch('/api/helper-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          helper_id: ratingHelper.helper_id,
          session_id: sessionId,
          rating: ratingStars,
          comment: ratingComment,
        }),
      });
      setRatingSuccess(true);
      fetchHelpers(); // Refresh ratings list
      setTimeout(() => {
        setRatingHelper(null);
        setRatingSuccess(false);
        setRatingComment('');
      }, 1500);
    } catch (err) {
      alert('Failed to record rating.');
    } finally {
      setSubmittingRating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
          <Users size={24} color="var(--accent-warning)" />
          <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--text-primary)' }}>
            Verified Helper Directory (Anonymized)
          </h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', maxWidth: '750px' }}>
          Browse vetted counselors, legal aid experts, and cyber support specialists. To protect victim and helper privacy, all listings remain <strong>strictly anonymized</strong>.
        </p>

        {/* Filter Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
          {/* Search Box */}
          <div style={{ position: 'relative' }}>
            <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              placeholder="Search specialty or language..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.6rem 0.6rem 0.6rem 2.4rem',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                outline: 'none'
              }}
            />
          </div>

          {/* Specialty Select */}
          <div>
            <select
              value={specialtyFilter}
              onChange={(e) => setSpecialtyFilter(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.6rem',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                outline: 'none'
              }}
            >
              <option value="ALL">All Specialties</option>
              <option value="Legal">Legal Aid & Cyber Law</option>
              <option value="Counselor">Psychological Counselor</option>
              <option value="Cyber">Cyber Crime Specialist</option>
              <option value="Shelter">Emergency Shelter</option>
            </select>
          </div>

          {/* Language Select */}
          <div>
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                padding: '0.6rem',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                outline: 'none'
              }}
            >
              <option value="ALL">All Languages</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Tamil">Tamil</option>
              <option value="Telugu">Telugu</option>
              <option value="Marathi">Marathi</option>
            </select>
          </div>
        </div>
      </div>

      {/* Directory Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
          <Loader2 size={32} className="spin" style={{ margin: '0 auto 1rem', animation: 'spin 1s linear infinite' }} />
          Loading verified helper directory...
        </div>
      ) : filteredHelpers.length === 0 ? (
        <div className="glass-card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          No helpers found matching your current filter criteria. Try clearing search filters.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.25rem' }}>
          {filteredHelpers.map((h) => (
            <div key={h.helper_id} className="glass-card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                {/* Header Shield */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  <span className="badge badge-emerald">
                    <ShieldCheck size={14} /> Verified Specialist
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                    ID: {h.helper_id.substring(0, 8)}
                  </span>
                </div>

                {/* Specialty */}
                <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>
                  {h.specialty}
                </h3>

                {/* Languages */}
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.85rem' }}>
                  💬 Languages: <strong style={{ color: 'var(--text-primary)' }}>{h.languages}</strong>
                </p>

                {/* Ratings Star Display */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '1.25rem' }}>
                  <Star size={16} color="#fbbf24" fill="#fbbf24" />
                  <span style={{ fontWeight: '700', color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                    {h.average_rating !== null ? h.average_rating : 'New'}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ({h.total_ratings} {h.total_ratings === 1 ? 'review' : 'reviews'})
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button
                  onClick={() => setSelectedHelper(h)}
                  className="btn-primary"
                  style={{ flex: 1, padding: '0.55rem', fontSize: '0.84rem' }}
                >
                  <MessageCircle size={16} /> Contact (Coming Soon)
                </button>
                <button
                  onClick={() => setRatingHelper(h)}
                  className="btn-secondary"
                  style={{ padding: '0.55rem 0.8rem', fontSize: '0.84rem' }}
                  title="Submit Rating"
                >
                  <Star size={16} color="#fbbf24" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Slim Banner: Become a Helper */}
      <div 
        className="glass-card" 
        style={{ 
          padding: '0.85rem 1.25rem', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          gap: '1rem', 
          flexWrap: 'wrap',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-sm)'
        }}
      >
        <Link 
          to="/become-helper"
          style={{ 
            color: 'var(--text-secondary)', 
            fontSize: '0.88rem',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          <span>Want to help? Apply to join as a verified helper</span>
        </Link>
        <Link 
          to="/become-helper" 
          className="btn-secondary" 
          style={{ 
            textDecoration: 'none', 
            padding: '0.4rem 0.95rem', 
            fontSize: '0.82rem',
            fontWeight: '600',
            whiteSpace: 'nowrap'
          }}
        >
          Apply to join &rarr;
        </Link>
      </div>

      {/* Contact Notice Modal */}
      {selectedHelper && (
        <div 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: 'rgba(0, 0, 0, 0.75)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            zIndex: 2000, 
            padding: '1rem' 
          }}
        >
          <div className="glass-card" style={{ maxWidth: '480px', width: '100%', padding: '1.75rem', background: 'var(--bg-card)' }}>
            <h3 style={{ fontSize: '1.2rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <MessageCircle size={20} color="var(--accent-primary)" />
              Contact Specialist
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              Specialty: <strong style={{ color: 'var(--text-primary)' }}>{selectedHelper.specialty}</strong> (ID: {selectedHelper.helper_id.substring(0, 8)})
            </p>

            <div 
              style={{ 
                background: 'var(--bg-input)', 
                border: '1px solid var(--border-subtle)', 
                borderRadius: '10px', 
                padding: '1rem', 
                marginBottom: '1.5rem',
                fontSize: '0.88rem',
                color: 'var(--text-secondary)',
                lineHeight: 1.55
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '700', color: 'var(--accent-primary)', marginBottom: '0.4rem' }}>
                <Info size={18} /> Direct Messaging Notice
              </div>
              Direct messaging is not yet available. This helper has been reviewed and verified. Please describe your situation to the AI Assistant, which can route you to the right kind of support.
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button onClick={() => setSelectedHelper(null)} className="btn-primary" style={{ padding: '0.55rem 1.25rem' }}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {ratingHelper && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000, padding: '1rem' }}>
          <div className="glass-card" style={{ maxWidth: '440px', width: '100%', padding: '1.75rem', background: 'var(--bg-card)' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--text-primary)', marginBottom: '0.3rem' }}>
              Submit Counselor Rating
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              Specialty: <strong>{ratingHelper.specialty}</strong>
            </p>

            {ratingSuccess ? (
              <div style={{ textAlign: 'center', color: '#34d399', padding: '1rem 0', fontWeight: '700' }}>
                <CheckCircle2 size={36} style={{ margin: '0 auto 0.5rem' }} />
                Rating Recorded! Thank you.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginBottom: '1rem' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={28}
                      color="#fbbf24"
                      fill={star <= ratingStars ? '#fbbf24' : 'transparent'}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setRatingStars(star)}
                    />
                  ))}
                </div>

                <textarea
                  rows={3}
                  placeholder="Optional review feedback..."
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  style={{ width: '100%', background: 'var(--bg-input)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '0.65rem', color: 'var(--text-primary)', fontSize: '0.88rem', marginBottom: '1rem' }}
                />

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setRatingHelper(null)} className="btn-secondary">Cancel</button>
                  <button onClick={handleSubmitFeedback} disabled={submittingRating} className="btn-primary">
                    {submittingRating ? 'Submitting...' : 'Submit Rating'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

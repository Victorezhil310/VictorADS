'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import { dbService } from '@/lib/dbService';
import { Users, ShieldCheck, MapPin, Send, CheckCircle2, AlertCircle } from 'lucide-react';

export default function CommunityPage() {
  const { firebaseUser, profile } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [rating, setRating] = useState('5');
  const [story, setStory] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const refreshReviews = useCallback(async () => {
    try {
      const list = await dbService.getCommunityReviews();
      setReviews(list);
    } catch (_) {}
  }, []);

  useEffect(() => {
    refreshReviews();
  }, [refreshReviews]);

  useEffect(() => {
    if (profile?.name && !name) {
      setName(profile.name);
    }
  }, [profile?.name, name]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!firebaseUser) {
      setErrorMsg('Please sign in first to publish a community review.');
      return;
    }
    if (!name || !story) return;

    try {
      await dbService.addCommunityReview({
        uid: firebaseUser.uid,
        name,
        location: location || 'India',
        rating,
        story
      });
      setSubmitted(true);
      setStory('');
      refreshReviews();
      setTimeout(() => setSubmitted(false), 4000);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to publish review.');
    }
  };

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ textAlign: 'center', maxWidth: '700px', margin: '0 auto 40px auto' }}>
        <div className="badge badge-green" style={{ marginBottom: '8px' }}>
          <Users size={14} /> Verified Earner Testimonials
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Community Experiences Wall</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          Real feedback and bandwidth optimization stories shared by signed-in VictorADS members.
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="glass-card" style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', marginBottom: '40px' }}>
          No community reviews yet. Be the first verified member to share your story below!
        </div>
      ) : (
        <div className="grid-3" style={{ marginBottom: '50px' }}>
          {reviews.map((rev) => (
            <div key={rev.id} className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ color: '#fbbf24', fontSize: '1rem' }}>
                    {'★'.repeat(rev.rating || 5)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                    <MapPin size={12} /> {rev.location || 'Global'}
                  </div>
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', lineHeight: '1.6', marginBottom: '20px', fontStyle: 'italic' }}>
                  &ldquo;{rev.story}&rdquo;
                </p>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.9rem' }}>{rev.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{rev.date}</div>
                </div>
                {rev.verified && (
                  <div className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>
                    <ShieldCheck size={12} /> Verified
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="glass-card" style={{ maxWidth: '650px', margin: '0 auto', padding: '32px' }}>
        <h3 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '8px' }}>Share Your VictorADS Experience</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '20px' }}>
          Sign in to post your experience to the Firestore community wall.
        </p>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '12px', borderRadius: '10px', marginBottom: '16px', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircle size={16} /> {errorMsg}
          </div>
        )}

        {submitted && (
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--emerald-primary)', padding: '14px', borderRadius: '10px', color: 'var(--emerald-primary)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={18} /> Thank you! Your story has been submitted to Firestore.
          </div>
        )}

        <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <input type="text" placeholder="Your Full Name" value={name} onChange={(e) => setName(e.target.value)} className="form-input" required />
            <input type="text" placeholder="Location (e.g. Bengaluru, KA)" value={location} onChange={(e) => setLocation(e.target.value)} className="form-input" />
          </div>
          <select value={rating} onChange={(e) => setRating(e.target.value)} className="form-select">
            <option value="5">★★★★★ (5 Stars)</option>
            <option value="4">★★★★☆ (4 Stars)</option>
            <option value="3">★★★☆☆ (3 Stars)</option>
          </select>
          <textarea placeholder="Write your experience..." value={story} onChange={(e) => setStory(e.target.value)} className="form-textarea" rows={4} required />
          <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }}>
            <Send size={16} /> Publish Feedback
          </button>
        </form>
      </div>
    </div>
  );
}

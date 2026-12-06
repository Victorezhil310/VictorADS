'use client';

import { useState } from 'react';
import { dbService } from '@/lib/dbService';
import { useAuth } from './AuthContext';
import { Lock, Mail, User, Phone, ShieldCheck, AlertCircle, LogIn, UserPlus, KeyRound } from 'lucide-react';

function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/configuration-not-found') {
    return 'Auth configuration missing for project "victorads-45cdf". Verify you enabled Email/Password & Google on project "victorads-45cdf" in Firebase Console (or update NEXT_PUBLIC_FIREBASE_* env vars to match your active project).';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in provider is not enabled yet in Firebase Console -> Authentication -> Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized yet. Add it under Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing.';
  }
  return err?.message || 'Authentication failed.';
}

export default function AuthGate({ children, requireAdmin = false }) {
  const { firebaseUser, profile, isAdmin, loading, authError, refreshProfile } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) {
    return (
      <div className="container" style={{ paddingTop: '80px', textAlign: 'center', color: '#ffffff' }}>
        Verifying encrypted session...
      </div>
    );
  }

  if (!firebaseUser) {
    const handleSubmit = async (e) => {
      e.preventDefault();
      setErrorMsg('');
      setInfoMsg('');
      setBusy(true);
      try {
        if (mode === 'signup') {
          await dbService.signUpWithEmail({ name, email, password, phone });
        } else if (mode === 'login') {
          await dbService.signInWithEmail({ email, password });
        } else {
          await dbService.sendResetPassword(email);
          setInfoMsg('Password reset link sent to your email.');
        }
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    const handleGoogle = async () => {
      setErrorMsg('');
      setBusy(true);
      try {
        await dbService.signInWithGoogle();
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="container" style={{ paddingTop: '60px', paddingBottom: '80px', maxWidth: '480px' }}>
        <div className="glass-card" style={{ padding: '32px', border: '1px solid var(--emerald-primary)' }}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <div className="badge badge-green" style={{ marginBottom: '8px' }}>
              <ShieldCheck size={14} /> Account Access
            </div>
            <h1 style={{ fontSize: '1.7rem', color: '#ffffff' }}>
              {mode === 'signup' ? 'Create Your Account' : mode === 'reset' ? 'Reset Password' : 'Sign In to VictorADS'}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '4px' }}>
              {requireAdmin
                ? 'Authorized administrator sign-in required.'
                : 'Sign in with Email or Google to access your wallet, tools, and marketplace.'}
            </p>
          </div>

          {errorMsg && (
            <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px 12px', borderRadius: '8px', fontSize: '0.82rem', marginBottom: '16px', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <AlertCircle size={16} style={{ flexShrink: 0 }} /> {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid var(--emerald-primary)', color: 'var(--emerald-primary)', padding: '10px 12px', borderRadius: '8px', fontSize: '0.82rem', marginBottom: '16px' }}>
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {mode === 'signup' && (
              <>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Full Name</label>
                  <input type="text" className="form-input" placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Phone Number (Optional)</label>
                  <input type="tel" className="form-input" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </>
            )}

            <div>
              <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Email Address</label>
              <input type="email" className="form-input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>

            {mode !== 'reset' && (
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Password</label>
                <input type="password" className="form-input" placeholder="Min 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '4px' }}>
              {mode === 'signup' ? <UserPlus size={16} /> : mode === 'reset' ? <KeyRound size={16} /> : <LogIn size={16} />}
              {busy ? 'Please wait...' : mode === 'signup' ? 'Create Account (₹0 Start)' : mode === 'reset' ? 'Send Reset Link' : 'Sign In'}
            </button>
          </form>

          {!requireAdmin && (
            <>
              <div style={{ textAlign: 'center', margin: '16px 0', fontSize: '0.78rem', color: 'var(--text-dim)' }}>OR</div>
              <button type="button" onClick={handleGoogle} disabled={busy} className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                Continue with Google
              </button>
            </>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '18px', fontSize: '0.8rem', color: 'var(--cyan-accent)' }}>
            {mode !== 'login' ? (
              <button type="button" onClick={() => setMode('login')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
                Back to Sign In
              </button>
            ) : (
              <button type="button" onClick={() => setMode('signup')} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
                New user? Create account
              </button>
            )}
            {mode === 'login' && (
              <button type="button" onClick={() => setMode('reset')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                Forgot password?
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="container" style={{ paddingTop: '80px', paddingBottom: '80px', maxWidth: '540px' }}>
        <div className="glass-card" style={{ padding: '32px', border: '1px solid #ff4d4d', textAlign: 'center' }}>
          <Lock size={44} color="#ff4d4d" style={{ margin: '0 auto 12px auto' }} />
          <h1 style={{ fontSize: '1.6rem', color: '#ffffff', marginBottom: '8px' }}>Admin Access Only</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: '1.6', marginBottom: '16px' }}>
            Signed in as <strong>{profile?.email || firebaseUser.email}</strong> (UID: <code>{firebaseUser.uid}</code>).
            Your account does not have server-verified Admin privileges.
          </p>
          <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '14px', textAlign: 'left', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            To authorize an Admin securely without hardcoding secrets in the app:
            <br />1. Open Firebase Console &rarr; Firestore &rarr; create document <code>admins/{firebaseUser.uid}</code> (or set custom claim <code>admin: true</code>).
            <br />2. Refresh this page.
          </div>
        </div>
      </div>
    );
  }

  if (firebaseUser && !profile && authError) {
    return (
      <div className="container" style={{ paddingTop: '80px', paddingBottom: '80px', maxWidth: '520px' }}>
        <div className="glass-card" style={{ padding: '32px', border: '1px solid #ff4d4d', textAlign: 'center' }}>
          <AlertCircle size={40} color="#ff4d4d" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '8px' }}>Could Not Load Profile</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '18px' }}>
            {authError}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
            <button type="button" onClick={refreshProfile} className="btn-primary">
              Retry Sync
            </button>
            <button type="button" onClick={() => dbService.signOutUser()} className="btn-secondary">
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

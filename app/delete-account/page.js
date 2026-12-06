'use client';
import { useState } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import { Trash2 } from 'lucide-react';

function DeleteAccountContent() {
  const { firebaseUser } = useAuth();
  const [deleted, setDeleted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleDelete = async () => {
    setErrorMsg('');
    try {
      await dbService.deleteUserAccountData(firebaseUser.uid);
      localStorage.clear();
      setDeleted(true);
    } catch (err) {
      setErrorMsg(err.message || 'Please re-authenticate recently before deleting your account.');
    }
  };

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px', maxWidth: '850px' }}>
      <h1 style={{ fontSize: '2.4rem', color: '#ffffff', marginBottom: '24px' }}>Delete Account &amp; Erase Data</h1>
      <div className="glass-card" style={{ padding: '36px' }}>
        {deleted ? (
          <div style={{ color: 'var(--emerald-primary)', fontWeight: 600 }}>
            Your Firebase Auth account and Firestore user profile have been deleted.
          </div>
        ) : (
          <>
            <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '12px' }}>Permanent Account Deletion</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: '24px', lineHeight: '1.6' }}>
              Warning: This action permanently deletes your profile and authentication credentials from VictorADS.
            </p>
            {errorMsg && <div style={{ color: '#ff4d4d', fontSize: '0.85rem', marginBottom: '12px' }}>{errorMsg}</div>}
            <button onClick={handleDelete} className="btn-danger">
              <Trash2 size={18} /> Permanently Delete Account
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function DeleteAccountPage() {
  return (
    <AuthGate>
      <DeleteAccountContent />
    </AuthGate>
  );
}

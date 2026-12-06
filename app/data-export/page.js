'use client';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import { Download } from 'lucide-react';

function DataExportContent() {
  const { firebaseUser, profile } = useAuth();

  const handleExportData = async () => {
    const [withdrawals, orders, vouchers] = await Promise.all([
      dbService.getUserWithdrawals(firebaseUser.uid),
      dbService.getUserPaymentOrders(firebaseUser.uid),
      dbService.getUserVouchers(firebaseUser.uid)
    ]);

    const data = { user: profile, withdrawals, paymentOrders: orders, vouchers };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VictorADS_UserData_Export_${Date.now()}.json`;
    a.click();
  };

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px', maxWidth: '850px' }}>
      <h1 style={{ fontSize: '2.4rem', color: '#ffffff', marginBottom: '24px' }}>Data Export &amp; Privacy Self-Service</h1>
      <div className="glass-card" style={{ padding: '36px' }}>
        <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '12px' }}>Download Your Firestore Record</h2>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', lineHeight: '1.6' }}>
          Export a complete JSON copy of your wallet balance, withdrawal ledger, payment orders, and vouchers.
        </p>
        <button onClick={handleExportData} className="btn-primary">
          <Download size={18} /> Export JSON Personal Record
        </button>
      </div>
    </div>
  );
}

export default function DataExportPage() {
  return (
    <AuthGate>
      <DataExportContent />
    </AuthGate>
  );
}

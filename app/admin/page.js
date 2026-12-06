'use client';
import AuthGate from '@/components/AuthGate';
import AdminDashboard from '@/components/AdminDashboard';

export default function AdminPage() {
  return (
    <AuthGate requireAdmin={true}>
      <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
        <AdminDashboard />
      </div>
    </AuthGate>
  );
}

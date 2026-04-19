"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { CreditCard, CheckCircle, Clock, XCircle, Warning } from '@phosphor-icons/react';

interface Booking {
  id:               string;
  service?:         string;
  customerId?:      string;
  assignedProviderId?: string;
  paymentStatus?:   string;
  paystackReference?: string;
  pricing?: {
    customerPays:  number;
    providerEarns: number;
    iskropoFee:    number;
  };
  paidAt?:          { seconds: number };
  createdAt?:       { seconds: number };
}

function fmtDate(seconds?: number) {
  if (!seconds) return '—';
  return new Date(seconds * 1000).toLocaleDateString('en-ZA', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function payStatusStyle(s?: string): { bg: string; color: string; label: string } {
  switch (s) {
    case 'paid':    return { bg: 'var(--success-soft)', color: 'var(--success)', label: 'Paid' };
    case 'pending': return { bg: 'var(--orange-soft)',  color: 'var(--orange)',  label: 'Pending' };
    case 'failed':  return { bg: '#fee2e2',             color: '#dc2626',        label: 'Failed' };
    case 'expired': return { bg: 'var(--surface-mid)',  color: 'var(--muted)',   label: 'Expired' };
    default:        return { bg: 'var(--surface-mid)',  color: 'var(--muted)',   label: s ?? '—' };
  }
}

export default function PaymentsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [filter,   setFilter]   = useState<string>('all');

  useEffect(() => {
    const q = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => {
      setBookings(snap.docs
        .map(d => ({ id: d.id, ...d.data() } as Booking))
        .filter(b => b.paystackReference || b.paymentStatus)
      );
      setLoading(false);
    });
  }, []);

  const shown = filter === 'all'
    ? bookings
    : bookings.filter(b => b.paymentStatus === filter);

  const totalRevenue   = bookings.filter(b => b.paymentStatus === 'paid')
    .reduce((s, b) => s + (b.pricing?.iskropoFee ?? 0), 0);
  const totalVolume    = bookings.filter(b => b.paymentStatus === 'paid')
    .reduce((s, b) => s + (b.pricing?.customerPays ?? 0), 0);
  const pendingCount   = bookings.filter(b => b.paymentStatus === 'pending').length;
  const failedCount    = bookings.filter(b => b.paymentStatus === 'failed').length;

  if (loading) return <div style={{ padding: '36px 40px', color: 'var(--muted)' }}>Loading payments…</div>;

  return (
    <div style={{ padding: '36px 40px' }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6 }}>
          Payments
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>All Paystack transactions processed through the platform</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 32 }}>
        {[
          { label: 'Platform Revenue', value: `R ${totalRevenue.toFixed(2)}`, icon: <CreditCard size={18} weight="fill" color="var(--orange)" />, bg: 'var(--orange-soft)' },
          { label: 'Total Volume',     value: `R ${totalVolume.toFixed(2)}`,  icon: <CheckCircle size={18} weight="fill" color="var(--success)" />, bg: 'var(--success-soft)' },
          { label: 'Pending',          value: String(pendingCount),           icon: <Clock size={18} weight="fill" color="var(--orange)" />, bg: 'var(--orange-soft)' },
          { label: 'Failed',           value: String(failedCount),            icon: <XCircle size={18} weight="fill" color="#dc2626" />, bg: '#fee2e2' },
        ].map(s => (
          <div key={s.label} style={{ background: 'white', borderRadius: 20, padding: '20px 24px', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ background: s.bg, borderRadius: 10, padding: 8 }}>{s.icon}</div>
              <span style={{ color: 'var(--muted)', fontSize: 12, fontWeight: 600 }}>{s.label}</span>
            </div>
            <div className="font-display" style={{ fontSize: 26, fontWeight: 800, color: 'var(--dark)', lineHeight: 1 }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['all', 'paid', 'pending', 'failed', 'expired'].map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            padding: '8px 16px', borderRadius: 99, border: 'none',
            fontWeight: 700, fontSize: 12, cursor: 'pointer',
            textTransform: 'capitalize',
            background: filter === f ? 'var(--orange)' : 'white',
            color:      filter === f ? 'white' : 'var(--muted)',
            boxShadow:  filter === f ? '0 4px 12px rgba(247,118,34,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
          }}>
            {f}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'white', borderRadius: 24, boxShadow: '0 2px 16px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Reference', 'Service', 'Customer pays', 'Provider earns', 'Platform fee', 'Status', 'Paid at'].map(h => (
                <th key={h} style={{
                  padding: '14px 20px', textAlign: 'left',
                  fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: '0.06em', color: 'var(--muted)',
                  background: 'var(--surface)',
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(b => {
              const ps = payStatusStyle(b.paymentStatus);
              return (
                <tr key={b.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--dark)' }}>
                      {b.paystackReference?.slice(0, 20) ?? b.id.slice(0, 12) + '…'}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: 10, marginTop: 2 }}>
                      {b.customerId?.slice(0, 8)}…
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px', textTransform: 'capitalize', fontSize: 13, fontWeight: 600, color: 'var(--dark)' }}>
                    {b.service?.replace(/_/g, ' ') ?? '—'}
                  </td>
                  <td style={{ padding: '14px 20px', fontWeight: 700, fontSize: 14, color: 'var(--dark)' }}>
                    R {(b.pricing?.customerPays ?? 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '14px 20px', fontSize: 13, color: 'var(--dark)' }}>
                    R {(b.pricing?.providerEarns ?? 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '14px 20px', fontSize: 13, fontWeight: 700, color: 'var(--orange)' }}>
                    R {(b.pricing?.iskropoFee ?? 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{
                      background: ps.bg, color: ps.color,
                      padding: '4px 10px', borderRadius: 99,
                      fontSize: 11, fontWeight: 700,
                    }}>{ps.label}</span>
                  </td>
                  <td style={{ padding: '14px 20px', color: 'var(--muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {fmtDate(b.paidAt?.seconds)}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={7} style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
                  No payments match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

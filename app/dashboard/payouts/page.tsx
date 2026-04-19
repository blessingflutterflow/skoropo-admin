"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, where, orderBy } from 'firebase/firestore';
import { Wallet, CheckCircle, XCircle, Clock } from '@phosphor-icons/react';

interface Provider {
  id:                   string;
  name?:                string;
  email?:               string;
  pendingPayoutKobo?:   number;
  lastPayoutAmount?:    number;
  lastPayoutAt?:        { seconds: number };
  bankName?:            string;
  accountNumber?:       string;
  subaccountCode?:      string;
  transferRecipientCode?: string;
}

function fmtDate(seconds?: number) {
  if (!seconds) return 'Never';
  return new Date(seconds * 1000).toLocaleDateString('en-ZA', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export default function PayoutsPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [filter,    setFilter]    = useState<'all' | 'pending' | 'setup'>('all');

  useEffect(() => {
    const q = query(
      collection(db, 'users'),
      where('role', '==', 'provider'),
      orderBy('name'),
    );
    return onSnapshot(q, snap => {
      setProviders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Provider)));
      setLoading(false);
    });
  }, []);

  const shown = filter === 'pending'
    ? providers.filter(p => (p.pendingPayoutKobo ?? 0) > 0)
    : filter === 'setup'
      ? providers.filter(p => !p.subaccountCode)
      : providers;

  const totalPending = providers.reduce((s, p) => s + (p.pendingPayoutKobo ?? 0), 0) / 100;
  const setupCount   = providers.filter(p => p.subaccountCode).length;

  if (loading) return <div style={{ padding: '36px 40px', color: 'var(--muted)' }}>Loading payouts…</div>;

  return (
    <div style={{ padding: '36px 40px' }}>

      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 className="font-display" style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6 }}>
          Provider Payouts
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>Monitor provider wallet balances and bank account setup</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 32 }}>
        {[
          { label: 'Total Pending Balance', value: `R ${totalPending.toFixed(2)}`, icon: <Wallet size={18} weight="fill" color="var(--orange)" />, bg: 'var(--orange-soft)' },
          { label: 'Bank Accounts Set Up', value: `${setupCount} / ${providers.length}`, icon: <CheckCircle size={18} weight="fill" color="var(--success)" />, bg: 'var(--success-soft)' },
          { label: 'With Pending Balance', value: String(providers.filter(p => (p.pendingPayoutKobo ?? 0) > 0).length), icon: <Clock size={18} weight="fill" color="var(--orange)" />, bg: 'var(--orange-soft)' },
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
        {([
          { key: 'all',     label: 'All providers' },
          { key: 'pending', label: 'Has pending balance' },
          { key: 'setup',   label: 'No bank account' },
        ] as const).map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)} style={{
            padding: '8px 16px', borderRadius: 99, border: 'none',
            fontWeight: 700, fontSize: 12, cursor: 'pointer',
            background: filter === f.key ? 'var(--orange)' : 'white',
            color:      filter === f.key ? 'white' : 'var(--muted)',
            boxShadow:  filter === f.key ? '0 4px 12px rgba(247,118,34,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
          }}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'white', borderRadius: 24, boxShadow: '0 2px 16px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {['Provider', 'Bank', 'Pending balance', 'Last payout', 'Last payout date', 'Status'].map(h => (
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
            {shown.map(p => {
              const pendingRands = (p.pendingPayoutKobo ?? 0) / 100;
              const hasPending   = pendingRands > 0;
              const hasBankSetup = !!p.subaccountCode;

              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>{p.name ?? '—'}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>{p.email ?? p.id.slice(0, 12) + '…'}</div>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    {hasBankSetup ? (
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--dark)' }}>{p.bankName ?? '—'}</div>
                        {p.accountNumber && (
                          <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                            ••••{p.accountNumber.slice(-4)}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span style={{ color: '#dc2626', fontSize: 12, fontWeight: 600 }}>Not set up</span>
                    )}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{
                      fontWeight: 800, fontSize: 15,
                      color: hasPending ? 'var(--orange)' : 'var(--muted)',
                    }}>
                      R {pendingRands.toFixed(2)}
                    </span>
                  </td>
                  <td style={{ padding: '14px 20px', fontWeight: 600, fontSize: 13, color: 'var(--dark)' }}>
                    {p.lastPayoutAmount ? `R ${p.lastPayoutAmount.toFixed(2)}` : '—'}
                  </td>
                  <td style={{ padding: '14px 20px', color: 'var(--muted)', fontSize: 12 }}>
                    {fmtDate(p.lastPayoutAt?.seconds)}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    {hasBankSetup ? (
                      <span style={{
                        background: 'var(--success-soft)', color: 'var(--success)',
                        padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                      }}>Ready</span>
                    ) : (
                      <span style={{
                        background: '#fee2e2', color: '#dc2626',
                        padding: '4px 10px', borderRadius: 99, fontSize: 11, fontWeight: 700,
                      }}>No bank</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}>
                  No providers match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

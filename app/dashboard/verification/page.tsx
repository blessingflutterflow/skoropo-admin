"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import {
  collection, onSnapshot, query, orderBy,
  doc, updateDoc,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  IdentificationCard, CheckCircle, XCircle,
  Clock, Eye, Warning,
} from '@phosphor-icons/react';

interface Provider {
  uid:                string;
  name:               string;
  email?:             string;
  phone?:             string;
  verificationStatus: string | null;
  kycSubmittedAt?:    { seconds: number };
  rejectedAt?:        { seconds: number };
  approvedAt?:        { seconds: number };
  kycData?: {
    idType?:     string;
    idNumber?:   string;
    idFrontUrl?: string;
    selfieUrl?:  string;
    address?:    string;
    services?:   string[];
  };
  rejectionReason?: string;
}

type Tab = 'pending' | 'all';

function fmtDate(seconds?: number) {
  if (!seconds) return '—';
  return new Date(seconds * 1000).toLocaleDateString('en-ZA', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function StatusBadge({ status }: { status: string | null }) {
  const map: Record<string, { bg: string; color: string; label: string }> = {
    pending:  { bg: 'var(--orange-soft)', color: 'var(--orange)', label: 'Pending'  },
    approved: { bg: 'var(--success-soft)', color: 'var(--success)', label: 'Approved' },
    active:   { bg: 'var(--success-soft)', color: 'var(--success)', label: 'Active'   },
    rejected: { bg: 'var(--error-soft)',   color: 'var(--error)',   label: 'Rejected' },
  };
  const s = map[status ?? ''] ?? { bg: 'var(--surface-mid)', color: 'var(--muted)', label: 'Unsubmitted' };
  return (
    <span style={{
      background: s.bg, color: s.color,
      padding: '3px 10px', borderRadius: 20,
      fontSize: 11, fontWeight: 700, letterSpacing: 0.4,
    }}>{s.label}</span>
  );
}

export default function VerificationPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [tab, setTab]           = useState<Tab>('pending');
  const [selected, setSelected] = useState<Provider | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [busy, setBusy]         = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('kycSubmittedAt', 'desc'));
    return onSnapshot(q, (snap) => {
      const rows: Provider[] = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data.role === 'provider' && (data.verificationStatus || data.kycData)) {
          rows.push({ uid: d.id, ...data } as Provider);
        }
      });
      setProviders(rows);
    });
  }, []);

  const filtered = tab === 'pending'
    ? providers.filter((p) => p.verificationStatus === 'pending')
    : providers;

  const pendingCount = providers.filter((p) => p.verificationStatus === 'pending').length;

  async function approve(p: Provider) {
    setBusy(true); setActionError('');
    try {
      const fn = httpsCallable(getFunctions(), 'approveProvider');
      await fn({ providerId: p.uid });
      setSelected(null);
    } catch (e: any) {
      setActionError(e.message ?? 'Failed to approve.');
    } finally { setBusy(false); }
  }

  async function reject(p: Provider) {
    if (!rejectReason.trim()) { setActionError('Please enter a rejection reason.'); return; }
    setBusy(true); setActionError('');
    try {
      const fn = httpsCallable(getFunctions(), 'rejectProvider');
      await fn({ providerId: p.uid, reason: rejectReason.trim() });
      setSelected(null);
      setRejectReason('');
    } catch (e: any) {
      setActionError(e.message ?? 'Failed to reject.');
    } finally { setBusy(false); }
  }

  return (
    <div style={{ padding: 32, maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0 }}>Provider Verification</h1>
        <p style={{ color: 'var(--muted)', marginTop: 4 }}>
          Review submitted KYC documents and approve or reject provider applications.
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 28, flexWrap: 'wrap' }}>
        {[
          { label: 'Awaiting review', value: pendingCount, icon: Clock, color: 'var(--orange)' },
          { label: 'Approved',  value: providers.filter(p => p.verificationStatus === 'approved' || p.verificationStatus === 'active').length, icon: CheckCircle, color: 'var(--success)' },
          { label: 'Rejected',  value: providers.filter(p => p.verificationStatus === 'rejected').length, icon: XCircle, color: 'var(--error)' },
          { label: 'Total providers', value: providers.length, icon: IdentificationCard, color: 'var(--info)' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} style={{
            flex: '1 1 180px', background: 'var(--surface-low)',
            borderRadius: 14, padding: '18px 20px',
            display: 'flex', alignItems: 'center', gap: 14,
          }}>
            <Icon size={28} style={{ color }} weight="bold" />
            <div>
              <div style={{ fontSize: 24, fontWeight: 800 }}>{value}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>{label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {(['pending', 'all'] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '7px 18px', borderRadius: 20, border: 'none',
            cursor: 'pointer', fontWeight: 600, fontSize: 13,
            background: tab === t ? 'var(--dark)' : 'var(--surface-mid)',
            color: tab === t ? '#fff' : 'var(--muted)',
          }}>
            {t === 'pending' ? `Pending (${pendingCount})` : 'All providers'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'white', borderRadius: 16, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ background: 'var(--surface-low)', textAlign: 'left' }}>
              {['Provider', 'ID type', 'Address', 'Submitted', 'Status', ''].map((h) => (
                <th key={h} style={{ padding: '12px 16px', fontWeight: 700, color: 'var(--muted)', letterSpacing: 0.3 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
                  No providers in this view.
                </td>
              </tr>
            )}
            {filtered.map((p) => (
              <tr key={p.uid} style={{ borderTop: '1px solid var(--surface-mid)' }}>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ fontWeight: 700 }}>{p.name || '—'}</div>
                  <div style={{ color: 'var(--muted)', fontSize: 12 }}>{p.email}</div>
                </td>
                <td style={{ padding: '14px 16px', color: 'var(--muted)' }}>
                  {p.kycData?.idType ?? '—'}
                </td>
                <td style={{ padding: '14px 16px', color: 'var(--muted)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.kycData?.address ?? '—'}
                </td>
                <td style={{ padding: '14px 16px', color: 'var(--muted)' }}>
                  {fmtDate(p.kycSubmittedAt?.seconds)}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <StatusBadge status={p.verificationStatus} />
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <button
                    onClick={() => { setSelected(p); setRejectReason(''); setActionError(''); }}
                    style={{
                      padding: '6px 14px', borderRadius: 8, border: '1px solid var(--surface-mid)',
                      cursor: 'pointer', fontWeight: 600, fontSize: 12,
                      background: 'white', display: 'flex', alignItems: 'center', gap: 6,
                    }}
                  >
                    <Eye size={14} />
                    Review
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Review modal */}
      {selected && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: 24,
        }} onClick={() => setSelected(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'white', borderRadius: 20, padding: 32,
              width: '100%', maxWidth: 580, maxHeight: '90vh', overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{selected.name}</h2>
                <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 3 }}>{selected.email}</div>
              </div>
              <StatusBadge status={selected.verificationStatus} />
            </div>

            {/* KYC Details */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
              {[
                ['Phone', selected.phone ?? '—'],
                ['ID type', selected.kycData?.idType ?? '—'],
                ['ID number', selected.kycData?.idNumber ?? '—'],
                ['Address', selected.kycData?.address ?? '—'],
              ].map(([label, value]) => (
                <div key={label} style={{ background: 'var(--surface-low)', borderRadius: 10, padding: '10px 14px' }}>
                  <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700, letterSpacing: 0.3, marginBottom: 2 }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Services */}
            {selected.kycData?.services?.length ? (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700, letterSpacing: 0.3, marginBottom: 8 }}>SERVICES OFFERED</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selected.kycData.services.map((s) => (
                    <span key={s} style={{
                      background: 'var(--orange-soft)', color: 'var(--orange)',
                      padding: '4px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                    }}>{s.replace(/_/g, ' ')}</span>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Photos */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
              {selected.kycData?.idFrontUrl && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700, marginBottom: 6 }}>ID PHOTO</div>
                  <a href={selected.kycData.idFrontUrl} target="_blank" rel="noopener noreferrer">
                    <img src={selected.kycData.idFrontUrl} alt="ID front"
                      style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 10, cursor: 'pointer' }} />
                  </a>
                </div>
              )}
              {selected.kycData?.selfieUrl && (
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700, marginBottom: 6 }}>SELFIE</div>
                  <a href={selected.kycData.selfieUrl} target="_blank" rel="noopener noreferrer">
                    <img src={selected.kycData.selfieUrl} alt="Selfie"
                      style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 10, cursor: 'pointer' }} />
                  </a>
                </div>
              )}
            </div>

            {/* Previous rejection */}
            {selected.rejectionReason && (
              <div style={{
                background: 'var(--error-soft)', borderRadius: 10, padding: '12px 16px',
                display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 16,
              }}>
                <Warning size={18} style={{ color: 'var(--error)', flexShrink: 0, marginTop: 1 }} />
                <div style={{ fontSize: 13, color: 'var(--error)' }}>
                  Previously rejected: {selected.rejectionReason}
                </div>
              </div>
            )}

            {/* Actions — only for pending */}
            {selected.verificationStatus === 'pending' && (
              <>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    REJECTION REASON (required to reject)
                  </label>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="e.g. ID photo is unclear, selfie doesn't match ID…"
                    rows={3}
                    style={{
                      width: '100%', boxSizing: 'border-box',
                      border: '1px solid var(--surface-mid)', borderRadius: 10,
                      padding: '10px 12px', fontSize: 13, resize: 'vertical',
                      fontFamily: 'inherit',
                    }}
                  />
                </div>

                {actionError && (
                  <div style={{ color: 'var(--error)', fontSize: 13, marginBottom: 12 }}>{actionError}</div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => reject(selected)}
                    disabled={busy}
                    style={{
                      flex: 1, padding: '12px 0', borderRadius: 12, border: 'none',
                      cursor: busy ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: 14,
                      background: 'var(--error-soft)', color: 'var(--error)',
                    }}
                  >
                    {busy ? 'Working…' : 'Reject'}
                  </button>
                  <button
                    onClick={() => approve(selected)}
                    disabled={busy}
                    style={{
                      flex: 1, padding: '12px 0', borderRadius: 12, border: 'none',
                      cursor: busy ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: 14,
                      background: 'var(--dark)', color: 'white',
                    }}
                  >
                    {busy ? 'Working…' : 'Approve'}
                  </button>
                </div>
              </>
            )}

            {selected.verificationStatus !== 'pending' && (
              <button
                onClick={() => setSelected(null)}
                style={{
                  width: '100%', padding: '12px 0', borderRadius: 12, border: '1px solid var(--surface-mid)',
                  cursor: 'pointer', fontWeight: 700, fontSize: 14, background: 'white',
                }}
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

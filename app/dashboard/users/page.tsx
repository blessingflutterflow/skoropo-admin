'use client';
import { useEffect, useState } from 'react';
import {
  collection, onSnapshot, doc,
  updateDoc, query, orderBy,
} from 'firebase/firestore';
import { ref, onValue, set } from 'firebase/database';
import { db, rtdb } from '@/lib/firebase';
import {
  Users, Clock, CheckCircle, XCircle,
  MagnifyingGlass, Funnel, ArrowsClockwise,
} from '@phosphor-icons/react';

type Tab = 'pending' | 'all' | 'providers';

interface AppUser {
  uid:        string;
  name:       string;
  email:      string;
  phone?:     string;
  role:       string;
  isVerified: boolean;
  isOnline?:  boolean;
  services?:  string[];
  rating?:    number;
  totalJobs?: number;
  createdAt?: { seconds: number };
}

interface RtdbEntry { verified: boolean; email: string; createdAt: number; }

function timeAgo(seconds?: number): string {
  if (!seconds) return '—';
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400)return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function RoleBadge({ role }: { role: string }) {
  const map: Record<string, { bg: string; color: string }> = {
    admin:    { bg: 'var(--orange-soft)',   color: 'var(--orange)' },
    provider: { bg: 'var(--info-soft)',     color: 'var(--info)'   },
    customer: { bg: 'var(--surface-mid)',   color: 'var(--muted)'  },
  };
  const s = map[role] ?? map.customer;
  return (
    <span style={{
      background: s.bg, color: s.color,
      padding: '3px 10px', borderRadius: 99,
      fontSize: 11, fontWeight: 700,
      textTransform: 'capitalize',
    }}>
      {role}
    </span>
  );
}

function VerifyButton({ uid, onVerified }: { uid: string; onVerified: () => void }) {
  const [loading, setLoading] = useState(false);

  async function handleVerify() {
    setLoading(true);
    try {
      // Update Firestore
      await updateDoc(doc(db, 'users', uid), { isVerified: true });
      // Update RTDB so the app's verification gate unlocks instantly
      await set(ref(rtdb, `verification_status/${uid}/verified`), true);
      onVerified();
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }

  return (
    <button
      onClick={handleVerify}
      disabled={loading}
      style={{
        background: loading ? 'var(--surface-mid)' : 'var(--orange-soft)',
        border: '1px solid rgba(247,118,34,0.25)',
        color: loading ? 'var(--muted)' : 'var(--orange)',
        padding: '7px 18px', borderRadius: 12,
        fontSize: 13, fontWeight: 700,
        cursor: loading ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s',
        whiteSpace: 'nowrap',
      }}
    >
      {loading ? 'Verifying…' : 'Verify now'}
    </button>
  );
}

export default function UsersPage() {
  const [tab,         setTab]         = useState<Tab>('pending');
  const [users,       setUsers]       = useState<AppUser[]>([]);
  const [rtdbMap,     setRtdbMap]     = useState<Record<string, RtdbEntry>>({});
  const [search,      setSearch]      = useState('');
  const [loadingData, setLoadingData] = useState(true);

  // Firestore — all users, live
  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, snap => {
      setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() } as AppUser)));
      setLoadingData(false);
    });
    return unsub;
  }, []);

  // RTDB — live verification_status node
  useEffect(() => {
    const r = ref(rtdb, 'verification_status');
    const unsub = onValue(r, snap => {
      setRtdbMap(snap.val() ?? {});
    });
    return () => unsub();
  }, []);

  // Filtered lists
  const pending   = users.filter(u => !u.isVerified);
  const providers = users.filter(u => u.role === 'provider');

  const filtered = (list: AppUser[]) =>
    list.filter(u =>
      !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
    );

  const displayed = filtered(
    tab === 'pending'   ? pending   :
    tab === 'providers' ? providers : users
  );

  const tabStyle = (t: Tab): React.CSSProperties => ({
    padding: '9px 20px', borderRadius: 12,
    fontWeight: 700, fontSize: 14,
    border: 'none', cursor: 'pointer',
    background: tab === t ? 'white' : 'transparent',
    color:      tab === t ? 'var(--dark)' : 'var(--muted)',
    boxShadow:  tab === t ? '0 1px 8px rgba(0,0,0,0.07)' : 'none',
    transition: 'all 0.15s',
  });

  return (
    <div style={{ padding: '36px 40px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 className="font-display" style={{
            fontSize: 30, fontWeight: 800,
            letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6,
          }}>
            Users
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            {users.length} total · {pending.length} pending verification
          </p>
        </div>

        {/* Live indicator */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--success-soft)',
          border: '1px solid rgba(34,197,94,0.2)',
          padding: '8px 16px', borderRadius: 12,
        }}>
          <div style={{ position: 'relative', width: 8, height: 8 }}>
            <div style={{
              position: 'absolute', inset: 0, borderRadius: '50%',
              background: 'var(--success)',
            }} />
            <div className="animate-pulse-ring" style={{
              position: 'absolute', inset: 0, borderRadius: '50%',
              background: 'var(--success)',
            }} />
          </div>
          <span style={{ color: 'var(--success)', fontSize: 13, fontWeight: 700 }}>Live</span>
        </div>
      </div>

      {/* Tabs + search row */}
      <div style={{
        display: 'flex', alignItems: 'center',
        gap: 12, marginBottom: 24,
        flexWrap: 'wrap',
      }}>
        {/* Tabs */}
        <div style={{
          background: 'var(--surface-low)', borderRadius: 16,
          padding: 4, display: 'flex', gap: 2,
        }}>
          <button style={tabStyle('pending')}   onClick={() => setTab('pending')}>
            Pending ({pending.length})
          </button>
          <button style={tabStyle('all')}        onClick={() => setTab('all')}>
            All Users
          </button>
          <button style={tabStyle('providers')}  onClick={() => setTab('providers')}>
            Providers
          </button>
        </div>

        {/* Search */}
        <div style={{
          flex: 1, minWidth: 200,
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'white', borderRadius: 14,
          padding: '10px 16px',
          boxShadow: '0 1px 8px rgba(0,0,0,0.05)',
        }}>
          <MagnifyingGlass size={16} color="var(--muted)" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            style={{
              flex: 1, border: 'none', outline: 'none',
              fontSize: 14, color: 'var(--dark)',
              fontFamily: 'Manrope, sans-serif',
              background: 'transparent',
            }}
          />
        </div>
      </div>

      {/* Table */}
      <div style={{
        background: 'white', borderRadius: 24,
        boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
        overflow: 'hidden',
      }}>

        {/* Table header */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: tab === 'pending'
            ? '1fr 200px 120px 140px 130px'
            : '1fr 160px 120px 120px 100px 100px',
          padding: '14px 24px',
          borderBottom: '1px solid var(--surface-mid)',
          background: 'var(--surface-low)',
        }}>
          {['User', 'Email', 'Role',
            ...(tab === 'pending' ? ['Signed up', 'RTDB status', 'Action'] : ['Verified', 'Online', 'Jobs']),
          ].map(h => (
            <div key={h} style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {h}
            </div>
          ))}
        </div>

        {/* Rows */}
        {loadingData ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--muted)' }}>
            <ArrowsClockwise size={24} className="animate-spin-slow" style={{ margin: '0 auto 12px' }} />
            <div>Loading users…</div>
          </div>
        ) : displayed.length === 0 ? (
          <div style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Users size={40} color="var(--surface-high)" style={{ margin: '0 auto 16px' }} />
            <div className="font-display" style={{ fontSize: 18, fontWeight: 700, color: 'var(--dark)', marginBottom: 6 }}>
              {tab === 'pending' ? 'All clear — no pending verifications' : 'No users found'}
            </div>
            <div style={{ color: 'var(--muted)', fontSize: 14 }}>
              {tab === 'pending' ? 'Every registered user is verified.' : 'Try a different search.'}
            </div>
          </div>
        ) : (
          displayed.map((u, idx) => {
            const rtdbEntry = rtdbMap[u.uid];
            const rtdbVerified = rtdbEntry?.verified ?? false;
            return (
              <div
                key={u.uid}
                style={{
                  display: 'grid',
                  gridTemplateColumns: tab === 'pending'
                    ? '1fr 200px 120px 140px 130px'
                    : '1fr 160px 120px 120px 100px 100px',
                  padding: '16px 24px',
                  alignItems: 'center',
                  borderBottom: idx < displayed.length - 1 ? '1px solid var(--surface-low)' : 'none',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-base)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {/* Name + avatar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="grad-orange" style={{
                    width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <span className="font-display" style={{ color: 'white', fontWeight: 800, fontSize: 14 }}>
                      {(u.name ?? '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>{u.name ?? '—'}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 12 }}>{u.phone ?? 'No phone'}</div>
                  </div>
                </div>

                {/* Email */}
                <div style={{ color: 'var(--muted)', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {u.email}
                </div>

                {/* Role */}
                <div><RoleBadge role={u.role} /></div>

                {tab === 'pending' ? (
                  <>
                    {/* Signed up */}
                    <div style={{ color: 'var(--muted)', fontSize: 13 }}>
                      {timeAgo(u.createdAt?.seconds)}
                    </div>

                    {/* RTDB status */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {rtdbVerified ? (
                        <CheckCircle size={15} color="var(--success)" weight="fill" />
                      ) : (
                        <Clock size={15} color="var(--warning)" weight="fill" />
                      )}
                      <span style={{ fontSize: 12, color: rtdbVerified ? 'var(--success)' : 'var(--warning)', fontWeight: 600 }}>
                        {rtdbEntry ? (rtdbVerified ? 'Verified' : 'Waiting') : 'No RTDB entry'}
                      </span>
                    </div>

                    {/* Action */}
                    {!u.isVerified && (
                      <VerifyButton uid={u.uid} onVerified={() => {}} />
                    )}
                  </>
                ) : (
                  <>
                    {/* Verified */}
                    <div>
                      {u.isVerified
                        ? <CheckCircle size={18} color="var(--success)" weight="fill" />
                        : <XCircle size={18} color="var(--error)" weight="fill" />
                      }
                    </div>
                    {/* Online */}
                    <div>
                      {u.role === 'provider' ? (
                        <span style={{
                          background: u.isOnline ? 'var(--success-soft)' : 'var(--surface-mid)',
                          color: u.isOnline ? 'var(--success)' : 'var(--muted)',
                          padding: '3px 10px', borderRadius: 99,
                          fontSize: 11, fontWeight: 700,
                        }}>
                          {u.isOnline ? 'Online' : 'Offline'}
                        </span>
                      ) : <span style={{ color: 'var(--subtle)', fontSize: 12 }}>—</span>}
                    </div>
                    {/* Jobs */}
                    <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>
                      {u.totalJobs ?? '—'}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

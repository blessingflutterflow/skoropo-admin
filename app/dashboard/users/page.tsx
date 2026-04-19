'use client';
import { useEffect, useState } from 'react';
import {
  collection, onSnapshot, doc,
  updateDoc, query, orderBy,
} from 'firebase/firestore';
import { ref, onValue, set } from 'firebase/database';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db, rtdb } from '@/lib/firebase';
import {
  Users, Clock, CheckCircle, XCircle,
  MagnifyingGlass, ArrowsClockwise,
  PencilSimple, Trash, Warning,
} from '@phosphor-icons/react';

const ALL_SERVICES = [
  ['laundry',          'Laundry'],
  ['haircut',          'Haircut'],
  ['cleaning',         'Cleaning'],
  ['grocery_delivery', 'Grocery Delivery'],
  ['car_wash',         'Car Wash'],
  ['handyman',         'Handyman'],
] as const;

type Tab = 'pending' | 'all' | 'providers';

interface AppUser {
  uid:                string;
  name:               string;
  email:              string;
  phone?:             string;
  role:               string;
  isVerified:         boolean;
  isOnline?:          boolean;
  services?:          string[];
  rating?:            number;
  totalJobs?:         number;
  verificationStatus?: string;
  subaccountCode?:    string;
  bankName?:          string;
  accountNumber?:     string;
  createdAt?:         { seconds: number };
}

interface RtdbEntry { verified: boolean; email: string; createdAt: number; }

function timeAgo(seconds?: number): string {
  if (!seconds) return '—';
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function RoleBadge({ role }: { role: string }) {
  const map: Record<string, { bg: string; color: string }> = {
    admin:    { bg: 'var(--orange-soft)', color: 'var(--orange)' },
    provider: { bg: 'var(--info-soft)',   color: 'var(--info)'   },
    customer: { bg: 'var(--surface-mid)', color: 'var(--muted)'  },
  };
  const s = map[role] ?? map.customer;
  return (
    <span style={{
      background: s.bg, color: s.color,
      padding: '3px 10px', borderRadius: 99,
      fontSize: 11, fontWeight: 700, textTransform: 'capitalize',
    }}>{role}</span>
  );
}

// ── Edit Modal ───────────────────────────────────────────
function EditModal({ user, onClose }: { user: AppUser; onClose: () => void }) {
  const [name,    setName]    = useState(user.name   ?? '');
  const [phone,   setPhone]   = useState(user.phone  ?? '');
  const [role,    setRole]    = useState(user.role   ?? 'customer');
  const [vStatus, setVStatus] = useState(user.verificationStatus ?? '');
  const [services, setServices] = useState<Set<string>>(new Set(user.services ?? []));
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');

  function toggleService(code: string) {
    setServices(prev => {
      const next = new Set(prev);
      next.has(code) ? next.delete(code) : next.add(code);
      return next;
    });
  }

  async function save() {
    setSaving(true); setError('');
    try {
      const updates: Record<string, any> = { name, phone };
      // Only admin can change role / verificationStatus — Firestore rules allow it
      if (role !== user.role) updates.role = role;
      if (vStatus !== (user.verificationStatus ?? '')) {
        updates.verificationStatus = vStatus || null;
      }
      if (role === 'provider') updates.services = [...services];
      await updateDoc(doc(db, 'users', user.uid), updates);
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Overlay onClose={onClose}>
      <h2 style={{ margin: '0 0 20px', fontSize: 20, fontWeight: 800 }}>Edit user</h2>

      <Field label="Name">
        <input value={name} onChange={e => setName(e.target.value)} style={inputStyle} />
      </Field>
      <Field label="Phone">
        <input value={phone} onChange={e => setPhone(e.target.value)} style={inputStyle} />
      </Field>
      <Field label="Role">
        <select value={role} onChange={e => setRole(e.target.value)} style={inputStyle}>
          <option value="customer">Customer</option>
          <option value="provider">Provider</option>
          <option value="admin">Admin</option>
        </select>
      </Field>

      {role === 'provider' && (
        <>
          <Field label="Verification status">
            <select value={vStatus} onChange={e => setVStatus(e.target.value)} style={inputStyle}>
              <option value="">— unset —</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="active">Active</option>
              <option value="rejected">Rejected</option>
            </select>
          </Field>

          <Field label="Services offered">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
              {ALL_SERVICES.map(([code, label]) => {
                const on = services.has(code);
                return (
                  <button key={code} onClick={() => toggleService(code)} style={{
                    padding: '5px 14px', borderRadius: 20, border: 'none',
                    cursor: 'pointer', fontWeight: 700, fontSize: 12,
                    background: on ? 'var(--dark)' : 'var(--surface-mid)',
                    color: on ? 'white' : 'var(--muted)',
                  }}>{label}</button>
                );
              })}
            </div>
          </Field>
        </>
      )}

      {/* Bank info (read-only) */}
      {user.bankName && (
        <Field label="Bank account (read-only)">
          <div style={{ fontSize: 13, color: 'var(--muted)', padding: '8px 0' }}>
            {user.bankName} · {user.accountNumber}
          </div>
        </Field>
      )}

      {error && <div style={{ color: 'var(--error)', fontSize: 13, marginBottom: 12 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
        <button onClick={onClose} style={secondaryBtn}>Cancel</button>
        <button onClick={save} disabled={saving} style={primaryBtn}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </Overlay>
  );
}

// ── Delete Modal ─────────────────────────────────────────
function DeleteModal({ user, onClose }: { user: AppUser; onClose: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error,    setError]    = useState('');

  async function confirm() {
    setDeleting(true); setError('');
    try {
      const fn = httpsCallable(getFunctions(), 'deleteUser');
      await fn({ userId: user.uid });
      onClose();
    } catch (e: any) {
      setError(e.message ?? 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Overlay onClose={onClose}>
      <div style={{ textAlign: 'center', padding: '8px 0 20px' }}>
        <div style={{
          width: 56, height: 56, borderRadius: '50%',
          background: 'var(--error-soft)', margin: '0 auto 16px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Warning size={28} style={{ color: 'var(--error)' }} />
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800 }}>Delete user?</h2>
        <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 4px' }}>
          This will permanently remove <strong>{user.name || user.email}</strong> from
          Firebase Auth and Firestore.
        </p>
        <p style={{ color: 'var(--error)', fontSize: 13, fontWeight: 600, margin: 0 }}>
          This cannot be undone.
        </p>
      </div>

      {error && <div style={{ color: 'var(--error)', fontSize: 13, marginBottom: 12, textAlign: 'center' }}>{error}</div>}

      <div style={{ display: 'flex', gap: 10 }}>
        <button onClick={onClose} style={secondaryBtn}>Cancel</button>
        <button onClick={confirm} disabled={deleting} style={{
          ...primaryBtn, background: 'var(--error)', flex: 1,
        }}>
          {deleting ? 'Deleting…' : 'Yes, delete'}
        </button>
      </div>
    </Overlay>
  );
}

// ── Shared modal wrapper ─────────────────────────────────
function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'white', borderRadius: 20, padding: 32,
          width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--muted)', letterSpacing: 0.5, marginBottom: 6, textTransform: 'uppercase' }}>
        {label}
      </label>
      {children}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box',
  border: '1px solid var(--surface-mid)', borderRadius: 10,
  padding: '10px 12px', fontSize: 14, fontFamily: 'inherit',
  outline: 'none', background: 'var(--surface-low)',
};

const primaryBtn: React.CSSProperties = {
  flex: 1, padding: '12px 0', borderRadius: 12, border: 'none',
  cursor: 'pointer', fontWeight: 700, fontSize: 14,
  background: 'var(--dark)', color: 'white',
};

const secondaryBtn: React.CSSProperties = {
  flex: 1, padding: '12px 0', borderRadius: 12,
  border: '1px solid var(--surface-mid)',
  cursor: 'pointer', fontWeight: 700, fontSize: 14,
  background: 'white', color: 'var(--dark)',
};

// ── Verify button (existing) ─────────────────────────────
function VerifyButton({ uid }: { uid: string }) {
  const [loading, setLoading] = useState(false);
  async function handleVerify() {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', uid), { isVerified: true });
      await set(ref(rtdb, `verification_status/${uid}/verified`), true);
    } catch (e) { console.error(e); }
    setLoading(false);
  }
  return (
    <button onClick={handleVerify} disabled={loading} style={{
      background: loading ? 'var(--surface-mid)' : 'var(--orange-soft)',
      border: '1px solid rgba(247,118,34,0.25)',
      color: loading ? 'var(--muted)' : 'var(--orange)',
      padding: '7px 14px', borderRadius: 10,
      fontSize: 12, fontWeight: 700,
      cursor: loading ? 'not-allowed' : 'pointer',
      whiteSpace: 'nowrap',
    }}>
      {loading ? 'Verifying…' : 'Verify'}
    </button>
  );
}

// ── Page ─────────────────────────────────────────────────
export default function UsersPage() {
  const [tab,         setTab]         = useState<Tab>('pending');
  const [users,       setUsers]       = useState<AppUser[]>([]);
  const [rtdbMap,     setRtdbMap]     = useState<Record<string, RtdbEntry>>({});
  const [search,      setSearch]      = useState('');
  const [loadingData, setLoadingData] = useState(true);
  const [editing,     setEditing]     = useState<AppUser | null>(null);
  const [deleting,    setDeleting]    = useState<AppUser | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, snap => {
      setUsers(snap.docs.map(d => ({ uid: d.id, ...d.data() } as AppUser)));
      setLoadingData(false);
    });
  }, []);

  useEffect(() => {
    const r = ref(rtdb, 'verification_status');
    const unsub = onValue(r, snap => setRtdbMap(snap.val() ?? {}));
    return () => unsub();
  }, []);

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
    fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer',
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
          <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6, margin: 0 }}>
            Users
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14, marginTop: 6 }}>
            {users.length} total · {pending.length} pending verification
          </p>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          background: 'var(--success-soft)', border: '1px solid rgba(34,197,94,0.2)',
          padding: '8px 16px', borderRadius: 12,
        }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />
          <span style={{ color: 'var(--success)', fontSize: 13, fontWeight: 700 }}>Live</span>
        </div>
      </div>

      {/* Tabs + search */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
        <div style={{ background: 'var(--surface-low)', borderRadius: 16, padding: 4, display: 'flex', gap: 2 }}>
          <button style={tabStyle('pending')}   onClick={() => setTab('pending')}>Pending ({pending.length})</button>
          <button style={tabStyle('all')}        onClick={() => setTab('all')}>All Users</button>
          <button style={tabStyle('providers')}  onClick={() => setTab('providers')}>Providers</button>
        </div>
        <div style={{
          flex: 1, minWidth: 200, display: 'flex', alignItems: 'center', gap: 10,
          background: 'white', borderRadius: 14, padding: '10px 16px',
          boxShadow: '0 1px 8px rgba(0,0,0,0.05)',
        }}>
          <MagnifyingGlass size={16} color="var(--muted)" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            style={{ flex: 1, border: 'none', outline: 'none', fontSize: 14, color: 'var(--dark)', fontFamily: 'Manrope, sans-serif', background: 'transparent' }}
          />
        </div>
      </div>

      {/* Table */}
      <div style={{ background: 'white', borderRadius: 24, boxShadow: '0 2px 16px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
        {/* Header row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 190px 110px 120px 110px 90px',
          padding: '14px 24px',
          borderBottom: '1px solid var(--surface-mid)',
          background: 'var(--surface-low)',
        }}>
          {['User', 'Email', 'Role', 'Status', 'Joined', 'Actions'].map(h => (
            <div key={h} style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {h}
            </div>
          ))}
        </div>

        {loadingData ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--muted)' }}>
            <ArrowsClockwise size={24} style={{ margin: '0 auto 12px', display: 'block' }} />
            Loading users…
          </div>
        ) : displayed.length === 0 ? (
          <div style={{ padding: '60px 24px', textAlign: 'center' }}>
            <Users size={40} color="var(--surface-high)" style={{ margin: '0 auto 16px', display: 'block' }} />
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--dark)', marginBottom: 6 }}>
              {tab === 'pending' ? 'No pending verifications' : 'No users found'}
            </div>
            <div style={{ color: 'var(--muted)', fontSize: 14 }}>
              {tab === 'pending' ? 'All registered users are verified.' : 'Try a different search.'}
            </div>
          </div>
        ) : (
          displayed.map((u, idx) => {
            const rtdbVerified = rtdbMap[u.uid]?.verified ?? false;
            return (
              <div
                key={u.uid}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 190px 110px 120px 110px 90px',
                  padding: '14px 24px',
                  alignItems: 'center',
                  borderBottom: idx < displayed.length - 1 ? '1px solid var(--surface-low)' : 'none',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-base)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {/* Name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                    background: 'linear-gradient(135deg, #9D4300, #F77622)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <span style={{ color: 'white', fontWeight: 800, fontSize: 13 }}>
                      {(u.name ?? '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>{u.name ?? '—'}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 11 }}>{u.phone ?? 'No phone'}</div>
                  </div>
                </div>

                {/* Email */}
                <div style={{ color: 'var(--muted)', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {u.email}
                </div>

                {/* Role */}
                <div><RoleBadge role={u.role} /></div>

                {/* Status */}
                <div>
                  {!u.isVerified ? (
                    <VerifyButton uid={u.uid} />
                  ) : u.verificationStatus ? (
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 99,
                      background: u.verificationStatus === 'active' || u.verificationStatus === 'approved'
                        ? 'var(--success-soft)' : u.verificationStatus === 'rejected'
                        ? 'var(--error-soft)' : 'var(--orange-soft)',
                      color: u.verificationStatus === 'active' || u.verificationStatus === 'approved'
                        ? 'var(--success)' : u.verificationStatus === 'rejected'
                        ? 'var(--error)' : 'var(--orange)',
                      textTransform: 'capitalize',
                    }}>{u.verificationStatus}</span>
                  ) : (
                    <CheckCircle size={18} color="var(--success)" weight="fill" />
                  )}
                </div>

                {/* Joined */}
                <div style={{ color: 'var(--muted)', fontSize: 13 }}>
                  {timeAgo(u.createdAt?.seconds)}
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    onClick={() => setEditing(u)}
                    title="Edit user"
                    style={{
                      width: 32, height: 32, borderRadius: 8, border: '1px solid var(--surface-mid)',
                      background: 'white', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <PencilSimple size={15} color="var(--dark)" />
                  </button>
                  <button
                    onClick={() => setDeleting(u)}
                    title="Delete user"
                    style={{
                      width: 32, height: 32, borderRadius: 8, border: '1px solid var(--error-soft)',
                      background: 'var(--error-soft)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Trash size={15} color="var(--error)" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modals */}
      {editing  && <EditModal   user={editing}  onClose={() => setEditing(null)}  />}
      {deleting && <DeleteModal user={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}

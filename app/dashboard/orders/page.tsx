"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import {
  collection, onSnapshot, query, orderBy,
  updateDoc, doc,
} from 'firebase/firestore';
import {
  ListChecks, MapPin, User, Broadcast,
  CheckCircle, XCircle, Clock, Warning,
} from '@phosphor-icons/react';

// ── Types ────────────────────────────────────────────────────────────────────

interface Pricing {
  serviceTotal:  number;
  callOut:       number;
  customerPays:  number;
  iskropoFee:    number;
  providerEarns: number;
}

interface Booking {
  id:                   string;
  service:              string;
  status:               string;
  broadcastStatus?:     string;
  customerId:           string;
  providerId?:          string | null;
  assignedProviderId?:  string | null;
  assignedProviderDist?: number | null;
  declinedBy?:          string[];
  pricing?:             Pricing;
  createdAt?:           { seconds: number };
  dispatchedAt?:        { seconds: number };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(seconds?: number): string {
  if (!seconds) return '—';
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function statusStyle(status: string): { background: string; color: string; border: string } {
  switch (status) {
    case 'delivered':  return { background: 'var(--success-soft)', color: 'var(--success)', border: '1px solid var(--success-soft)' };
    case 'cancelled':  return { background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' };
    case 'accepted':
    case 'on_the_way':
    case 'washing':
    case 'picked_up':  return { background: 'var(--info-soft)', color: 'var(--info)', border: '1px solid var(--info-soft)' };
    case 'pending':    return { background: 'var(--orange-soft)', color: 'var(--orange)', border: '1px solid var(--orange-soft)' };
    default:           return { background: 'var(--surface-mid)', color: 'var(--muted)', border: '1px solid var(--border)' };
  }
}

function broadcastStyle(bs?: string): { background: string; color: string } {
  switch (bs) {
    case 'notified':                 return { background: 'var(--info-soft)', color: 'var(--info)' };
    case 'no_providers_online':
    case 'no_providers_nearby':
    case 'no_providers_for_service': return { background: '#fee2e2', color: '#dc2626' };
    default:                         return { background: 'var(--surface-mid)', color: 'var(--muted)' };
  }
}

function broadcastLabel(bs?: string): string {
  if (!bs) return '—';
  return bs.replace(/_/g, ' ');
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function OrdersPage() {
  const [orders, setOrders]   = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q    = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setOrders(snap.docs.map(d => ({ id: d.id, ...d.data() } as Booking)));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleCancel = async (id: string) => {
    if (!confirm('Force-cancel this booking?')) return;
    try {
      await updateDoc(doc(db, 'bookings', id), { status: 'cancelled' });
    } catch {
      alert('Failed to cancel booking.');
    }
  };

  const activeCount = orders.filter(
    o => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;

  if (loading) {
    return (
      <div style={{ padding: '36px 40px', color: 'var(--muted)' }}>
        Loading orders…
      </div>
    );
  }

  return (
    <div style={{ padding: '36px 40px' }}>

      {/* Header */}
      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 className="font-display" style={{
            fontSize: 30, fontWeight: 800,
            letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6,
          }}>
            Live Operations
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Real-time booking feed with dispatch status
          </p>
        </div>

        {/* Active count badge */}
        <div style={{
          background: 'var(--orange-soft)',
          border: '1px solid var(--orange-soft)',
          borderRadius: 16, padding: '10px 20px',
          textAlign: 'center',
        }}>
          <div style={{ color: 'var(--orange)', fontSize: 12, fontWeight: 700, marginBottom: 2 }}>
            ACTIVE
          </div>
          <div className="font-display" style={{ color: 'var(--dark)', fontSize: 26, fontWeight: 800, lineHeight: 1 }}>
            {activeCount}
          </div>
        </div>
      </div>

      {/* Table */}
      <div style={{
        background: 'white', borderRadius: 24,
        boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
        overflow: 'hidden',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)' }}>
              {[
                'Service',
                'Status',
                'Dispatch',
                'Distance',
                'Provider',
                'Value',
                'Created',
                '',
              ].map(h => (
                <th key={h} style={{
                  padding: '14px 20px', textAlign: 'left',
                  fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: '0.06em', color: 'var(--muted)',
                  background: 'var(--surface)',
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {orders.map((o) => {
              const isActive = o.status !== 'delivered' && o.status !== 'cancelled';
              const dist     = o.assignedProviderDist;
              const val      = o.pricing?.customerPays ?? 0;
              const bs       = broadcastStyle(o.broadcastStatus);
              const ss       = statusStyle(o.status);

              return (
                <tr key={o.id} style={{
                  borderBottom: '1px solid var(--border)',
                  transition: 'background 0.15s',
                }}>

                  {/* Service */}
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--dark)', textTransform: 'capitalize', fontSize: 14 }}>
                      {o.service?.replace(/_/g, ' ') ?? '—'}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: 11, fontFamily: 'monospace', marginTop: 2 }}>
                      {o.id.slice(0, 12)}…
                    </div>
                  </td>

                  {/* Booking status */}
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{
                      ...ss,
                      padding: '4px 10px', borderRadius: 99,
                      fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                    }}>
                      {o.status?.replace(/_/g, ' ') ?? '—'}
                    </span>
                  </td>

                  {/* Dispatch / broadcast status */}
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{
                      ...bs,
                      padding: '4px 10px', borderRadius: 99,
                      fontSize: 11, fontWeight: 700, textTransform: 'capitalize',
                      whiteSpace: 'nowrap',
                    }}>
                      {broadcastLabel(o.broadcastStatus)}
                    </span>
                    {o.declinedBy && o.declinedBy.length > 0 && (
                      <div style={{ color: 'var(--muted)', fontSize: 10, marginTop: 3 }}>
                        {o.declinedBy.length} declined
                      </div>
                    )}
                  </td>

                  {/* Distance */}
                  <td style={{ padding: '14px 20px' }}>
                    {dist != null ? (
                      <span style={{
                        color: dist <= 7 ? 'var(--success)' : '#dc2626',
                        fontWeight: 700, fontSize: 14,
                      }}>
                        {dist.toFixed(1)} km
                      </span>
                    ) : (
                      <span style={{ color: 'var(--muted)', fontSize: 13 }}>—</span>
                    )}
                  </td>

                  {/* Provider */}
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--dark)' }}>
                      {o.providerId
                        ? o.providerId.slice(0, 8) + '…'
                        : o.assignedProviderId
                          ? <span style={{ color: 'var(--orange)' }}>↗ {o.assignedProviderId.slice(0, 8)}…</span>
                          : <span style={{ color: 'var(--muted)' }}>none</span>
                      }
                    </div>
                  </td>

                  {/* Customer pays */}
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>
                      R{val}
                    </div>
                  </td>

                  {/* Created */}
                  <td style={{ padding: '14px 20px', color: 'var(--muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {timeAgo(o.createdAt?.seconds)}
                  </td>

                  {/* Actions */}
                  <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                    {isActive ? (
                      <button
                        onClick={() => handleCancel(o.id)}
                        style={{
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: 'var(--muted)', fontSize: 12, fontWeight: 600,
                          padding: '4px 8px', borderRadius: 8,
                          transition: 'color 0.15s',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.color = '#dc2626')}
                        onMouseLeave={e => (e.currentTarget.style.color = 'var(--muted)')}
                      >
                        Force Cancel
                      </button>
                    ) : (
                      <span style={{ color: 'var(--border)', fontSize: 12 }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}

            {orders.length === 0 && (
              <tr>
                <td colSpan={8} style={{
                  padding: '48px 20px', textAlign: 'center',
                  color: 'var(--muted)', fontSize: 14,
                }}>
                  No bookings yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div style={{
        marginTop: 20, display: 'flex', gap: 24,
        color: 'var(--muted)', fontSize: 12,
      }}>
        <span><strong style={{ color: 'var(--orange)' }}>↗ assignedProviderId</strong> = dispatched but not yet accepted</span>
        <span><strong style={{ color: 'var(--success)' }}>green distance</strong> = within 7 km radius</span>
        <span><strong>Provider col</strong> = accepted providerId (or dispatched ID)</span>
      </div>
    </div>
  );
}

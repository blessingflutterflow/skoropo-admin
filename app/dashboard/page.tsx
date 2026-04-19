'use client';
import { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, QueryDocumentSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Users, ArrowUp, ArrowDown, Briefcase,
  ListChecks, Clock,
} from '@phosphor-icons/react';

interface StatCard {
  label:    string;
  value:    string | number;
  sub:      string;
  icon:     React.ElementType;
  iconColor: string;
  iconBg:   string;
}

export default function OverviewPage() {
  const [stats, setStats] = useState({
    totalUsers:       0,
    pendingVerify:    0,
    activeProviders:  0,
    pendingBookings:  0,
    activeBookings:   0,
  });

  useEffect(() => {
    // Live counts via Firestore snapshots
    const unsubUsers = onSnapshot(collection(db, 'users'), snap => {
      const all       = snap.docs;
      const pending   = all.filter(d => !d.data().isVerified).length;
      const providers = all.filter(d => d.data().role === 'provider' && d.data().isOnline).length;
      setStats(s => ({ ...s, totalUsers: all.length, pendingVerify: pending, activeProviders: providers }));
    });

    const unsubPending = onSnapshot(
      query(collection(db, 'bookings'), where('status', '==', 'pending')),
      snap => setStats(s => ({ ...s, pendingBookings: snap.size }))
    );

    const unsubActive = onSnapshot(
      query(collection(db, 'bookings'), where('status', 'in', ['accepted','on_the_way','picked_up','washing'])),
      snap => setStats(s => ({ ...s, activeBookings: snap.size }))
    );

    return () => { unsubUsers(); unsubPending(); unsubActive(); };
  }, []);

  const cards: StatCard[] = [
    {
      label: 'Total Users',    value: stats.totalUsers,
      sub: 'registered accounts',
      icon: Users, iconColor: 'var(--info)', iconBg: 'var(--info-soft)',
    },
    {
      label: 'Pending Verification', value: stats.pendingVerify,
      sub: 'awaiting email verify',
      icon: Clock, iconColor: 'var(--warning)', iconBg: 'var(--warning-soft)',
    },
    {
      label: 'Providers Online', value: stats.activeProviders,
      sub: 'live right now',
      icon: ArrowUp, iconColor: 'var(--success)', iconBg: 'var(--success-soft)',
    },
    {
      label: 'Pending Bookings', value: stats.pendingBookings,
      sub: 'searching for provider',
      icon: ListChecks, iconColor: 'var(--orange)', iconBg: 'var(--orange-soft)',
    },
    {
      label: 'Active Jobs', value: stats.activeBookings,
      sub: 'in progress now',
      icon: Briefcase, iconColor: 'var(--success)', iconBg: 'var(--success-soft)',
    },
  ];

  return (
    <div style={{ padding: '36px 40px' }}>

      {/* Header */}
      <div style={{ marginBottom: 36 }}>
        <h1 className="font-display" style={{
          fontSize: 30, fontWeight: 800,
          letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6,
        }}>
          Overview
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>
          Live platform stats — updates in real-time
        </p>
      </div>

      {/* Stat cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 16, marginBottom: 40,
      }}>
        {cards.map(card => (
          <div key={card.label} className="animate-fade-up" style={{
            background: 'white', borderRadius: 24,
            padding: '24px 22px',
            boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
          }}>
            <div style={{
              width: 44, height: 44, borderRadius: 14,
              background: card.iconBg,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 16,
            }}>
              <card.icon size={22} color={card.iconColor} weight="bold" />
            </div>
            <div className="font-display" style={{
              fontSize: 32, fontWeight: 800, color: 'var(--dark)', lineHeight: 1,
            }}>
              {card.value}
            </div>
            <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14, marginTop: 6 }}>
              {card.label}
            </div>
            <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 3 }}>
              {card.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Quick tip */}
      <div style={{
        background: 'var(--orange-soft)',
        border: '1px solid rgba(247,118,34,0.15)',
        borderRadius: 20, padding: '20px 24px',
        display: 'flex', alignItems: 'center', gap: 14,
        maxWidth: 560,
      }}>
        <div className="grad-orange" style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <ArrowDown size={18} color="white" weight="bold" />
        </div>
        <div>
          <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>
            Pending verifications need your attention
          </div>
          <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 2 }}>
            Head to <strong>Users → Pending Verification</strong> to manually approve users waiting on email confirm.
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import dynamic from 'next/dynamic';

// Leaflet must be loaded client-side only — no SSR
const ProviderMap = dynamic(() => import('./ProviderMap'), { ssr: false });

interface ProviderLocation {
  uid:          string;
  lat:          number;
  lng:          number;
  isOnline:     boolean;
  isAvailable:  boolean;
  bookingId?:   string;
  updatedAt?:   { seconds: number };
}

interface FailedBooking {
  id:               string;
  lat:              number;
  lng:              number;
  service:          string;
  broadcastStatus:  string;
  createdAt?:       { seconds: number };
}

export default function MapPage() {
  const [providers, setProviders] = useState<ProviderLocation[]>([]);
  const [failedRequests, setFailedRequests] = useState<FailedBooking[]>([]);
  const [showFailed, setShowFailed] = useState(true);
  const [loading,   setLoading]   = useState(true);

  // Fetch provider locations
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'provider_locations'), (snap) => {
      setProviders(
        snap.docs
          .map(d => ({ uid: d.id, ...d.data() } as ProviderLocation))
          .filter(p => p.lat != null && p.lng != null)
      );
    });
    return () => unsub();
  }, []);

  // Fetch failed/rejected bookings
  useEffect(() => {
    const failedStatuses = [
      'no_providers_online',
      'no_providers_nearby',
      'no_providers_for_service',
    ];
    const q = query(
      collection(db, 'bookings'),
      where('broadcastStatus', 'in', failedStatuses)
    );
    const unsub = onSnapshot(q, (snap) => {
      const failed = snap.docs
        .map(d => ({
          id: d.id,
          lat: d.data().customerLat,
          lng: d.data().customerLng,
          service: d.data().service,
          broadcastStatus: d.data().broadcastStatus,
          createdAt: d.data().createdAt,
        } as FailedBooking))
        .filter(b => b.lat != null && b.lng != null);
      setFailedRequests(failed);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const online    = providers.filter(p => p.isOnline && p.isAvailable).length;
  const onJob     = providers.filter(p => p.isOnline && !p.isAvailable).length;
  const failedCount = failedRequests.length;

  return (
    <div style={{ padding: '36px 40px', height: '100vh', display: 'flex', flexDirection: 'column' }}>

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <h1 className="font-display" style={{
            fontSize: 30, fontWeight: 800,
            letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6,
          }}>
            Provider Map
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Live coordinates — updates in real-time
          </p>
        </div>

        {/* Legend + counts */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {/* Toggle for failed requests */}
          <button
            onClick={() => setShowFailed(!showFailed)}
            style={{
              background: showFailed ? '#fee2e2' : 'var(--surface-mid)',
              border: `1px solid ${showFailed ? '#fca5a5' : 'var(--border)'}`,
              borderRadius: 14,
              padding: '10px 18px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <div style={{ color: showFailed ? '#dc2626' : 'var(--muted)', fontSize: 11, fontWeight: 700, marginBottom: 2 }}>
              FAILED REQUESTS
            </div>
            <div className="font-display" style={{ color: '#dc2626', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>
              {failedCount}
            </div>
          </button>

          <div style={{
            background: 'var(--success-soft)', borderRadius: 14,
            padding: '10px 18px', textAlign: 'center',
          }}>
            <div style={{ color: 'var(--success)', fontSize: 11, fontWeight: 700, marginBottom: 2 }}>
              AVAILABLE
            </div>
            <div className="font-display" style={{ color: 'var(--dark)', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>
              {online}
            </div>
          </div>
          <div style={{
            background: 'var(--orange-soft)', borderRadius: 14,
            padding: '10px 18px', textAlign: 'center',
          }}>
            <div style={{ color: 'var(--orange)', fontSize: 11, fontWeight: 700, marginBottom: 2 }}>
              ON JOB
            </div>
            <div className="font-display" style={{ color: 'var(--dark)', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>
              {onJob}
            </div>
          </div>
          <div style={{
            background: 'var(--surface-mid)', borderRadius: 14,
            padding: '10px 18px', textAlign: 'center',
          }}>
            <div style={{ color: 'var(--muted)', fontSize: 11, fontWeight: 700, marginBottom: 2 }}>
              TOTAL
            </div>
            <div className="font-display" style={{ color: 'var(--dark)', fontSize: 24, fontWeight: 800, lineHeight: 1 }}>
              {providers.length}
            </div>
          </div>
        </div>
      </div>

      {/* Map */}
      <div style={{
        flex: 1, borderRadius: 24, overflow: 'hidden',
        boxShadow: '0 2px 24px rgba(0,0,0,0.08)',
        minHeight: 0,
      }}>
        {loading ? (
          <div style={{
            height: '100%', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            background: 'white', color: 'var(--muted)', fontSize: 14,
          }}>
            Loading map…
          </div>
        ) : (
          <ProviderMap providers={providers} failedRequests={showFailed ? failedRequests : []} />
        )}
      </div>
    </div>
  );
}

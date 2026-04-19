"use client";

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface ProviderLocation {
  uid:         string;
  lat:         number;
  lng:         number;
  isOnline:    boolean;
  isAvailable: boolean;
  bookingId?:  string;
  updatedAt?:  { seconds: number };
}

// Fix Leaflet's broken default icon paths in Next.js
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function makeIcon(color: string) {
  return L.divIcon({
    className: '',
    html: `
      <div style="
        width: 14px; height: 14px;
        background: ${color};
        border: 2.5px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.25);
      "></div>
    `,
    iconSize:   [14, 14],
    iconAnchor: [7, 7],
  });
}

const availableIcon = makeIcon('#22C55E');   // green
const onJobIcon     = makeIcon('#F77622');   // orange
const offlineIcon   = makeIcon('#94a3b8');   // grey

function timeAgo(seconds?: number): string {
  if (!seconds) return 'Unknown';
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

// Recenter map when providers change
function AutoFit({ providers }: { providers: ProviderLocation[] }) {
  const map = useMap();
  useEffect(() => {
    if (providers.length === 0) return;
    const bounds = L.latLngBounds(providers.map(p => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [providers.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function ProviderMap({ providers }: { providers: ProviderLocation[] }) {
  // Default centre: Pretoria
  const centre: [number, number] = [-25.7461, 28.1881];

  return (
    <MapContainer
      center={centre}
      zoom={12}
      style={{ width: '100%', height: '100%' }}
      zoomControl={true}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors'
      />

      <AutoFit providers={providers} />

      {providers.map(p => {
        const icon   = !p.isOnline ? offlineIcon
                     : p.isAvailable ? availableIcon
                     : onJobIcon;
        const status = !p.isOnline  ? 'Offline'
                     : p.isAvailable ? 'Available'
                     : 'On job';
        const color  = !p.isOnline  ? '#94a3b8'
                     : p.isAvailable ? '#22C55E'
                     : '#F77622';

        return (
          <Marker key={p.uid} position={[p.lat, p.lng]} icon={icon}>
            <Popup>
              <div style={{ fontFamily: 'system-ui', minWidth: 180 }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                  {p.uid.slice(0, 12)}…
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: color, flexShrink: 0,
                  }} />
                  <span style={{ color, fontWeight: 600, fontSize: 12 }}>{status}</span>
                </div>
                <div style={{ fontSize: 11, color: '#64748b', lineHeight: 1.6 }}>
                  <div>{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</div>
                  {p.bookingId && (
                    <div>Job: {p.bookingId.slice(0, 10)}…</div>
                  )}
                  <div>Updated {timeAgo(p.updatedAt?.seconds)}</div>
                </div>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

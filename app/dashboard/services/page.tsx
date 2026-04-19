'use client';
import { useEffect, useState } from 'react';
import {
  collection, onSnapshot, doc,
  updateDoc, addDoc, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Briefcase, Plus, ToggleLeft, ToggleRight,
  Wrench, Scissors, Car, Broom, TShirt,
  ArrowRight, PencilSimple, Eye,
} from '@phosphor-icons/react';
import Link from 'next/link';

// ── Types ────────────────────────────────────────────────────
export interface ServiceOption {
  id:          string;
  label:       string;
  description?: string;
  price:       number;
}

export interface ServiceStep {
  id:          string;
  title:       string;
  type:        'single_select' | 'multi_select' | 'toggle' | 'schedule';
  required:    boolean;
  price?:      number;       // for toggle type
  appliesTo?:  string[];     // conditional visibility
  options?:    ServiceOption[];
}

export interface Service {
  id:              string;
  name:            string;
  slug:            string;
  icon:            string;
  isActive:        boolean;
  commissionRate:  number | null;
  callOutFee:      number | null;
  steps:           ServiceStep[];
  createdAt?:      unknown;
  updatedAt?:      unknown;
}

// ── Icon map ─────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ElementType> = {
  tshirt:   TShirt,
  scissors: Scissors,
  car:      Car,
  broom:    Broom,
  wrench:   Wrench,
};

function ServiceIcon({ icon, size = 22, color = 'white' }: { icon: string; size?: number; color?: string }) {
  const Icon = ICON_MAP[icon] ?? Briefcase;
  return <Icon size={size} color={color} weight="bold" />;
}

// ── Status badge ─────────────────────────────────────────────
function StatusBadge({ active, configured }: { active: boolean; configured: boolean }) {
  if (!configured) {
    return (
      <span style={{
        background: 'var(--warning-soft)', color: 'var(--warning)',
        padding: '4px 12px', borderRadius: 99,
        fontSize: 11, fontWeight: 700,
      }}>
        Needs config
      </span>
    );
  }
  return (
    <span style={{
      background: active ? 'var(--success-soft)' : 'var(--surface-mid)',
      color: active ? 'var(--success)' : 'var(--muted)',
      padding: '4px 12px', borderRadius: 99,
      fontSize: 11, fontWeight: 700,
    }}>
      {active ? 'Live' : 'Disabled'}
    </span>
  );
}

// ── New service modal ─────────────────────────────────────────
function NewServiceModal({ onClose }: { onClose: () => void }) {
  const [name,           setName]           = useState('');
  const [icon,           setIcon]           = useState('wrench');
  const [commissionRate, setCommissionRate] = useState('20');
  const [callOutFee,     setCallOutFee]     = useState('30');
  const [saving,         setSaving]         = useState(false);

  const iconOptions = [
    { value: 'wrench',   label: 'Wrench'   },
    { value: 'broom',    label: 'Broom'    },
    { value: 'car',      label: 'Car'      },
    { value: 'scissors', label: 'Scissors' },
    { value: 'tshirt',   label: 'T-Shirt'  },
  ];

  async function handleCreate() {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'services'), {
        name:           name.trim(),
        slug:           name.trim().toLowerCase().replace(/\s+/g, '_'),
        icon,
        isActive:       false,
        commissionRate: parseFloat(commissionRate) / 100,
        callOutFee:     parseFloat(callOutFee),
        steps:          [],
        createdAt:      serverTimestamp(),
        updatedAt:      serverTimestamp(),
      });
      onClose();
    } catch (e) { console.error(e); }
    setSaving(false);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px',
    background: 'var(--surface-low)',
    border: 'none', borderRadius: 14,
    fontSize: 14, color: 'var(--dark)',
    fontFamily: 'Manrope, sans-serif',
    outline: 'none',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(24,28,39,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(4px)',
    }} onClick={onClose}>
      <div style={{
        background: 'white', borderRadius: 28,
        padding: '36px 32px', width: '100%', maxWidth: 440,
        boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
      }} onClick={e => e.stopPropagation()}>

        <h2 className="font-display" style={{
          fontSize: 22, fontWeight: 800, color: 'var(--dark)',
          letterSpacing: '-0.02em', marginBottom: 6,
        }}>
          New service
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 24 }}>
          Create a blank service. Add steps and options after.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 8 }}>
              Service Name
            </label>
            <input
              value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. Car Wash, Plumbing…"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 8 }}>
              Icon
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              {iconOptions.map(opt => (
                <button key={opt.value} onClick={() => setIcon(opt.value)} style={{
                  flex: 1, padding: '12px 0', borderRadius: 12, border: 'none',
                  background: icon === opt.value ? 'var(--orange-soft)' : 'var(--surface-low)',
                  outline: icon === opt.value ? '2px solid rgba(247,118,34,0.4)' : 'none',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <ServiceIcon icon={opt.value} size={20} color={icon === opt.value ? 'var(--orange)' : 'var(--muted)'} />
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 8 }}>
                Commission %
              </label>
              <input
                value={commissionRate} onChange={e => setCommissionRate(e.target.value)}
                type="number" min="0" max="100"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 8 }}>
                Call-out Fee (R)
              </label>
              <input
                value={callOutFee} onChange={e => setCallOutFee(e.target.value)}
                type="number" min="0"
                style={inputStyle}
              />
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 28 }}>
          <button onClick={onClose} style={{
            flex: 1, padding: '14px', borderRadius: 16, border: 'none',
            background: 'var(--surface-low)', color: 'var(--muted)',
            fontSize: 14, fontWeight: 700, cursor: 'pointer',
            fontFamily: 'Manrope, sans-serif',
          }}>
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!name.trim() || saving}
            className="grad-orange font-display"
            style={{
              flex: 2, padding: '14px', borderRadius: 16, border: 'none',
              color: 'white', fontSize: 14, fontWeight: 800,
              cursor: !name.trim() || saving ? 'not-allowed' : 'pointer',
              opacity: !name.trim() || saving ? 0.6 : 1,
              boxShadow: '0 4px 16px rgba(247,118,34,0.3)',
            }}
          >
            {saving ? 'Creating…' : 'Create service'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function ServicesPage() {
  const [services,  setServices]  = useState<Service[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [toggling,  setToggling]  = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'services'), snap => {
      setServices(
        snap.docs.map(d => ({ id: d.id, ...d.data() } as Service))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setLoading(false);
    });
    return unsub;
  }, []);

  async function toggleActive(svc: Service) {
    if (toggling) return;
    const isConfigured = (svc.commissionRate !== null) && (svc.callOutFee !== null) && svc.steps.length > 0;
    if (!svc.isActive && !isConfigured) return; // can't activate unconfigured service
    setToggling(svc.id);
    try {
      await updateDoc(doc(db, 'services', svc.id), {
        isActive:  !svc.isActive,
        updatedAt: serverTimestamp(),
      });
    } catch (e) { console.error(e); }
    setToggling(null);
  }

  const isConfigured = (svc: Service) =>
    svc.commissionRate !== null &&
    svc.callOutFee !== null &&
    svc.steps.length > 0;

  return (
    <div style={{ padding: '36px 40px' }}>

      {showModal && <NewServiceModal onClose={() => setShowModal(false)} />}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <h1 className="font-display" style={{
            fontSize: 30, fontWeight: 800,
            letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6,
          }}>
            Services
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Configure pricing, steps, and options. Toggle live when ready.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="grad-orange font-display"
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '13px 22px', borderRadius: 18, border: 'none',
            color: 'white', fontSize: 14, fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 4px 20px rgba(247,118,34,0.3)',
          }}
        >
          <Plus size={16} color="white" weight="bold" />
          New service
        </button>
      </div>

      {/* Service cards grid */}
      {loading ? (
        <div style={{ color: 'var(--muted)', fontSize: 14 }}>Loading services…</div>
      ) : services.length === 0 ? (
        <div style={{
          background: 'white', borderRadius: 24, padding: '60px 40px',
          textAlign: 'center',
          boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
        }}>
          <Briefcase size={44} color="var(--surface-high)" style={{ margin: '0 auto 16px' }} />
          <div className="font-display" style={{ fontSize: 20, fontWeight: 800, color: 'var(--dark)', marginBottom: 8 }}>
            No services yet
          </div>
          <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 24 }}>
            Create your first service to get started.
          </p>
          <button onClick={() => setShowModal(true)} className="grad-orange font-display" style={{
            padding: '13px 28px', borderRadius: 16, border: 'none',
            color: 'white', fontSize: 14, fontWeight: 800, cursor: 'pointer',
          }}>
            Create service
          </button>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
          gap: 16,
        }}>
          {services.map(svc => {
            const configured = isConfigured(svc);
            const canToggle  = configured || svc.isActive;
            return (
              <div key={svc.id} style={{
                background: 'white', borderRadius: 24,
                padding: '24px', overflow: 'hidden',
                boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
                border: svc.isActive ? '1.5px solid rgba(247,118,34,0.2)' : '1.5px solid transparent',
                transition: 'border-color 0.2s',
              }}>

                {/* Top row */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className={svc.isActive ? 'grad-orange' : ''} style={{
                      width: 48, height: 48, borderRadius: 15,
                      background: svc.isActive ? undefined : 'var(--surface-low)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: svc.isActive ? '0 4px 16px rgba(247,118,34,0.3)' : 'none',
                      transition: 'all 0.2s',
                    }}>
                      <ServiceIcon
                        icon={svc.icon}
                        size={22}
                        color={svc.isActive ? 'white' : 'var(--muted)'}
                      />
                    </div>
                    <div>
                      <div className="font-display" style={{
                        fontWeight: 800, fontSize: 17, color: 'var(--dark)',
                        letterSpacing: '-0.01em',
                      }}>
                        {svc.name}
                      </div>
                      <StatusBadge active={svc.isActive} configured={configured} />
                    </div>
                  </div>

                  {/* Toggle */}
                  <button
                    onClick={() => toggleActive(svc)}
                    disabled={!!toggling || (!configured && !svc.isActive)}
                    title={!configured && !svc.isActive ? 'Configure steps and pricing first' : (svc.isActive ? 'Disable service' : 'Enable service')}
                    style={{
                      background: 'none', border: 'none',
                      cursor: canToggle ? 'pointer' : 'not-allowed',
                      opacity:  !canToggle ? 0.4 : 1,
                      padding: 0,
                    }}
                  >
                    {svc.isActive
                      ? <ToggleRight size={36} color="var(--orange)" weight="fill" />
                      : <ToggleLeft  size={36} color="var(--muted)" />
                    }
                  </button>
                </div>

                {/* Stats row */}
                <div style={{
                  display: 'grid', gridTemplateColumns: '1fr 1fr 1fr',
                  gap: 8, marginBottom: 18,
                }}>
                  {[
                    { label: 'Commission', value: svc.commissionRate !== null ? `${(svc.commissionRate * 100).toFixed(0)}%` : '—' },
                    { label: 'Call-out',   value: svc.callOutFee !== null ? `R${svc.callOutFee}` : '—' },
                    { label: 'Steps',      value: svc.steps.length > 0 ? svc.steps.length : '—' },
                  ].map(stat => (
                    <div key={stat.label} style={{
                      background: 'var(--surface-low)', borderRadius: 12, padding: '10px 12px',
                    }}>
                      <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600, marginBottom: 2 }}>
                        {stat.label}
                      </div>
                      <div className="font-display" style={{ fontWeight: 800, fontSize: 18, color: 'var(--dark)' }}>
                        {stat.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Options count */}
                {svc.steps.length > 0 && (
                  <div style={{
                    background: 'var(--surface-low)', borderRadius: 12,
                    padding: '10px 14px', marginBottom: 16,
                    display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <Eye size={14} color="var(--muted)" />
                    <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 500 }}>
                      {svc.steps.reduce((acc, s) => acc + (s.options?.length ?? 0), 0)} total options across {svc.steps.length} steps
                    </span>
                  </div>
                )}

                {/* Not configured warning */}
                {!configured && (
                  <div style={{
                    background: 'var(--warning-soft)',
                    borderRadius: 12, padding: '10px 14px', marginBottom: 16,
                    fontSize: 12, color: 'var(--warning)', fontWeight: 600,
                  }}>
                    {svc.steps.length === 0
                      ? '⚠ No steps configured — add at least one step before going live.'
                      : '⚠ Missing pricing or commission — fill in before enabling.'
                    }
                  </div>
                )}

                {/* Edit button */}
                <Link href={`/dashboard/services/${svc.id}`} style={{ textDecoration: 'none' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '13px', borderRadius: 14,
                    background: 'var(--surface-low)',
                    color: 'var(--dark)', fontWeight: 700, fontSize: 14,
                    cursor: 'pointer', transition: 'background 0.15s',
                  }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-mid)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'var(--surface-low)')}
                  >
                    <PencilSimple size={15} color="var(--muted)" />
                    Configure steps & pricing
                    <ArrowRight size={14} color="var(--muted)" />
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

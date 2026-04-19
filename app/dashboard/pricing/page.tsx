"use client";

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { CurrencyCircleDollar, FloppyDisk, Info } from '@phosphor-icons/react';

interface PricingConfig {
  platformFeePercent: number; // % of customerPays that goes to Skoropo
  callOutFeeBase:     number; // flat call-out fee in rands
  laundryBasePrice:   number;
  barberBasePrice:    number;
  carWashBasePrice:   number;
  cleaningBasePrice:  number;
  plumbingBasePrice:  number;
  electricalBasePrice: number;
}

const DEFAULTS: PricingConfig = {
  platformFeePercent:  20,
  callOutFeeBase:      25,
  laundryBasePrice:    80,
  barberBasePrice:     60,
  carWashBasePrice:    100,
  cleaningBasePrice:   150,
  plumbingBasePrice:   200,
  electricalBasePrice: 200,
};

function NumInput({
  label, value, onChange, prefix = '', suffix = '',
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  hint?: string;
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {label}
      </label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
        {prefix && (
          <div style={{ padding: '12px 14px', background: 'var(--surface)', border: '1.5px solid var(--border)', borderRight: 'none', borderRadius: '12px 0 0 12px', fontSize: 14, fontWeight: 700, color: 'var(--muted)' }}>
            {prefix}
          </div>
        )}
        <input
          type="number"
          value={value}
          onChange={e => onChange(parseFloat(e.target.value) || 0)}
          style={{
            padding: '12px 16px',
            border: '1.5px solid var(--border)',
            borderRadius: prefix ? '0' : suffix ? '12px 0 0 12px' : 12,
            fontSize: 15, fontWeight: 700, color: 'var(--dark)',
            background: 'white', outline: 'none', width: 120,
          }}
        />
        {suffix && (
          <div style={{ padding: '12px 14px', background: 'var(--surface)', border: '1.5px solid var(--border)', borderLeft: 'none', borderRadius: '0 12px 12px 0', fontSize: 14, fontWeight: 700, color: 'var(--muted)' }}>
            {suffix}
          </div>
        )}
      </div>
      {hint && <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--muted)' }}>{hint}</p>}
    </div>
  );
}

export default function PricingPage() {
  const [config,  setConfig]  = useState<PricingConfig>(DEFAULTS);
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSnapshot(doc(db, 'config', 'pricing'), snap => {
      if (snap.exists()) setConfig({ ...DEFAULTS, ...snap.data() as PricingConfig });
      setLoading(false);
    });
  }, []);

  const field = (key: keyof PricingConfig) => (v: number) =>
    setConfig(c => ({ ...c, [key]: v }));

  const save = async () => {
    setSaving(true);
    try {
      await setDoc(doc(db, 'config', 'pricing'), config, { merge: true });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      alert('Failed to save: ' + e);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{ padding: '36px 40px', color: 'var(--muted)' }}>Loading pricing…</div>;

  return (
    <div style={{ padding: '36px 40px', maxWidth: 860 }}>

      {/* Header */}
      <div style={{ marginBottom: 32, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 className="font-display" style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--dark)', marginBottom: 6 }}>
            Pricing
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 14 }}>
            Global fee rates and per-service base prices. Changes apply to new bookings immediately.
          </p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '12px 24px', borderRadius: 14, border: 'none',
            background: saved ? 'var(--success)' : 'var(--orange)',
            color: 'white', fontWeight: 800, fontSize: 14, cursor: 'pointer',
            boxShadow: '0 4px 16px rgba(247,118,34,0.3)',
            opacity: saving ? 0.7 : 1,
          }}
        >
          <FloppyDisk size={17} weight="bold" />
          {saved ? 'Saved!' : saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      {/* Info banner */}
      <div style={{
        display: 'flex', gap: 12, padding: '14px 18px',
        background: 'var(--info-soft)', borderRadius: 16,
        border: '1px solid rgba(59,130,246,0.2)', marginBottom: 32,
      }}>
        <Info size={18} color="var(--info)" style={{ flexShrink: 0, marginTop: 1 }} />
        <p style={{ margin: 0, fontSize: 13, color: 'var(--dark)', lineHeight: 1.5 }}>
          The <strong>platform fee %</strong> is deducted from each transaction and kept by Skoropo via Paystack's split payment feature.
          Provider earns = customerPays − platformFee − callOutFee.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>

        {/* Platform fees */}
        <div style={{ background: 'white', borderRadius: 24, padding: 28, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
            <div style={{ background: 'var(--orange-soft)', borderRadius: 10, padding: 8 }}>
              <CurrencyCircleDollar size={18} color="var(--orange)" weight="fill" />
            </div>
            <h2 className="font-display" style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'var(--dark)' }}>
              Platform fees
            </h2>
          </div>

          <NumInput
            label="Platform fee"
            value={config.platformFeePercent}
            onChange={field('platformFeePercent')}
            suffix="%"
            hint="% of customer total kept by Skoropo (e.g. 20 = 20%)"
          />
          <NumInput
            label="Call-out fee"
            value={config.callOutFeeBase}
            onChange={field('callOutFeeBase')}
            prefix="R"
            hint="Flat fee added to every booking"
          />

          {/* Live preview */}
          <div style={{ marginTop: 8, padding: 16, background: 'var(--surface-base)', borderRadius: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Example — R200 service
            </div>
            {(() => {
              const service = 200;
              const callOut = config.callOutFeeBase;
              const total   = service + callOut;
              const fee     = Math.round(total * config.platformFeePercent / 100 * 100) / 100;
              const earns   = Math.round((total - fee) * 100) / 100;
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  {[
                    { label: 'Customer pays', value: `R ${total.toFixed(2)}`, bold: false },
                    { label: 'Skoropo fee',   value: `R ${fee.toFixed(2)}`,   bold: false },
                    { label: 'Provider earns', value: `R ${earns.toFixed(2)}`, bold: true },
                  ].map(row => (
                    <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--muted)' }}>{row.label}</span>
                      <span style={{ fontWeight: row.bold ? 800 : 600, color: row.bold ? 'var(--success)' : 'var(--dark)' }}>
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Per-service base prices */}
        <div style={{ background: 'white', borderRadius: 24, padding: 28, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
          <div style={{ marginBottom: 24 }}>
            <h2 className="font-display" style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 800, color: 'var(--dark)' }}>
              Base prices
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>Starting price for each service type</p>
          </div>

          {([
            ['laundryBasePrice',     'Laundry'],
            ['barberBasePrice',      'Barber'],
            ['carWashBasePrice',     'Car wash'],
            ['cleaningBasePrice',    'Cleaning'],
            ['plumbingBasePrice',    'Plumbing'],
            ['electricalBasePrice',  'Electrical'],
          ] as [keyof PricingConfig, string][]).map(([k, label]) => (
            <NumInput
              key={k}
              label={label}
              value={config[k] as number}
              onChange={field(k)}
              prefix="R"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

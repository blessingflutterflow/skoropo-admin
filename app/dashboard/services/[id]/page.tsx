'use client';
import { use, useEffect, useState } from 'react';
import { doc, onSnapshot, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Service, ServiceStep, ServiceOption } from '../page';
import {
  ArrowLeft, Plus, Trash, FloppyDisk,
  DotsSixVertical, ToggleLeft, ToggleRight,
  CheckSquare, RadioButton, Calendar, SlidersHorizontal,
} from '@phosphor-icons/react';
import Link from 'next/link';

// ── Step type labels ─────────────────────────────────────────
const STEP_TYPES = [
  { value: 'single_select', label: 'Single select', icon: RadioButton, desc: 'User picks one option' },
  { value: 'multi_select',  label: 'Multi select',  icon: CheckSquare,  desc: 'User picks many options' },
  { value: 'toggle',        label: 'Toggle add-on', icon: ToggleLeft,   desc: 'On/off add-on with price' },
  { value: 'schedule',      label: 'Schedule',      icon: Calendar,     desc: 'Date/time picker' },
] as const;

function uid() { return Math.random().toString(36).slice(2, 9); }

// ── Option editor ─────────────────────────────────────────────
function OptionRow({
  opt, onUpdate, onDelete,
}: {
  opt: ServiceOption;
  onUpdate: (o: ServiceOption) => void;
  onDelete: () => void;
}) {
  const inp: React.CSSProperties = {
    padding: '8px 12px', borderRadius: 10, border: 'none',
    background: 'var(--surface-low)', fontSize: 13,
    color: 'var(--dark)', fontFamily: 'Manrope, sans-serif',
    outline: 'none', width: '100%',
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px 36px', gap: 8, alignItems: 'center' }}>
      <input value={opt.label} onChange={e => onUpdate({ ...opt, label: e.target.value })}
        placeholder="Option label" style={inp} />
      <input value={opt.description ?? ''} onChange={e => onUpdate({ ...opt, description: e.target.value })}
        placeholder="Description (optional)" style={inp} />
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)', fontSize: 13 }}>R</span>
        <input value={opt.price} type="number" min="0"
          onChange={e => onUpdate({ ...opt, price: parseFloat(e.target.value) || 0 })}
          style={{ ...inp, paddingLeft: 22 }} />
      </div>
      <button onClick={onDelete} style={{
        background: 'var(--error-soft)', border: 'none', borderRadius: 8,
        width: 34, height: 34, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Trash size={14} color="var(--error)" />
      </button>
    </div>
  );
}

// ── Step editor ───────────────────────────────────────────────
function StepEditor({
  step, index, total,
  onUpdate, onDelete,
}: {
  step:     ServiceStep;
  index:    number;
  total:    number;
  onUpdate: (s: ServiceStep) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(index === 0);

  function addOption() {
    onUpdate({
      ...step,
      options: [...(step.options ?? []), { id: uid(), label: '', price: 0 }],
    });
  }

  function updateOption(i: number, o: ServiceOption) {
    const opts = [...(step.options ?? [])];
    opts[i] = o;
    onUpdate({ ...step, options: opts });
  }

  function deleteOption(i: number) {
    const opts = [...(step.options ?? [])];
    opts.splice(i, 1);
    onUpdate({ ...step, options: opts });
  }

  const typeInfo = STEP_TYPES.find(t => t.value === step.type);

  return (
    <div style={{
      background: 'var(--surface-low)', borderRadius: 20,
      overflow: 'hidden', border: open ? '1.5px solid rgba(247,118,34,0.2)' : '1.5px solid transparent',
      transition: 'border-color 0.2s',
    }}>
      {/* Step header */}
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '16px 20px', cursor: 'pointer',
          background: open ? 'white' : 'transparent',
        }}
        onClick={() => setOpen(o => !o)}
      >
        <DotsSixVertical size={16} color="var(--subtle)" style={{ cursor: 'grab' }} />
        <div style={{
          width: 28, height: 28, borderRadius: 8,
          background: 'var(--orange-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 800, color: 'var(--orange)',
          flexShrink: 0,
        }}>
          {index + 1}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 14 }}>
            {step.title || `Step ${index + 1}`}
          </div>
          <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 1 }}>
            {typeInfo?.label} · {step.options?.length ?? 0} options
            {!step.required && ' · optional'}
          </div>
        </div>
        <button onClick={e => { e.stopPropagation(); onDelete(); }} style={{
          background: 'var(--error-soft)', border: 'none', borderRadius: 8,
          width: 30, height: 30, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Trash size={13} color="var(--error)" />
        </button>
      </div>

      {/* Step body */}
      {open && (
        <div style={{ padding: '0 20px 20px', background: 'white' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
            {/* Title */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
                Step title
              </label>
              <input
                value={step.title}
                onChange={e => onUpdate({ ...step, title: e.target.value })}
                placeholder="e.g. How much laundry?"
                style={{
                  width: '100%', padding: '10px 14px', borderRadius: 12, border: 'none',
                  background: 'var(--surface-low)', fontSize: 13, color: 'var(--dark)',
                  fontFamily: 'Manrope, sans-serif', outline: 'none',
                }}
              />
            </div>

            {/* Type */}
            <div>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
                Type
              </label>
              <select
                value={step.type}
                onChange={e => onUpdate({ ...step, type: e.target.value as ServiceStep['type'] })}
                style={{
                  width: '100%', padding: '10px 14px', borderRadius: 12, border: 'none',
                  background: 'var(--surface-low)', fontSize: 13, color: 'var(--dark)',
                  fontFamily: 'Manrope, sans-serif', outline: 'none', cursor: 'pointer',
                }}
              >
                {STEP_TYPES.map(t => (
                  <option key={t.value} value={t.value}>{t.label} — {t.desc}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Required toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <button onClick={() => onUpdate({ ...step, required: !step.required })} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}>
              {step.required
                ? <ToggleRight size={28} color="var(--orange)" weight="fill" />
                : <ToggleLeft  size={28} color="var(--muted)" />
              }
            </button>
            <span style={{ fontSize: 13, color: 'var(--dark)', fontWeight: 600 }}>
              Required step
            </span>
            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
              {step.required ? 'Customer must complete this step' : 'Customer can skip this step'}
            </span>
          </div>

          {/* Toggle price (toggle type only) */}
          {step.type === 'toggle' && (
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
                Add-on price (R)
              </label>
              <input
                type="number" min="0"
                value={step.price ?? 0}
                onChange={e => onUpdate({ ...step, price: parseFloat(e.target.value) || 0 })}
                style={{
                  width: 140, padding: '10px 14px', borderRadius: 12, border: 'none',
                  background: 'var(--surface-low)', fontSize: 13, color: 'var(--dark)',
                  fontFamily: 'Manrope, sans-serif', outline: 'none',
                }}
              />
            </div>
          )}

          {/* Options (for select types) */}
          {(step.type === 'single_select' || step.type === 'multi_select') && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 90px 36px', gap: 8, marginBottom: 8 }}>
                {['Label', 'Description', 'Price', ''].map(h => (
                  <div key={h} style={{ fontSize: 10, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</div>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(step.options ?? []).map((opt, i) => (
                  <OptionRow
                    key={opt.id}
                    opt={opt}
                    onUpdate={o => updateOption(i, o)}
                    onDelete={() => deleteOption(i)}
                  />
                ))}
              </div>
              <button onClick={addOption} style={{
                marginTop: 10, display: 'flex', alignItems: 'center', gap: 6,
                background: 'var(--orange-soft)', border: 'none', borderRadius: 10,
                padding: '8px 14px', color: 'var(--orange)', fontWeight: 700,
                fontSize: 13, cursor: 'pointer', fontFamily: 'Manrope, sans-serif',
              }}>
                <Plus size={13} /> Add option
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Detail page ───────────────────────────────────────────────
export default function ServiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [service, setService] = useState<Service | null>(null);
  const [steps,   setSteps]   = useState<ServiceStep[]>([]);
  const [basic,   setBasic]   = useState({ name: '', commissionRate: '', callOutFee: '' });
  const [saving,  setSaving]  = useState(false);
  const [saved,   setSaved]   = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'services', id), snap => {
      if (!snap.exists()) return;
      const data = { id: snap.id, ...snap.data() } as Service;
      setService(data);
      setSteps(data.steps ?? []);
      setBasic({
        name:           data.name,
        commissionRate: data.commissionRate !== null ? String(Math.round((data.commissionRate ?? 0) * 100)) : '',
        callOutFee:     data.callOutFee !== null ? String(data.callOutFee) : '',
      });
    });
    return unsub;
  }, [id]);

  function addStep() {
    setSteps(s => [...s, {
      id:       uid(),
      title:    '',
      type:     'single_select',
      required: true,
      options:  [],
    }]);
  }

  function updateStep(index: number, step: ServiceStep) {
    setSteps(s => { const n = [...s]; n[index] = step; return n; });
  }

  function deleteStep(index: number) {
    setSteps(s => s.filter((_, i) => i !== index));
  }

  async function save() {
    if (!service) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'services', id), {
        name:           basic.name.trim(),
        commissionRate: basic.commissionRate ? parseFloat(basic.commissionRate) / 100 : null,
        callOutFee:     basic.callOutFee ? parseFloat(basic.callOutFee) : null,
        steps,
        updatedAt:      serverTimestamp(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) { console.error(e); }
    setSaving(false);
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px', borderRadius: 14, border: 'none',
    background: 'var(--surface-low)', fontSize: 14, color: 'var(--dark)',
    fontFamily: 'Manrope, sans-serif', outline: 'none',
  };

  if (!service) {
    return <div style={{ padding: 40, color: 'var(--muted)' }}>Loading…</div>;
  }

  return (
    <div style={{ padding: '36px 40px', maxWidth: 860 }}>

      {/* Back + header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 32 }}>
        <Link href="/dashboard/services" style={{ textDecoration: 'none' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: 'var(--surface-low)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}>
            <ArrowLeft size={18} color="var(--dark)" />
          </div>
        </Link>
        <div style={{ flex: 1 }}>
          <h1 className="font-display" style={{
            fontSize: 26, fontWeight: 800, color: 'var(--dark)',
            letterSpacing: '-0.02em', marginBottom: 2,
          }}>
            {service.name}
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            Configure steps, options, and pricing. Save when ready.
          </p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="grad-orange font-display"
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '12px 24px', borderRadius: 16, border: 'none',
            color: 'white', fontSize: 14, fontWeight: 800,
            cursor: saving ? 'wait' : 'pointer',
            boxShadow: '0 4px 16px rgba(247,118,34,0.3)',
            opacity: saving ? 0.7 : 1,
            background: saved ? 'var(--success)' : undefined,
          }}
        >
          <FloppyDisk size={16} />
          {saving ? 'Saving…' : saved ? 'Saved!' : 'Save changes'}
        </button>
      </div>

      {/* Basic settings */}
      <div style={{
        background: 'white', borderRadius: 24,
        padding: '24px', marginBottom: 20,
        boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
          <SlidersHorizontal size={16} color="var(--orange)" weight="bold" />
          <span style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 15 }}>Basic settings</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 130px 130px', gap: 12 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
              Service name
            </label>
            <input value={basic.name} onChange={e => setBasic(b => ({ ...b, name: e.target.value }))}
              style={inputStyle} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
              Commission %
            </label>
            <input value={basic.commissionRate} type="number" min="0" max="100"
              onChange={e => setBasic(b => ({ ...b, commissionRate: e.target.value }))}
              placeholder="e.g. 20" style={inputStyle} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'block', marginBottom: 6 }}>
              Call-out fee (R)
            </label>
            <input value={basic.callOutFee} type="number" min="0"
              onChange={e => setBasic(b => ({ ...b, callOutFee: e.target.value }))}
              placeholder="e.g. 30" style={inputStyle} />
          </div>
        </div>
      </div>

      {/* Steps */}
      <div style={{
        background: 'white', borderRadius: 24,
        padding: '24px',
        boxShadow: '0 2px 16px rgba(0,0,0,0.04)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <RadioButton size={16} color="var(--orange)" weight="bold" />
            <span style={{ fontWeight: 700, color: 'var(--dark)', fontSize: 15 }}>
              Order steps ({steps.length})
            </span>
          </div>
          <button onClick={addStep} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            background: 'var(--orange-soft)', border: 'none', borderRadius: 10,
            padding: '8px 16px', color: 'var(--orange)', fontWeight: 700,
            fontSize: 13, cursor: 'pointer', fontFamily: 'Manrope, sans-serif',
          }}>
            <Plus size={13} /> Add step
          </button>
        </div>

        {steps.length === 0 ? (
          <div style={{
            textAlign: 'center', padding: '40px 20px',
            background: 'var(--surface-low)', borderRadius: 16,
          }}>
            <RadioButton size={36} color="var(--surface-high)" style={{ margin: '0 auto 12px' }} />
            <div className="font-display" style={{ fontSize: 16, fontWeight: 700, color: 'var(--dark)', marginBottom: 6 }}>
              No steps yet
            </div>
            <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 16 }}>
              Add steps to define the order flow. Each step = one screen for the customer.
            </p>
            <button onClick={addStep} style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'var(--orange-soft)', border: 'none', borderRadius: 10,
              padding: '10px 20px', color: 'var(--orange)', fontWeight: 700,
              fontSize: 13, cursor: 'pointer', fontFamily: 'Manrope, sans-serif',
            }}>
              <Plus size={14} /> Add first step
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {steps.map((step, i) => (
              <StepEditor
                key={step.id}
                step={step}
                index={i}
                total={steps.length}
                onUpdate={s => updateStep(i, s)}
                onDelete={() => deleteStep(i)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

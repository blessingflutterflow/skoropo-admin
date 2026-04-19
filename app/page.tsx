'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Lightning } from '@phosphor-icons/react';

export default function LoginPage() {
  const { user, loading, error, signIn } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading, router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form  = e.currentTarget;
    const email = (form.elements.namedItem('email') as HTMLInputElement).value;
    const pass  = (form.elements.namedItem('password') as HTMLInputElement).value;
    await signIn(email, pass);
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--sidebar-bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      position: 'relative',
      overflow: 'hidden',
    }}>

      {/* Background glow orbs */}
      <div style={{
        position: 'absolute', top: -120, left: -120,
        width: 400, height: 400, borderRadius: '50%',
        background: 'rgba(247,118,34,0.12)',
        filter: 'blur(80px)', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', bottom: -80, right: -80,
        width: 320, height: 320, borderRadius: '50%',
        background: 'rgba(247,118,34,0.07)',
        filter: 'blur(60px)', pointerEvents: 'none',
      }} />

      {/* Card */}
      <div className="animate-fade-up" style={{
        background: 'rgba(255,255,255,0.05)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 32,
        padding: '48px 40px',
        width: '100%',
        maxWidth: 420,
        backdropFilter: 'blur(20px)',
      }}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 36 }}>
          <div className="grad-orange" style={{
            width: 44, height: 44, borderRadius: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(247,118,34,0.35)',
          }}>
            <Lightning size={22} color="white" weight="bold" />
          </div>
          <div>
            <div className="font-display" style={{
              color: 'white', fontWeight: 800, fontSize: 18, lineHeight: 1,
            }}>&apos;Skoropo</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 2, fontWeight: 500 }}>
              Admin Portal
            </div>
          </div>
        </div>

        {/* Heading */}
        <h1 className="font-display" style={{
          color: 'white', fontSize: 28, fontWeight: 800,
          letterSpacing: '-0.02em', marginBottom: 6,
        }}>
          Welcome back
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.45)', fontSize: 14, marginBottom: 32 }}>
          Sign in to manage the platform
        </p>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: 600, marginBottom: 8, display: 'block' }}>
              EMAIL
            </label>
            <input
              name="email"
              type="email"
              required
              placeholder="admin@skoropo.co.za"
              style={{
                width: '100%', padding: '14px 18px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 16, color: 'white', fontSize: 14,
                outline: 'none', fontFamily: 'Manrope, sans-serif',
              }}
            />
          </div>

          <div>
            <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, fontWeight: 600, marginBottom: 8, display: 'block' }}>
              PASSWORD
            </label>
            <input
              name="password"
              type="password"
              required
              placeholder="••••••••"
              style={{
                width: '100%', padding: '14px 18px',
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 16, color: 'white', fontSize: 14,
                outline: 'none', fontFamily: 'Manrope, sans-serif',
              }}
            />
          </div>

          {/* Error */}
          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 12, padding: '11px 14px',
              color: '#fca5a5', fontSize: 13, fontWeight: 500,
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="grad-orange font-display"
            style={{
              width: '100%', padding: '16px',
              border: 'none', borderRadius: 20,
              color: 'white', fontSize: 15, fontWeight: 800,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
              marginTop: 6,
              boxShadow: '0 8px 24px rgba(247,118,34,0.35)',
              transition: 'opacity 0.2s, transform 0.1s',
            }}
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}

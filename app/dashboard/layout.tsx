'use client';
import { useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import {
  Lightning, Users, Briefcase, ListChecks,
  SignOut, CurrencyCircleDollar, ChartBar,
  CircleNotch, MapPin, CreditCard, Wallet, IdentificationCard,
} from '@phosphor-icons/react';

const NAV = [
  { href: '/dashboard',           icon: ChartBar,             label: 'Overview'  },
  { href: '/dashboard/users',     icon: Users,                label: 'Users'     },
  { href: '/dashboard/services',  icon: Briefcase,            label: 'Services'  },
  { href: '/dashboard/orders',    icon: ListChecks,           label: 'Orders'    },
  { href: '/dashboard/verification', icon: IdentificationCard, label: 'Verification' },
  { href: '/dashboard/payments',  icon: CreditCard,           label: 'Payments'  },
  { href: '/dashboard/payouts',   icon: Wallet,               label: 'Payouts'   },
  { href: '/dashboard/pricing',   icon: CurrencyCircleDollar, label: 'Pricing'   },
  { href: '/dashboard/map',       icon: MapPin,               label: 'Live Map'  },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading, logOut } = useAuth();
  const router   = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [user, loading, router]);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: 'var(--surface-base)',
      }}>
        <CircleNotch size={36} color="var(--orange)" className="animate-spin-slow" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--surface-base)' }}>

      {/* ── Sidebar ─────────────────────────────── */}
      <aside style={{
        width: 'var(--sidebar-width)',
        background: 'var(--sidebar-bg)',
        display: 'flex', flexDirection: 'column',
        position: 'fixed', top: 0, left: 0, bottom: 0,
        zIndex: 40,
      }}>
        {/* Logo */}
        <div style={{ padding: '28px 24px 20px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="grad-orange" style={{
              width: 38, height: 38, borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 16px rgba(247,118,34,0.3)',
            }}>
              <Lightning size={18} color="white" weight="bold" />
            </div>
            <div>
              <div className="font-display" style={{ color: 'white', fontWeight: 800, fontSize: 16 }}>
                &apos;Skoropo
              </div>
              <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 10, fontWeight: 500 }}>
                Admin Portal
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {NAV.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link key={href} href={href} style={{ textDecoration: 'none' }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '11px 14px', borderRadius: 14,
                  background: active ? 'rgba(247,118,34,0.12)' : 'transparent',
                  transition: 'background 0.15s',
                  cursor: 'pointer',
                }}>
                  <Icon
                    size={19}
                    weight={active ? 'fill' : 'regular'}
                    color={active ? 'var(--orange)' : 'rgba(255,255,255,0.35)'}
                  />
                  <span className="font-body" style={{
                    color: active ? 'white' : 'rgba(255,255,255,0.35)',
                    fontWeight: active ? 700 : 500,
                    fontSize: 14,
                  }}>
                    {label}
                  </span>
                  {active && (
                    <div style={{
                      marginLeft: 'auto', width: 6, height: 6,
                      borderRadius: '50%', background: 'var(--orange)',
                    }} />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User + sign out */}
        <div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 14px', borderRadius: 14,
            background: 'rgba(255,255,255,0.04)',
          }}>
            <div className="grad-orange" style={{
              width: 34, height: 34, borderRadius: 10, flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span className="font-display" style={{ color: 'white', fontWeight: 800, fontSize: 13 }}>
                {user.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: 'white', fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 11 }}>Admin</div>
            </div>
            <button
              onClick={logOut}
              title="Sign out"
              style={{
                background: 'none', border: 'none',
                cursor: 'pointer', padding: 4,
                display: 'flex', alignItems: 'center',
              }}
            >
              <SignOut size={17} color="rgba(255,255,255,0.35)" />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main content ─────────────────────── */}
      <main style={{
        marginLeft: 'var(--sidebar-width)',
        flex: 1, minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
      }}>
        {children}
      </main>
    </div>
  );
}

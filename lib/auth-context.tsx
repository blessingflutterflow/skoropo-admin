'use client';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

interface AdminUser {
  uid:   string;
  email: string;
  name:  string;
  role:  string;
}

interface AuthCtx {
  user:      AdminUser | null;
  loading:   boolean;
  error:     string | null;
  signIn:    (email: string, password: string) => Promise<void>;
  logOut:    () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fireUser: User | null) => {
      if (!fireUser) { setUser(null); setLoading(false); return; }

      try {
        const snap = await getDoc(doc(db, 'users', fireUser.uid));
        const data = snap.data();

        if (!data || data.role !== 'admin') {
          // Not an admin — sign them out immediately
          await signOut(auth);
          setUser(null);
          setError('Access denied. This portal is for admins only.');
        } else {
          setUser({
            uid:   fireUser.uid,
            email: fireUser.email ?? '',
            name:  data.name ?? 'Admin',
            role:  data.role,
          });
          setError(null);
        }
      } catch {
        setUser(null);
        setError('Failed to verify admin access. Try again.');
      }

      setLoading(false);
    });

    return unsub;
  }, []);

  async function signIn(email: string, password: string) {
    setError(null);
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged handles the rest
    } catch (e: unknown) {
      const code = (e as { code?: string }).code ?? '';
      const msgs: Record<string, string> = {
        'auth/user-not-found':    'No account found with that email.',
        'auth/wrong-password':    'Incorrect password.',
        'auth/invalid-credential':'Email or password is incorrect.',
        'auth/invalid-email':     'Please enter a valid email address.',
        'auth/too-many-requests': 'Too many attempts. Please wait.',
      };
      setError(msgs[code] ?? 'Something went wrong. Please try again.');
      setLoading(false);
    }
  }

  async function logOut() {
    await signOut(auth);
    setUser(null);
  }

  return <Ctx.Provider value={{ user, loading, error, signIn, logOut }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

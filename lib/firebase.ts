import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

/**
 * SETUP CHECKLIST (do once in Firebase Console):
 * 1. Authentication → Sign-in methods → Enable "Email/Password"
 * 2. Realtime Database → Create database → Start in test mode (then tighten rules)
 *    The databaseURL below must match exactly what Firebase shows under RTDB settings.
 * 3. Firestore → deploy the updated firestore.rules from the skoropo Flutter project
 * 4. Create your admin user:
 *    - Firebase Console → Authentication → Add user (email + password)
 *    - Firestore → users collection → create doc with same UID:
 *      { name: "Admin", email: "...", role: "admin", isVerified: true }
 */

const firebaseConfig = {
  apiKey:            'AIzaSyD17QofEQpp1Gj8FlR1_ToboIZAQtW5Lto',
  authDomain:        'skoropo.firebaseapp.com',
  databaseURL:       'https://skoropo-default-rtdb.firebaseio.com', // ← must match Firebase Console
  projectId:         'skoropo',
  storageBucket:     'skoropo.firebasestorage.app',
  messagingSenderId: '808484903553',
  appId:             '1:808484903553:web:2fa5b89e1b2e4d0e15cb80',
  measurementId:     'G-WYMDDHSHP3',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db   = getFirestore(app);

// RTDB is used for real-time verification status.
// If you see "Firebase error" for RTDB, ensure Realtime Database is enabled
// in Firebase Console and the databaseURL above is correct.
export const rtdb = getDatabase(app);

// Firebase Web SDK Setup for VictorADS
// Public Web SDK identifiers read from NEXT_PUBLIC_FIREBASE_* env vars when present,
// with safe project defaults so static deployments (Vercel / Capacitor) work out of the box.
// All private secrets live exclusively in Firebase Functions Secrets / server env;
// data & financial security is enforced server-side by Cloud Functions and firestore.rules.
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getAnalytics, isSupported } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyDPeCIMJKn9j4yE31RyqvfNlbHydsvCAZc',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'victorads-45cdf.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'victorads-45cdf',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'victorads-45cdf.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '257348761396',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:257348761396:web:d7ee65f373eaaa38fcd761',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-VHE5V0VJRB'
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app = null;
let auth = null;
let googleProvider = null;
let db = null;
let functions = null;
let analytics = null;

if (isFirebaseConfigured) {
  app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  db = getFirestore(app);
  functions = getFunctions(app);

  if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
    isSupported()
      .then((supported) => {
        if (supported && app) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => {});
  }
}

export { app, auth, googleProvider, db, functions, analytics };

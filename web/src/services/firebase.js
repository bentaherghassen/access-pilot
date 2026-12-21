import { initializeApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, logEvent } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getMessaging, isSupported as isMessagingSupported } from 'firebase/messaging';

function readEnv(key) {
  const value = import.meta.env[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

const firebaseEnabled = readEnv('VITE_FIREBASE_ENABLED')?.toLowerCase() === 'true';

const firebaseConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY'),
  authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: readEnv('VITE_FIREBASE_APP_ID'),
  measurementId: readEnv('VITE_FIREBASE_MEASUREMENT_ID'),
};

const hasRequiredConfig = Boolean(
  firebaseEnabled &&
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.messagingSenderId &&
    firebaseConfig.appId
);

let firebaseApp = null;
let firebaseAuth = null;
let analyticsPromise = null;
let messagingPromise = null;

if (hasRequiredConfig) {
  firebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  analyticsPromise = isAnalyticsSupported()
    .then((ok) => (ok ? getAnalytics(firebaseApp) : null))
    .catch(() => null);
  messagingPromise = isMessagingSupported()
    .then((ok) => (ok ? getMessaging(firebaseApp) : null))
    .catch(() => null);
}

export function isFirebaseConfigured() {
  return hasRequiredConfig;
}

export function getFirebaseApp() {
  return firebaseApp;
}

export function getFirebaseAuth() {
  return firebaseAuth;
}

export async function getFirebaseAnalytics() {
  return analyticsPromise ? analyticsPromise : null;
}

export async function getFirebaseMessaging() {
  return messagingPromise ? messagingPromise : null;
}

export async function logFirebaseEvent(eventName, params = {}) {
  const analytics = await getFirebaseAnalytics();
  if (analytics) {
    logEvent(analytics, eventName, params);
  }
}

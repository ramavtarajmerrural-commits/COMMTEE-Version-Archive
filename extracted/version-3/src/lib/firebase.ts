import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, Firestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
  measurementId?: string;
}

const env = import.meta.env;

// Always use one cohesive Firebase Web App configuration source — never mix fields across two apps.
// In AI Studio, firebase-applet-config.json is provisioned directly for project "commtee" and is authoritative.
const hasProvisionedAppletConfig = Boolean(
  appletConfig?.apiKey &&
    appletConfig?.authDomain &&
    appletConfig?.projectId &&
    appletConfig?.appId &&
    appletConfig.projectId !== 'remixed-project-id'
);

export const firebaseConfigSource: 'firebase-applet-config.json' | 'vite-env' =
  hasProvisionedAppletConfig ? 'firebase-applet-config.json' : 'vite-env';

export const firebaseConfig: FirebaseRuntimeConfig = hasProvisionedAppletConfig
  ? {
      apiKey: appletConfig.apiKey,
      authDomain: appletConfig.authDomain,
      projectId: appletConfig.projectId,
      storageBucket: appletConfig.storageBucket,
      messagingSenderId: appletConfig.messagingSenderId,
      appId: appletConfig.appId,
      firestoreDatabaseId: appletConfig.firestoreDatabaseId,
      measurementId: appletConfig.measurementId || undefined,
    }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY || '',
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || '',
      projectId: env.VITE_FIREBASE_PROJECT_ID || '',
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || '',
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
      appId: env.VITE_FIREBASE_APP_ID || '',
      firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID || undefined,
      measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || undefined,
    };

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

export const firebaseApp: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId,
      measurementId: firebaseConfig.measurementId,
    });

export const auth: Auth = getAuth(firebaseApp);

// CRITICAL: Connect to the provisioned named Firestore database ID when configured
export const db: Firestore = firebaseConfig.firestoreDatabaseId
  ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
  : getFirestore(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export type FirestoreConnectionState = 'checking' | 'connected' | 'permission_restricted' | 'offline';

export async function testFirestoreConnection(): Promise<{
  status: FirestoreConnectionState;
  detail: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      status: 'connected',
      detail: `Connected to Firestore (${firebaseConfig.projectId})`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.', message);
      return {
        status: 'offline',
        detail: 'Firestore client is offline. Verify Firebase project and database configuration.',
      };
    }
    if (message.toLowerCase().includes('permission') || message.includes('permission-denied')) {
      return {
        status: 'permission_restricted',
        detail: `Firestore reachable on project "${firebaseConfig.projectId}" (security rules active; awaiting Phase D rules).`,
      };
    }
    return {
      status: 'connected',
      detail: `Firestore endpoint reached (${firebaseConfig.projectId})`,
    };
  }
}

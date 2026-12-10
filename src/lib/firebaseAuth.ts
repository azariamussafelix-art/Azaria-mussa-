import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.email');
googleProvider.addScope('https://www.googleapis.com/auth/userinfo.profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory OAuth token cache (never persisted to localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export function getCachedGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function initGoogleAuth(onUserChange?: (user: User | null) => void): () => void {
  return onAuthStateChanged(firebaseAuth, (user) => {
    if (!user) {
      cachedAccessToken = null;
    }
    if (onUserChange) {
      onUserChange(user);
    }
  });
}

export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  user: User;
}> {
  try {
    const result = await signInWithPopup(firebaseAuth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    const idToken = await result.user.getIdToken(true);
    return {
      idToken,
      user: result.user,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (code === 'auth/popup-blocked') {
      throw new Error(
        'Pop-up blocked by your browser. Please allow pop-ups for this site on Web/Android and try again.'
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in was cancelled before completing.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'This domain is not yet authorized in Firebase Auth. Please use email/password or authorize this preview domain.'
      );
    }
    throw err instanceof Error ? err : new Error('Google authentication failed');
  }
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore client signout errors if already signed out
  }
}

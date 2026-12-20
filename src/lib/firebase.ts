import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;
export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function subscribeAuthState(cb: (user: FirebaseUser | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

// Validation constants mirrored verbatim from firebase-blueprint.json
export const USER_PROFILE_LIMITS = {
  uidPattern: /^[a-zA-Z0-9_\-]+$/,
  displayNameMax: 60,
  emailMax: 160,
  photoUrlMax: 500,
} as const;

export async function signInWithGooglePopup(): Promise<{ user: FirebaseUser; idToken: string }> {
  const cred = await signInWithPopup(auth, googleProvider);
  const idToken = await cred.user.getIdToken(true);
  return { user: cred.user, idToken };
}

export async function firebaseSignOut(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out error if user had no active Firebase session
  }
}

/**
 * Syncs basic non-privileged profile details to Firestore `/users/{uid}`.
 * Role and points live exclusively on the backend and are never written here.
 */
export async function syncUserProfileToFirestore(fbUser: FirebaseUser): Promise<void> {
  if (!fbUser.email || !fbUser.emailVerified) return;
  if (!USER_PROFILE_LIMITS.uidPattern.test(fbUser.uid)) return;

  const displayName = (fbUser.displayName || fbUser.email.split('@')[0] || 'Member')
    .trim()
    .slice(0, USER_PROFILE_LIMITS.displayNameMax);
  const email = fbUser.email.trim().toLowerCase().slice(0, USER_PROFILE_LIMITS.emailMax);
  const rawPhoto = fbUser.photoURL && fbUser.photoURL.startsWith('https://')
    ? fbUser.photoURL.slice(0, USER_PROFILE_LIMITS.photoUrlMax)
    : '';

  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: fbUser.uid,
        displayName,
        email,
        photoUrl: rawPhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        photoUrl: rawPhoto,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    // Surface structured diagnostics cleanly without blocking verified backend session
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged by handleFirestoreError
    }
  }
}

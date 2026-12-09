import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

function getFirebaseAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }
  return initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export interface VerifiedGoogleIdentity {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

/**
 * Verifies a Firebase ID token issued after Google Sign-In on the client.
 * `verifyIdToken` uses Google's public JWKS keys and requires no elevated IAM roles.
 */
export async function verifyGoogleFirebaseIdToken(
  idToken: string,
): Promise<VerifiedGoogleIdentity> {
  const adminApp = getFirebaseAdminApp();
  const decoded: DecodedIdToken = await getAuth(adminApp).verifyIdToken(idToken);

  if (!decoded.email) {
    throw new Error('Your Google account did not return an email address.');
  }

  return {
    uid: decoded.uid,
    email: decoded.email.trim().toLowerCase(),
    name:
      (typeof decoded.name === 'string' && decoded.name.trim()) ||
      decoded.email.split('@')[0] ||
      'Student',
    emailVerified: Boolean(decoded.email_verified),
  };
}

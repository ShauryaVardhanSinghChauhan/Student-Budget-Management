import fs from 'node:fs';
import path from 'node:path';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

function resolveProjectId(): string | undefined {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  if (process.env.GOOGLE_CLOUD_PROJECT) return process.env.GOOGLE_CLOUD_PROJECT;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fall through to default application credentials / env
  }
  return undefined;
}

function getFirebaseAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }
  const projectId = resolveProjectId();
  return initializeApp(projectId ? { projectId } : undefined);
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

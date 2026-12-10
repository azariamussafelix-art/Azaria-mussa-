import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import { db, nowIso } from './db.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface FirebaseConfigFile {
  projectId?: string;
}

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebaseConfigFile;
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // ignore read/parse error
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certCache: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function fetchGoogleCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && Date.now() < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }
  const resp = await fetch(GOOGLE_SECURETOKEN_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Unable to fetch Google token verification certificates (${resp.status})`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 300;
  certCache = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

export interface VerifiedGoogleIdentity {
  uid: string;
  email: string;
  name: string;
  picture: string;
  emailVerified: boolean;
}

export async function verifyFirebaseGoogleIdToken(idToken: string): Promise<VerifiedGoogleIdentity> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is missing on server');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Google ID token');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) {
    throw new Error('Malformed Google ID token segments');
  }

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };

  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as typeof header;
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as typeof payload;
  } catch {
    throw new Error('Invalid Google ID token encoding');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Google ID token algorithm or missing key ID');
  }

  let certs = await fetchGoogleCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchGoogleCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Google signing certificate not found for token key ID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureValid) {
    throw new Error('Invalid Google ID token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new Error('Google ID token audience mismatch');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Google ID token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string' || payload.sub.length > 128) {
    throw new Error('Google ID token missing subject UID');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - 30) {
    throw new Error('Google ID token has expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Google ID token issued-at time is invalid');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('Google ID token auth_time is invalid');
  }
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    throw new Error('Google account did not return a valid email address');
  }
  if (!payload.email_verified) {
    throw new Error('Google account email is not verified');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    name: String(payload.name || '').trim().slice(0, 80),
    picture: String(payload.picture || '').trim(),
    emailVerified: Boolean(payload.email_verified),
  };
}

export interface AuthTokenPayload {
  uid: string;
  role: string;
  exp: number;
}

export interface AuthedRequest extends Request {
  authUser?: {
    id: string;
    unique_user_id: string;
    email: string;
    role: string;
    status: string;
    email_verified: number;
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function signSessionToken(uid: string, role: string): string {
  const payload: AuthTokenPayload = {
    uid,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as AuthTokenPayload;
    if (!payload.uid || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid' });
    return;
  }

  const user = db.prepare(`
    SELECT id, unique_user_id, email, role, status, email_verified
    FROM users WHERE id = ?
  `).get(payload.uid) as AuthedRequest['authUser'] | undefined;

  if (!user) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account suspended for policy or anti-fraud review' });
    return;
  }

  req.authUser = user;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required' });
    return;
  }
  next();
}

export function getAdminBootstrapStatus(): {
  hasEnvPasscode: boolean;
  hasClaimedAdmin: boolean;
  needsBootstrap: boolean;
} {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const claimed = db.prepare('SELECT value FROM system_settings WHERE key = ?').get('admin_passcode_hash') as { value: string } | undefined;
  const adminUsers = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND id != 'usr_system_platform'").get() as { cnt: number };

  const hasEnvPasscode = envPasscode.length > 0;
  const hasClaimedAdmin = Boolean(claimed?.value) || (adminUsers?.cnt ?? 0) > 0;

  return {
    hasEnvPasscode,
    hasClaimedAdmin,
    needsBootstrap: !hasEnvPasscode && !hasClaimedAdmin,
  };
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const claimed = db.prepare('SELECT value FROM system_settings WHERE key = ?').get('admin_passcode_hash') as { value: string } | undefined;
  if (!claimed?.value) return false;
  return verifyPassword(passcode, claimed.value);
}

export function logAdminAction(
  adminUserId: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
  ipHash = ''
): void {
  const id = `adm_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  db.prepare(`
    INSERT INTO admin_logs (id, admin_user_id, action, target_type, target_id, details, ip_hash, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, adminUserId, action, targetType, targetId, details, ipHash, nowIso());
}

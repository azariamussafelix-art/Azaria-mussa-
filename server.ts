import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  db,
  generateId,
  hashIp,
  isValidHttpUrl,
  maskDestination,
  nowIso,
} from './server/db.ts';
import {
  getAdminBootstrapStatus,
  hashPassword,
  logAdminAction,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyAdminPasscode,
  verifyFirebaseGoogleIdToken,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';

const PORT = 3000;
const app = express();

app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

function getIntegrationStatus() {
  return {
    binanceUsdtBep20: {
      configured: Boolean(process.env.BINANCE_PAY_API_KEY && process.env.BINANCE_PAY_SECRET),
      testedAndVerified: false,
      label: 'Binance USDT (BEP20)',
      requiredEnv: ['BINANCE_PAY_API_KEY', 'BINANCE_PAY_SECRET'],
    },
    mpesa: {
      configured: Boolean(process.env.MPESA_API_KEY && process.env.MPESA_PUBLIC_KEY),
      testedAndVerified: false,
      label: 'M-Pesa (Mozambique)',
      minWithdrawalMzn: 500,
      requiredEnv: ['MPESA_API_KEY', 'MPESA_PUBLIC_KEY'],
    },
    emola: {
      configured: Boolean(process.env.EMOLA_API_KEY && process.env.EMOLA_MERCHANT_ID),
      testedAndVerified: false,
      label: 'e-Mola (Mozambique)',
      minWithdrawalMzn: 500,
      requiredEnv: ['EMOLA_API_KEY', 'EMOLA_MERCHANT_ID'],
    },
    emailSmtp: {
      configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      label: 'Email Delivery (SMTP)',
      requiredEnv: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'],
    },
    surveysApi: {
      configured: false,
      label: 'Survey Providers (BitLabs / CPX / Pollfish)',
      note: 'Requires external publisher SDK keys and server-to-server postback verification.',
    },
  };
}

function getClientIpHash(req: express.Request): string {
  const fwd = typeof req.headers['x-forwarded-for'] === 'string'
    ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
    : req.ip || 'unknown';
  return hashIp(fwd || 'unknown');
}

function getSafeUserPayload(userId: string) {
  const user = db.prepare(`
    SELECT id, unique_user_id, email, auth_provider, role, status, email_verified, created_at
    FROM users WHERE id = ?
  `).get(userId) as Record<string, unknown> | undefined;
  const profile = db.prepare(`
    SELECT user_id, username, full_name, country, language, avatar_url, bio, skills_json, referral_code, referred_by_user_id, updated_at
    FROM profiles WHERE user_id = ?
  `).get(userId) as Record<string, unknown> | undefined;
  const wallet = db.prepare(`
    SELECT user_id, available_balance, pending_balance, total_earnings, currency, updated_at
    FROM wallets WHERE user_id = ?
  `).get(userId) as Record<string, unknown> | undefined;
  const vip = db.prepare(`
    SELECT id, plan_code, price_amount, currency, billing_cycle, status, created_at, renews_at
    FROM vip_subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 1
  `).get(userId) as Record<string, unknown> | undefined;

  return {
    user: user || null,
    profile: profile
      ? {
          ...profile,
          skills: JSON.parse(String(profile.skills_json || '[]')),
        }
      : null,
    wallet: wallet || {
      user_id: userId,
      available_balance: 0,
      pending_balance: 0,
      total_earnings: 0,
      currency: 'USD',
      updated_at: nowIso(),
    },
    vip: vip || null,
  };
}

// ---------- HEALTH & INTEGRATIONS ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'MAX WORK API', time: nowIso() });
});

app.get('/api/integrations/status', (_req, res) => {
  res.json(getIntegrationStatus());
});

// ---------- AUTHENTICATION ----------
app.post('/api/auth/register', (req, res) => {
  const { email, password, username, fullName, country, language, referralCode } = req.body as Record<string, string>;

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanUsername = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  const cleanFullName = String(fullName || '').trim().slice(0, 80);
  const cleanCountry = String(country || 'Mozambique').trim().slice(0, 60);
  const cleanLang = ['en', 'pt', 'ny'].includes(String(language)) ? String(language) : 'en';

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Valid email address is required' });
    return;
  }
  if (!password || String(password).length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters' });
    return;
  }
  if (!cleanUsername || cleanUsername.length < 3) {
    res.status(400).json({ error: 'Username must be at least 3 alphanumeric characters' });
    return;
  }

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existingEmail) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }
  const existingUsername = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(cleanUsername);
  if (existingUsername) {
    res.status(409).json({ error: 'This username is already taken' });
    return;
  }

  const userId = generateId('usr');
  const uniqueUserId = `MW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const ownRefCode = `MW${cleanUsername.slice(0, 4).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const verificationCode = String(crypto.randomInt(100000, 999999));
  const passwordHash = hashPassword(String(password));
  const ipHash = getClientIpHash(req);
  const now = nowIso();

  let referrerUserId: string | null = null;
  let antiFraudFlag = 0;

  if (referralCode && String(referralCode).trim()) {
    const refProfile = db.prepare('SELECT user_id, referral_code FROM profiles WHERE UPPER(referral_code) = UPPER(?)').get(String(referralCode).trim()) as { user_id: string; referral_code: string } | undefined;
    if (refProfile && refProfile.user_id !== userId) {
      referrerUserId = refProfile.user_id;
      const sameIpCount = db.prepare('SELECT COUNT(*) as cnt FROM users WHERE ip_hash = ?').get(ipHash) as { cnt: number };
      if ((sameIpCount?.cnt ?? 0) >= 2) {
        antiFraudFlag = 1;
      }
    }
  }

  try {
    db.exec('BEGIN');
    db.prepare(`
      INSERT INTO users (id, unique_user_id, email, password_hash, role, status, email_verified, verification_code, ip_hash, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'user', 'active', 0, ?, ?, ?, ?)
    `).run(userId, uniqueUserId, cleanEmail, passwordHash, verificationCode, ipHash, now, now);

    db.prepare(`
      INSERT INTO profiles (user_id, username, full_name, country, language, avatar_url, bio, skills_json, referral_code, referred_by_user_id, updated_at)
      VALUES (?, ?, ?, ?, ?, '', '', '[]', ?, ?, ?)
    `).run(userId, cleanUsername, cleanFullName || cleanUsername, cleanCountry, cleanLang, ownRefCode, referrerUserId, now);

    db.prepare(`
      INSERT INTO wallets (user_id, available_balance, pending_balance, total_earnings, currency, updated_at)
      VALUES (?, 0, 0, 0, 'USD', ?)
    `).run(userId, now);

    if (referrerUserId) {
      db.prepare(`
        INSERT INTO referrals (id, referrer_user_id, referred_user_id, referral_code, condition_status, reward_amount, currency, anti_fraud_flag, ip_hash, created_at)
        VALUES (?, ?, ?, ?, 'registered', 0, 'USD', ?, ?, ?)
      `).run(generateId('ref'), referrerUserId, userId, String(referralCode).trim().toUpperCase(), antiFraudFlag, ipHash, now);
    }

    db.prepare(`
      INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
      VALUES (?, ?, ?, ?, 'account', 0, ?)
    `).run(
      generateId('ntf'),
      userId,
      'Welcome to MAX WORK',
      'Complete email verification in your Profile to unlock task submissions and verified referral eligibility.',
      now
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed' });
    return;
  }

  const token = signSessionToken(userId, 'user');
  const payload = getSafeUserPayload(userId);
  res.status(201).json({
    token,
    ...payload,
    emailVerificationNotice: getIntegrationStatus().emailSmtp.configured
      ? 'Verification code sent via SMTP.'
      : 'External SMTP is not configured. Use the verification helper inside Profile to confirm your email.',
  });
});

function buildUniqueUsername(displayName: string, email: string): string {
  const rawBase = (displayName || email.split('@')[0] || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  const safeBase = (rawBase.length >= 3 ? rawBase : `mw_${rawBase || 'user'}`).slice(0, 16);

  const takenBase = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(safeBase);
  if (!takenBase) return safeBase;

  for (let i = 0; i < 20; i++) {
    const suffix = crypto.randomBytes(2).toString('hex');
    const candidate = `${safeBase.slice(0, 14)}_${suffix}`;
    const exists = db.prepare('SELECT user_id FROM profiles WHERE username = ?').get(candidate);
    if (!exists) return candidate;
  }
  return `mw_${crypto.randomBytes(5).toString('hex')}`;
}

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body as Record<string, string>;
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean || !password) {
    res.status(400).json({ error: 'Email/username and password are required' });
    return;
  }

  const user = db.prepare(`
    SELECT u.id, u.email, u.password_hash, u.auth_provider, u.role, u.status
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    WHERE u.email = ? OR p.username = ?
  `).get(clean, clean) as {
    id: string;
    email: string;
    password_hash: string;
    auth_provider: string;
    role: string;
    status: string;
  } | undefined;

  if (user && user.password_hash === 'GOOGLE_OAUTH_USER') {
    res.status(400).json({ error: 'This account uses Google Sign-In. Please select Continue with Google.' });
    return;
  }

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended by moderation' });
    return;
  }

  const token = signSessionToken(user.id, user.role);
  res.json({ token, ...getSafeUserPayload(user.id) });
});

app.post('/api/auth/google', async (req, res) => {
  const { idToken, country, language, referralCode } = req.body as Record<string, string>;
  const rawToken = String(idToken || '').trim();
  if (!rawToken) {
    res.status(401).json({ error: 'Google ID token is required' });
    return;
  }

  let verified;
  try {
    verified = await verifyFirebaseGoogleIdToken(rawToken);
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid Google authentication token',
    });
    return;
  }

  const now = nowIso();
  const safeAvatar = isValidHttpUrl(verified.picture) ? verified.picture : '';
  const cleanCountry = String(country || 'Mozambique').trim().slice(0, 60) || 'Mozambique';
  const cleanLang = ['en', 'pt', 'ny'].includes(String(language)) ? String(language) : 'en';

  const existingUser = db.prepare(`
    SELECT id, unique_user_id, email, password_hash, google_uid, auth_provider, role, status
    FROM users
    WHERE google_uid = ? OR email = ?
    LIMIT 1
  `).get(verified.uid, verified.email) as {
    id: string;
    unique_user_id: string;
    email: string;
    password_hash: string;
    google_uid: string | null;
    auth_provider: string;
    role: string;
    status: string;
  } | undefined;

  if (existingUser) {
    if (existingUser.status === 'suspended') {
      res.status(403).json({ error: 'This account has been suspended by moderation' });
      return;
    }
    if (existingUser.google_uid && existingUser.google_uid !== verified.uid) {
      res.status(409).json({ error: 'This email is already linked to a different Google identity' });
      return;
    }

    const nextProvider =
      existingUser.password_hash && existingUser.password_hash !== 'GOOGLE_OAUTH_USER'
        ? 'password_and_google'
        : 'google';

    try {
      db.exec('BEGIN');
      db.prepare(`
        UPDATE users
        SET google_uid = ?, auth_provider = ?, email_verified = 1, updated_at = ?
        WHERE id = ?
      `).run(verified.uid, nextProvider, now, existingUser.id);

      const existingProfile = db.prepare(`
        SELECT user_id, full_name, avatar_url
        FROM profiles
        WHERE user_id = ?
      `).get(existingUser.id) as { user_id: string; full_name: string; avatar_url: string } | undefined;

      if (!existingProfile) {
        const uniqueUsername = buildUniqueUsername(verified.name, verified.email);
        const ownRefCode = `MW${uniqueUsername.slice(0, 4).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        db.prepare(`
          INSERT INTO profiles (user_id, username, full_name, country, language, avatar_url, bio, skills_json, referral_code, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, '', '[]', ?, ?)
        `).run(
          existingUser.id,
          uniqueUsername,
          verified.name || uniqueUsername,
          cleanCountry,
          cleanLang,
          safeAvatar,
          ownRefCode,
          now
        );
      } else if ((!existingProfile.avatar_url && safeAvatar) || (!existingProfile.full_name && verified.name)) {
        db.prepare(`
          UPDATE profiles
          SET avatar_url = CASE WHEN avatar_url = '' THEN ? ELSE avatar_url END,
              full_name = CASE WHEN full_name = '' THEN ? ELSE full_name END,
              updated_at = ?
          WHERE user_id = ?
        `).run(safeAvatar, verified.name, now, existingUser.id);
      }

      const existingWallet = db.prepare('SELECT user_id FROM wallets WHERE user_id = ?').get(existingUser.id);
      if (!existingWallet) {
        db.prepare(`
          INSERT INTO wallets (user_id, available_balance, pending_balance, total_earnings, currency, updated_at)
          VALUES (?, 0, 0, 0, 'USD', ?)
        `).run(existingUser.id, now);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: err instanceof Error ? err.message : 'Google sign-in failed' });
      return;
    }

    const token = signSessionToken(existingUser.id, existingUser.role);
    res.json({
      token,
      isNewUser: false,
      ...getSafeUserPayload(existingUser.id),
    });
    return;
  }

  // Register new user & automatically create their unique profile and zero-balance wallet
  const userId = generateId('usr');
  const uniqueUserId = `MW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const uniqueUsername = buildUniqueUsername(verified.name, verified.email);
  const ownRefCode = `MW${uniqueUsername.slice(0, 4).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const ipHash = getClientIpHash(req);

  let referrerUserId: string | null = null;
  let antiFraudFlag = 0;

  if (referralCode && String(referralCode).trim()) {
    const refProfile = db.prepare('SELECT user_id, referral_code FROM profiles WHERE UPPER(referral_code) = UPPER(?)').get(String(referralCode).trim()) as { user_id: string; referral_code: string } | undefined;
    if (refProfile && refProfile.user_id !== userId) {
      referrerUserId = refProfile.user_id;
      const sameIpCount = db.prepare('SELECT COUNT(*) as cnt FROM users WHERE ip_hash = ?').get(ipHash) as { cnt: number };
      if ((sameIpCount?.cnt ?? 0) >= 2) {
        antiFraudFlag = 1;
      }
    }
  }

  try {
    db.exec('BEGIN');
    db.prepare(`
      INSERT INTO users (id, unique_user_id, email, password_hash, google_uid, auth_provider, role, status, email_verified, ip_hash, created_at, updated_at)
      VALUES (?, ?, ?, 'GOOGLE_OAUTH_USER', ?, 'google', 'user', 'active', 1, ?, ?, ?)
    `).run(userId, uniqueUserId, verified.email, verified.uid, ipHash, now, now);

    db.prepare(`
      INSERT INTO profiles (user_id, username, full_name, country, language, avatar_url, bio, skills_json, referral_code, referred_by_user_id, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, '', '[]', ?, ?, ?)
    `).run(
      userId,
      uniqueUsername,
      verified.name || uniqueUsername,
      cleanCountry,
      cleanLang,
      safeAvatar,
      ownRefCode,
      referrerUserId,
      now
    );

    db.prepare(`
      INSERT INTO wallets (user_id, available_balance, pending_balance, total_earnings, currency, updated_at)
      VALUES (?, 0, 0, 0, 'USD', ?)
    `).run(userId, now);

    if (referrerUserId) {
      db.prepare(`
        INSERT INTO referrals (id, referrer_user_id, referred_user_id, referral_code, condition_status, reward_amount, currency, anti_fraud_flag, ip_hash, created_at)
        VALUES (?, ?, ?, ?, 'email_verified', 0, 'USD', ?, ?, ?)
      `).run(generateId('ref'), referrerUserId, userId, String(referralCode).trim().toUpperCase(), antiFraudFlag, ipHash, now);
    }

    db.prepare(`
      INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
      VALUES (?, ?, ?, ?, 'account', 0, ?)
    `).run(
      generateId('ntf'),
      userId,
      'Welcome to MAX WORK',
      `Your Google account and unique profile (@${uniqueUsername} · ${uniqueUserId}) have been created and verified.`,
      now
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Google account registration failed' });
    return;
  }

  const token = signSessionToken(userId, 'user');
  res.status(201).json({
    token,
    isNewUser: true,
    notice: `Google account connected. Profile @${uniqueUsername} (${uniqueUserId}) saved automatically.`,
    ...getSafeUserPayload(userId),
  });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body as { email?: string };
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) {
    res.status(400).json({ error: 'Email is required' });
    return;
  }

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail) as { id: string } | undefined;
  if (user) {
    const resetToken = crypto.randomBytes(24).toString('hex');
    const resetExpires = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.prepare('UPDATE users SET reset_token = ?, reset_expires = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(resetToken),
      resetExpires,
      nowIso(),
      user.id
    );
  }

  const smtpConfigured = getIntegrationStatus().emailSmtp.configured;
  res.json({
    ok: true,
    smtpConfigured,
    message: smtpConfigured
      ? 'If an account matches that email, password reset instructions have been sent.'
      : 'Reset request logged on server. External SMTP integration (SMTP_HOST/SMTP_USER/SMTP_PASS) is required to deliver password reset emails.',
  });
});

app.post('/api/auth/verify-email/request', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.id;
  const code = String(crypto.randomInt(100000, 999999));
  db.prepare('UPDATE users SET verification_code = ?, updated_at = ? WHERE id = ?').run(code, nowIso(), userId);

  const smtpConfigured = getIntegrationStatus().emailSmtp.configured;
  res.json({
    ok: true,
    smtpConfigured,
    previewCode: smtpConfigured ? undefined : code,
    message: smtpConfigured
      ? 'Verification code sent to your email.'
      : 'External SMTP is not configured. Use this session verification code to complete verification:',
  });
});

app.post('/api/auth/verify-email/confirm', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.id;
  const { code } = req.body as { code?: string };
  const row = db.prepare('SELECT verification_code, email_verified FROM users WHERE id = ?').get(userId) as { verification_code: string | null; email_verified: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  if (row.email_verified === 1) {
    res.json({ ok: true, ...getSafeUserPayload(userId) });
    return;
  }
  if (!code || String(code).trim() !== row.verification_code) {
    res.status(400).json({ error: 'Invalid verification code' });
    return;
  }

  const now = nowIso();
  db.exec('BEGIN');
  db.prepare('UPDATE users SET email_verified = 1, verification_code = NULL, updated_at = ? WHERE id = ?').run(now, userId);
  db.prepare(`
    UPDATE referrals
    SET condition_status = 'email_verified'
    WHERE referred_user_id = ? AND condition_status = 'registered'
  `).run(userId);
  db.exec('COMMIT');

  res.json({ ok: true, ...getSafeUserPayload(userId) });
});

app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.id;
  const notifications = db.prepare(`
    SELECT id, title, message, category, is_read, created_at
    FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20
  `).all(userId);
  res.json({ ...getSafeUserPayload(userId), notifications });
});

app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.id;
  const { fullName, country, language, avatarUrl, bio, skills } = req.body as {
    fullName?: string;
    country?: string;
    language?: string;
    avatarUrl?: string;
    bio?: string;
    skills?: string[];
  };

  if (avatarUrl && !isValidHttpUrl(avatarUrl)) {
    res.status(400).json({ error: 'Avatar URL must use http:// or https://' });
    return;
  }

  const cleanLang = language && ['en', 'pt', 'ny'].includes(language) ? language : 'en';
  const cleanSkills = Array.isArray(skills) ? skills.slice(0, 10).map((s) => String(s).trim().slice(0, 32)).filter(Boolean) : [];

  db.prepare(`
    UPDATE profiles
    SET full_name = ?, country = ?, language = ?, avatar_url = ?, bio = ?, skills_json = ?, updated_at = ?
    WHERE user_id = ?
  `).run(
    String(fullName || '').trim().slice(0, 80),
    String(country || 'Mozambique').trim().slice(0, 60),
    cleanLang,
    String(avatarUrl || '').trim().slice(0, 300),
    String(bio || '').trim().slice(0, 400),
    JSON.stringify(cleanSkills),
    nowIso(),
    userId
  );

  res.json(getSafeUserPayload(userId));
});

// ---------- DASHBOARD & MARKETPLACE CATALOG ----------
app.get('/api/dashboard', (req, res) => {
  const authHeader = req.headers.authorization;
  let userId: string | null = null;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(
      (() => {
        try {
          const parts = token.split('.');
          if (parts.length !== 2) return '';
          return (JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf-8')) as { uid?: string }).uid || '';
        } catch {
          return '';
        }
      })()
    ) as { id: string } | undefined;
    userId = user?.id ?? null;
  }

  const latestJobs = db.prepare(`
    SELECT id, title, company, category, location_type, country_scope, pay_display, currency, description, requirements, status, created_at
    FROM jobs WHERE status = 'open' ORDER BY created_at DESC LIMIT 6
  `).all();

  const featuredCampaigns = db.prepare(`
    SELECT id, title, brand_name, campaign_type, requirements, thumbnail_url, budget_total, budget_remaining, reward_per_action, currency, status, created_at
    FROM campaigns WHERE status = 'active' ORDER BY created_at DESC LIMIT 6
  `).all();

  const dailyTasks = db.prepare(`
    SELECT id, title, category, description, instructions, reward_amount, currency, funded_budget, remaining_slots, requires_proof, status, created_at
    FROM tasks WHERE status = 'open' ORDER BY created_at DESC LIMIT 6
  `).all();

  let userStats = {
    completedTasks: 0,
    referralsTotal: 0,
    referralsQualified: 0,
    referralsPending: 0,
  };

  if (userId) {
    const completed = db.prepare("SELECT COUNT(*) as cnt FROM task_submissions WHERE user_id = ? AND status = 'approved'").get(userId) as { cnt: number };
    const refsTotal = db.prepare('SELECT COUNT(*) as cnt FROM referrals WHERE referrer_user_id = ?').get(userId) as { cnt: number };
    const refsQual = db.prepare("SELECT COUNT(*) as cnt FROM referrals WHERE referrer_user_id = ? AND condition_status = 'qualified'").get(userId) as { cnt: number };
    userStats = {
      completedTasks: completed?.cnt ?? 0,
      referralsTotal: refsTotal?.cnt ?? 0,
      referralsQualified: refsQual?.cnt ?? 0,
      referralsPending: Math.max(0, (refsTotal?.cnt ?? 0) - (refsQual?.cnt ?? 0)),
    };
  }

  res.json({
    latestJobs,
    featuredCampaigns,
    dailyTasks,
    userStats,
    integrations: getIntegrationStatus(),
  });
});

// ---------- JOBS ----------
app.get('/api/jobs', (_req, res) => {
  const rows = db.prepare(`
    SELECT id, title, company, category, location_type, country_scope, pay_display, currency, description, requirements, status, created_at
    FROM jobs WHERE status = 'open' ORDER BY created_at DESC LIMIT 50
  `).all();
  res.json({ jobs: rows });
});

app.post('/api/jobs', requireAuth, (req: AuthedRequest, res) => {
  const { title, company, category, locationType, countryScope, payDisplay, description, requirements } = req.body as Record<string, string>;
  if (!title || !company || !description) {
    res.status(400).json({ error: 'Title, company, and description are required' });
    return;
  }
  const id = generateId('job');
  db.prepare(`
    INSERT INTO jobs (id, employer_id, title, company, category, location_type, country_scope, pay_display, currency, description, requirements, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, 'open', ?)
  `).run(
    id,
    req.authUser!.id,
    String(title).trim().slice(0, 120),
    String(company).trim().slice(0, 80),
    String(category || 'Digital Work').trim().slice(0, 60),
    String(locationType || 'Remote').trim().slice(0, 40),
    String(countryScope || 'International').trim().slice(0, 80),
    String(payDisplay || 'Milestone Based').trim().slice(0, 60),
    String(description).trim().slice(0, 1200),
    String(requirements || 'Verified MAX WORK profile').trim().slice(0, 800),
    nowIso()
  );
  res.status(201).json({ ok: true, id });
});

app.post('/api/jobs/:id/apply', requireAuth, (req: AuthedRequest, res) => {
  const jobId = String(req.params.id);
  const { coverNote, portfolioUrl } = req.body as { coverNote?: string; portfolioUrl?: string };
  if (portfolioUrl && !isValidHttpUrl(portfolioUrl)) {
    res.status(400).json({ error: 'Portfolio URL must use http:// or https://' });
    return;
  }
  const job = db.prepare("SELECT id FROM jobs WHERE id = ? AND status = 'open'").get(jobId);
  if (!job) {
    res.status(404).json({ error: 'Job listing not found' });
    return;
  }
  if (!coverNote || String(coverNote).trim().length < 10) {
    res.status(400).json({ error: 'Please include a brief application note (at least 10 characters)' });
    return;
  }

  try {
    db.prepare(`
      INSERT INTO job_applications (id, job_id, user_id, cover_note, portfolio_url, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'submitted', ?)
    `).run(
      generateId('app'),
      jobId,
      req.authUser!.id,
      String(coverNote).trim().slice(0, 1000),
      String(portfolioUrl || '').trim().slice(0, 300),
      nowIso()
    );
  } catch {
    res.status(409).json({ error: 'You have already applied to this job' });
    return;
  }
  res.status(201).json({ ok: true });
});

app.get('/api/jobs/my-applications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db.prepare(`
    SELECT a.id, a.job_id, a.cover_note, a.portfolio_url, a.status, a.created_at, j.title as job_title, j.company
    FROM job_applications a
    JOIN jobs j ON j.id = a.job_id
    WHERE a.user_id = ?
    ORDER BY a.created_at DESC
  `).all(req.authUser!.id);
  res.json({ applications: rows });
});

// ---------- TASKS & SUBMISSIONS ----------
app.get('/api/tasks', (_req, res) => {
  const tasks = db.prepare(`
    SELECT id, title, category, description, instructions, reward_amount, currency, funded_budget, remaining_slots, requires_proof, status, created_at
    FROM tasks WHERE status = 'open' ORDER BY created_at DESC LIMIT 50
  `).all();
  res.json({ tasks });
});

app.get('/api/tasks/my-submissions', requireAuth, (req: AuthedRequest, res) => {
  const submissions = db.prepare(`
    SELECT s.id, s.task_id, s.proof_text, s.proof_file_name, s.proof_url, s.status, s.reviewer_note, s.created_at, s.reviewed_at,
           t.title as task_title, t.reward_amount, t.currency
    FROM task_submissions s
    JOIN tasks t ON t.id = s.task_id
    WHERE s.user_id = ?
    ORDER BY s.created_at DESC
  `).all(req.authUser!.id);
  res.json({ submissions });
});

app.post('/api/tasks/:id/submit', requireAuth, (req: AuthedRequest, res) => {
  const user = req.authUser!;
  if (user.email_verified !== 1) {
    res.status(403).json({ error: 'Verify your email in Profile before submitting tasks' });
    return;
  }

  const taskId = String(req.params.id);
  const { proofText, proofFileName, proofUrl } = req.body as {
    proofText?: string;
    proofFileName?: string;
    proofUrl?: string;
  };

  if (proofUrl && !isValidHttpUrl(proofUrl)) {
    res.status(400).json({ error: 'Proof URL must start with http:// or https://' });
    return;
  }
  if (!proofText || String(proofText).trim().length < 12) {
    res.status(400).json({ error: 'Provide clear completion proof details (minimum 12 characters)' });
    return;
  }

  const task = db.prepare("SELECT id, reward_amount, remaining_slots, status FROM tasks WHERE id = ? AND status = 'open'").get(taskId) as {
    id: string;
    reward_amount: number;
    remaining_slots: number;
    status: string;
  } | undefined;

  if (!task) {
    res.status(404).json({ error: 'Task not found or closed' });
    return;
  }
  if (task.remaining_slots <= 0) {
    res.status(400).json({ error: 'No remaining task slots available' });
    return;
  }

  const existing = db.prepare("SELECT id FROM task_submissions WHERE task_id = ? AND user_id = ? AND status IN ('pending', 'approved')").get(taskId, user.id);
  if (existing) {
    res.status(409).json({ error: 'You already have a pending or approved submission for this task' });
    return;
  }

  const subId = generateId('sub');
  const now = nowIso();
  db.exec('BEGIN');
  db.prepare(`
    INSERT INTO task_submissions (id, task_id, user_id, proof_text, proof_file_name, proof_url, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    subId,
    taskId,
    user.id,
    String(proofText).trim().slice(0, 1500),
    String(proofFileName || '').trim().slice(0, 120),
    String(proofUrl || '').trim().slice(0, 300),
    now
  );
  db.prepare('UPDATE wallets SET pending_balance = ROUND(pending_balance + ?, 2), updated_at = ? WHERE user_id = ?').run(
    task.reward_amount,
    now,
    user.id
  );
  db.exec('COMMIT');

  res.status(201).json({ ok: true, id: subId });
});

// ---------- VIDEO CENTER & CAMPAIGNS ----------
app.get('/api/campaigns', (_req, res) => {
  const campaigns = db.prepare(`
    SELECT id, advertiser_id, title, brand_name, campaign_type, requirements, thumbnail_url, budget_total, budget_remaining, reward_per_action, currency, impressions, clicks, status, created_at
    FROM campaigns WHERE status = 'active' ORDER BY created_at DESC LIMIT 40
  `).all();
  res.json({ campaigns });
});

app.get('/api/videos', requireAuth, (req: AuthedRequest, res) => {
  const videos = db.prepare(`
    SELECT v.*, c.title as campaign_title, c.brand_name
    FROM videos v
    LEFT JOIN campaigns c ON c.id = v.campaign_id
    WHERE v.user_id = ?
    ORDER BY v.created_at DESC
  `).all(req.authUser!.id);
  res.json({ videos });
});

app.post('/api/videos', requireAuth, (req: AuthedRequest, res) => {
  const { title, description, videoUrl, fileName, durationSec, campaignId } = req.body as {
    title?: string;
    description?: string;
    videoUrl?: string;
    fileName?: string;
    durationSec?: number;
    campaignId?: string;
  };

  if (!title || String(title).trim().length < 3) {
    res.status(400).json({ error: 'Video title is required' });
    return;
  }
  if (videoUrl && !isValidHttpUrl(videoUrl)) {
    res.status(400).json({ error: 'Video URL must use http:// or https://' });
    return;
  }

  let eligibleReward = 0;
  let status = 'uploaded';
  let validCampaignId: string | null = null;

  if (campaignId) {
    const camp = db.prepare("SELECT id, reward_per_action, budget_remaining FROM campaigns WHERE id = ? AND status = 'active' AND campaign_type = 'video'").get(campaignId) as {
      id: string;
      reward_per_action: number;
      budget_remaining: number;
    } | undefined;
    if (!camp) {
      res.status(404).json({ error: 'Selected video campaign is not active' });
      return;
    }
    validCampaignId = camp.id;
    eligibleReward = camp.budget_remaining >= camp.reward_per_action ? camp.reward_per_action : 0;
    status = 'submitted';
  }

  const id = generateId('vid');
  db.prepare(`
    INSERT INTO videos (id, user_id, campaign_id, title, description, video_url, file_name, duration_sec, status, eligible_reward, currency, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?)
  `).run(
    id,
    req.authUser!.id,
    validCampaignId,
    String(title).trim().slice(0, 120),
    String(description || '').trim().slice(0, 800),
    String(videoUrl || '').trim().slice(0, 300),
    String(fileName || '').trim().slice(0, 140),
    Math.max(0, Math.min(3600, Number(durationSec) || 0)),
    status,
    eligibleReward,
    nowIso()
  );

  res.status(201).json({ ok: true, id });
});

app.post('/api/videos/:id/submit-campaign', requireAuth, (req: AuthedRequest, res) => {
  const videoId = String(req.params.id);
  const { campaignId } = req.body as { campaignId?: string };
  const video = db.prepare('SELECT id, user_id FROM videos WHERE id = ?').get(videoId) as { id: string; user_id: string } | undefined;
  if (!video || video.user_id !== req.authUser!.id) {
    res.status(404).json({ error: 'Video not found' });
    return;
  }
  const camp = db.prepare("SELECT id, reward_per_action, budget_remaining FROM campaigns WHERE id = ? AND status = 'active' AND campaign_type = 'video'").get(String(campaignId || '')) as {
    id: string;
    reward_per_action: number;
    budget_remaining: number;
  } | undefined;
  if (!camp) {
    res.status(404).json({ error: 'Campaign not active' });
    return;
  }
  const eligible = camp.budget_remaining >= camp.reward_per_action ? camp.reward_per_action : 0;
  db.prepare("UPDATE videos SET campaign_id = ?, status = 'submitted', eligible_reward = ? WHERE id = ?").run(
    camp.id,
    eligible,
    videoId
  );
  res.json({ ok: true });
});

// ---------- FREELANCE MARKETPLACE ----------
app.get('/api/freelance/services', (_req, res) => {
  const services = db.prepare(`
    SELECT s.*, p.username, p.country
    FROM freelance_services s
    JOIN profiles p ON p.user_id = s.freelancer_id
    WHERE s.status = 'active'
    ORDER BY s.created_at DESC
    LIMIT 40
  `).all();
  res.json({ services });
});

app.post('/api/freelance/services', requireAuth, (req: AuthedRequest, res) => {
  const { title, category, description, priceAmount, deliveryDays } = req.body as {
    title?: string;
    category?: string;
    description?: string;
    priceAmount?: number;
    deliveryDays?: number;
  };
  const price = Number(priceAmount);
  if (!title || !description || !Number.isFinite(price) || price < 5) {
    res.status(400).json({ error: 'Title, description, and minimum price ($5) are required' });
    return;
  }
  const id = generateId('srv');
  db.prepare(`
    INSERT INTO freelance_services (id, freelancer_id, title, category, description, price_amount, currency, delivery_days, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'USD', ?, 'active', ?)
  `).run(
    id,
    req.authUser!.id,
    String(title).trim().slice(0, 120),
    String(category || 'Digital Services').trim().slice(0, 60),
    String(description).trim().slice(0, 1000),
    Math.round(price * 100) / 100,
    Math.max(1, Math.min(60, Number(deliveryDays) || 3)),
    nowIso()
  );
  res.status(201).json({ ok: true, id });
});

app.get('/api/freelance/orders', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const orders = db.prepare(`
    SELECT o.*, s.title as service_title, cp.username as client_username, fp.username as freelancer_username
    FROM freelance_orders o
    JOIN freelance_services s ON s.id = o.service_id
    JOIN profiles cp ON cp.user_id = o.client_id
    JOIN profiles fp ON fp.user_id = o.freelancer_id
    WHERE o.client_id = ? OR o.freelancer_id = ?
    ORDER BY o.created_at DESC
  `).all(uid, uid);
  res.json({ orders });
});

app.post('/api/freelance/orders', requireAuth, (req: AuthedRequest, res) => {
  const { serviceId, proposalNote, agreedAmount } = req.body as {
    serviceId?: string;
    proposalNote?: string;
    agreedAmount?: number;
  };
  const service = db.prepare('SELECT id, freelancer_id, price_amount FROM freelance_services WHERE id = ?').get(String(serviceId || '')) as {
    id: string;
    freelancer_id: string;
    price_amount: number;
  } | undefined;
  if (!service) {
    res.status(404).json({ error: 'Service not found' });
    return;
  }
  if (service.freelancer_id === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot place an order on your own service' });
    return;
  }
  if (!proposalNote || String(proposalNote).trim().length < 10) {
    res.status(400).json({ error: 'Provide project scope details (minimum 10 characters)' });
    return;
  }
  const now = nowIso();
  const id = generateId('ord');
  db.prepare(`
    INSERT INTO freelance_orders (id, service_id, client_id, freelancer_id, proposal_note, agreed_amount, currency, status, payment_verified, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'USD', 'proposal', 0, ?, ?)
  `).run(
    id,
    service.id,
    req.authUser!.id,
    service.freelancer_id,
    String(proposalNote).trim().slice(0, 1000),
    Number(agreedAmount) > 0 ? Number(agreedAmount) : service.price_amount,
    now,
    now
  );
  res.status(201).json({ ok: true, id });
});

app.patch('/api/freelance/orders/:id', requireAuth, (req: AuthedRequest, res) => {
  const orderId = String(req.params.id);
  const uid = req.authUser!.id;
  const { action, deliverableNote, deliverableUrl } = req.body as {
    action?: 'accept' | 'deliver' | 'complete';
    deliverableNote?: string;
    deliverableUrl?: string;
  };
  if (deliverableUrl && !isValidHttpUrl(deliverableUrl)) {
    res.status(400).json({ error: 'Deliverable URL must use http:// or https://' });
    return;
  }

  const order = db.prepare('SELECT * FROM freelance_orders WHERE id = ?').get(orderId) as {
    id: string;
    client_id: string;
    freelancer_id: string;
    status: string;
  } | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const now = nowIso();
  if (action === 'accept' && order.freelancer_id === uid && order.status === 'proposal') {
    db.prepare("UPDATE freelance_orders SET status = 'in_progress', updated_at = ? WHERE id = ?").run(now, orderId);
    res.json({ ok: true });
    return;
  }
  if (action === 'deliver' && order.freelancer_id === uid && ['proposal', 'in_progress'].includes(order.status)) {
    db.prepare("UPDATE freelance_orders SET status = 'delivered', deliverable_note = ?, deliverable_url = ?, updated_at = ? WHERE id = ?").run(
      String(deliverableNote || '').trim().slice(0, 800),
      String(deliverableUrl || '').trim().slice(0, 300),
      now,
      orderId
    );
    res.json({ ok: true });
    return;
  }
  if (action === 'complete' && order.client_id === uid && order.status === 'delivered') {
    db.prepare("UPDATE freelance_orders SET status = 'completed', updated_at = ? WHERE id = ?").run(now, orderId);
    res.json({ ok: true, note: 'Order marked completed. Escrow payout release awaits verified payment gateway integration.' });
    return;
  }

  res.status(403).json({ error: 'Action not allowed for your role or order status' });
});

// ---------- SURVEYS ----------
app.get('/api/surveys', (_req, res) => {
  const surveys = db.prepare('SELECT * FROM surveys').all();
  res.json({
    surveys,
    integrationRequired: true,
    note: 'External survey providers require verified API keys and server-to-server completion webhooks before live rewards are credited.',
  });
});

// ---------- ADVERTISEMENTS ----------
app.get('/api/ads/my-campaigns', requireAuth, (req: AuthedRequest, res) => {
  const campaigns = db.prepare('SELECT * FROM campaigns WHERE advertiser_id = ? ORDER BY created_at DESC').all(req.authUser!.id);
  res.json({ campaigns });
});

app.post('/api/ads/campaigns', requireAuth, (req: AuthedRequest, res) => {
  const { title, brandName, campaignType, requirements, budgetTotal, rewardPerAction, thumbnailUrl } = req.body as {
    title?: string;
    brandName?: string;
    campaignType?: string;
    requirements?: string;
    budgetTotal?: number;
    rewardPerAction?: number;
    thumbnailUrl?: string;
  };
  if (thumbnailUrl && !isValidHttpUrl(thumbnailUrl)) {
    res.status(400).json({ error: 'Thumbnail URL must use http:// or https://' });
    return;
  }
  const budget = Number(budgetTotal);
  const reward = Number(rewardPerAction);
  if (!title || !brandName || !Number.isFinite(budget) || budget < 10 || !Number.isFinite(reward) || reward <= 0) {
    res.status(400).json({ error: 'Title, brand name, budget ($10+), and positive reward per action are required' });
    return;
  }
  const type = ['video', 'ad_banner', 'sponsored_task'].includes(String(campaignType)) ? String(campaignType) : 'ad_banner';
  const id = generateId('cmp');
  db.prepare(`
    INSERT INTO campaigns (id, advertiser_id, title, brand_name, campaign_type, requirements, thumbnail_url, budget_total, budget_remaining, reward_per_action, currency, impressions, clicks, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'USD', 0, 0, 'pending_funding', ?)
  `).run(
    id,
    req.authUser!.id,
    String(title).trim().slice(0, 120),
    String(brandName).trim().slice(0, 80),
    type,
    String(requirements || '').trim().slice(0, 1000),
    String(thumbnailUrl || '').trim().slice(0, 300),
    Math.round(budget * 100) / 100,
    Math.round(reward * 100) / 100,
    nowIso()
  );
  res.status(201).json({
    ok: true,
    id,
    note: 'Campaign saved in Pending Funding status. Live activation requires verified deposit integration or admin funding approval.',
  });
});

// ---------- REFERRALS ----------
app.get('/api/referrals', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const profile = db.prepare('SELECT referral_code FROM profiles WHERE user_id = ?').get(uid) as { referral_code: string } | undefined;
  const rows = db.prepare(`
    SELECT r.id, r.condition_status, r.reward_amount, r.currency, r.anti_fraud_flag, r.created_at, r.qualified_at,
           p.username as referred_username, p.country as referred_country, u.email_verified
    FROM referrals r
    JOIN users u ON u.id = r.referred_user_id
    JOIN profiles p ON p.user_id = r.referred_user_id
    WHERE r.referrer_user_id = ?
    ORDER BY r.created_at DESC
  `).all(uid);
  res.json({
    referralCode: profile?.referral_code || '',
    referrals: rows,
  });
});

// ---------- MAX GAMES ----------
app.get('/api/games', (req, res) => {
  const games = db.prepare('SELECT * FROM games').all();
  let progress: unknown[] = [];
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const parts = token.split('.');
    if (parts.length === 2) {
      try {
        const uid = (JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf-8')) as { uid?: string }).uid;
        if (uid) {
          progress = db.prepare('SELECT * FROM game_progress WHERE user_id = ?').all(uid);
        }
      } catch {
        // ignore invalid optional token
      }
    }
  }
  res.json({ games, progress });
});

app.post('/api/games/:id/record-mission', requireAuth, (req: AuthedRequest, res) => {
  const gameId = String(req.params.id);
  const { score } = req.body as { score?: number };
  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId) as {
    id: string;
    points_per_clear: number;
    reward_pool_funded: number;
  } | undefined;
  if (!game) {
    res.status(404).json({ error: 'Game not found' });
    return;
  }

  const uid = req.authUser!.id;
  const ptsToAdd = Math.min(game.points_per_clear, Math.max(10, Number(score) || game.points_per_clear));
  const now = nowIso();
  const existing = db.prepare('SELECT id, points, level, missions_completed FROM game_progress WHERE user_id = ? AND game_id = ?').get(uid, gameId) as {
    id: string;
    points: number;
    level: number;
    missions_completed: number;
  } | undefined;

  if (existing) {
    const newPoints = existing.points + ptsToAdd;
    const newLevel = Math.floor(newPoints / 150) + 1;
    db.prepare('UPDATE game_progress SET points = ?, level = ?, missions_completed = missions_completed + 1, updated_at = ? WHERE id = ?').run(
      newPoints,
      newLevel,
      now,
      existing.id
    );
  } else {
    db.prepare('INSERT INTO game_progress (id, user_id, game_id, points, level, missions_completed, updated_at) VALUES (?, ?, ?, ?, 1, 1, ?)').run(
      generateId('gmp'),
      uid,
      gameId,
      ptsToAdd,
      now
    );
  }

  res.json({
    ok: true,
    pointsAdded: ptsToAdd,
    monetaryRewardCredited: 0,
    note: game.reward_pool_funded > 0
      ? 'Points recorded. Sponsor pool disbursements are reviewed manually by Admin.'
      : 'Points and level updated. No active sponsor pool is funded for this game (no guaranteed earnings).',
  });
});

const MZN_PER_USD = 63.9;

function normalizeMozMpesaPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().+]/g, '');
  let local = digits;
  if (local.startsWith('258')) {
    local = local.slice(3);
  }
  if (!/^8[45]\d{7}$/.test(local)) {
    return null;
  }
  return `+258 ${local}`;
}

// ---------- WALLET, WITHDRAWALS & VIP ----------
app.get('/api/wallet', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const wallet = db.prepare('SELECT * FROM wallets WHERE user_id = ?').get(uid);
  const transactions = db.prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50').all(uid);
  const withdrawals = db.prepare(`
    SELECT id, amount, amount_usd, currency, payment_method, destination_masked, mpesa_reference, status, admin_note, created_at, reviewed_at, processed_at
    FROM withdrawals WHERE user_id = ? ORDER BY created_at DESC LIMIT 30
  `).all(uid);
  res.json({
    wallet,
    transactions,
    withdrawals,
    integrations: getIntegrationStatus(),
    rules: {
      mozambiqueMinimumMzn: 500,
      mznPerUsd: MZN_PER_USD,
      activeMethods: ['mpesa'],
      upcomingMethods: ['emola', 'binance_usdt_bep20'],
    },
  });
});

app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.authUser!.id;
  const { amount, paymentMethod, phoneNumber } = req.body as {
    amount?: number;
    paymentMethod?: string;
    phoneNumber?: string;
  };

  const method = String(paymentMethod || 'mpesa');
  if (method !== 'mpesa') {
    res.status(400).json({
      error: 'M-Pesa is currently the only active withdrawal method. Additional methods will be enabled later.',
    });
    return;
  }

  const normalizedPhone = normalizeMozMpesaPhone(String(phoneNumber || ''));
  if (!normalizedPhone) {
    res.status(400).json({
      error: 'Enter a valid Mozambique M-Pesa number (starts with 84 or 85, e.g. +258 84 123 4567).',
    });
    return;
  }

  const amountMzn = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(amountMzn) || amountMzn < 500) {
    res.status(400).json({ error: 'Minimum M-Pesa withdrawal in Mozambique is 500 MT.' });
    return;
  }

  const requiredUsd = Math.round((amountMzn / MZN_PER_USD) * 100) / 100;
  const wallet = db.prepare('SELECT available_balance FROM wallets WHERE user_id = ?').get(uid) as { available_balance: number } | undefined;
  if (!wallet || wallet.available_balance < requiredUsd) {
    res.status(400).json({
      error: `Insufficient verified balance. ${amountMzn.toFixed(2)} MT requires $${requiredUsd.toFixed(2)} USD available (you have $${(wallet?.available_balance ?? 0).toFixed(2)}).`,
    });
    return;
  }

  const wId = generateId('wd');
  const txnId = generateId('txn');
  const now = nowIso();
  const masked = maskDestination(normalizedPhone);

  db.exec('BEGIN');
  const updated = db.prepare(`
    UPDATE wallets
    SET available_balance = ROUND(available_balance - ?, 2), updated_at = ?
    WHERE user_id = ? AND available_balance >= ?
  `).run(requiredUsd, now, uid, requiredUsd);

  if (updated.changes === 0) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: 'Insufficient verified available balance' });
    return;
  }

  db.prepare(`
    INSERT INTO withdrawals (id, user_id, amount, amount_usd, currency, payment_method, destination_masked, destination_full, status, created_at)
    VALUES (?, ?, ?, ?, 'MZN', 'mpesa', ?, ?, 'pending_review', ?)
  `).run(wId, uid, amountMzn, requiredUsd, masked, normalizedPhone, now);

  db.prepare(`
    INSERT INTO transactions (id, user_id, type, amount, currency, status, reference, provider, note, created_at)
    VALUES (?, ?, 'withdrawal', ?, 'USD', 'pending', ?, 'M-Pesa Mozambique', ?, ?)
  `).run(txnId, uid, -requiredUsd, wId, `M-Pesa withdrawal request: ${amountMzn.toFixed(2)} MT to ${masked}`, now);

  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
    VALUES (?, ?, 'M-Pesa Withdrawal Requested', ?, 'wallet', 0, ?)
  `).run(
    generateId('ntf'),
    uid,
    `Your M-Pesa withdrawal of ${amountMzn.toFixed(2)} MT ($${requiredUsd.toFixed(2)} USD) to ${masked} is awaiting Admin approval and processing.`,
    now
  );
  db.exec('COMMIT');

  res.status(201).json({
    ok: true,
    id: wId,
    status: 'pending_review',
    amountMzn,
    amountUsd: requiredUsd,
    destinationMasked: masked,
  });
});

app.get('/api/vip/plans', (_req, res) => {
  const row = db.prepare("SELECT value FROM system_settings WHERE key = 'vip_plans'").get() as { value: string } | undefined;
  const plans = row ? JSON.parse(row.value) : [];
  res.json({ plans });
});

app.post('/api/vip/subscribe', requireAuth, (req: AuthedRequest, res) => {
  const { planCode } = req.body as { planCode?: string };
  const row = db.prepare("SELECT value FROM system_settings WHERE key = 'vip_plans'").get() as { value: string } | undefined;
  const plans = (row ? JSON.parse(row.value) : []) as Array<{
    code: string;
    name: string;
    priceUsd: number;
    billingCycle: string;
    benefits: string[];
    disclaimer: string;
  }>;
  const selected = plans.find((p) => p.code === planCode);
  if (!selected) {
    res.status(404).json({ error: 'VIP plan not found' });
    return;
  }

  const id = generateId('vip');
  db.prepare(`
    INSERT INTO vip_subscriptions (id, user_id, plan_code, price_amount, currency, billing_cycle, benefits_json, renewal_terms, status, created_at)
    VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, 'pending_payment_verification', ?)
  `).run(
    id,
    req.authUser!.id,
    selected.code,
    selected.priceUsd,
    selected.billingCycle,
    JSON.stringify(selected.benefits),
    selected.disclaimer,
    nowIso()
  );

  res.status(201).json({
    ok: true,
    id,
    status: 'pending_payment_verification',
    note: 'VIP subscription request recorded. Payment confirmation requires verified payment gateway integration.',
  });
});

// ---------- ADMIN PANEL & FIRST-RUN BOOTSTRAP ----------
app.get('/api/admin/bootstrap-status', (_req, res) => {
  res.json(getAdminBootstrapStatus());
});

app.post('/api/admin/bootstrap', requireAuth, (req: AuthedRequest, res) => {
  const status = getAdminBootstrapStatus();
  if (!status.needsBootstrap) {
    res.status(403).json({ error: 'Admin access is already configured. Use Admin Sign-In with your passcode.' });
    return;
  }
  const { passcode } = req.body as { passcode?: string };
  if (!passcode || String(passcode).trim().length < 8) {
    res.status(400).json({ error: 'Choose an admin passcode of at least 8 characters' });
    return;
  }

  const now = nowIso();
  const uid = req.authUser!.id;
  const hash = hashPassword(String(passcode).trim());
  db.exec('BEGIN');
  db.prepare("INSERT OR REPLACE INTO system_settings (key, value, updated_at) VALUES ('admin_passcode_hash', ?, ?)").run(hash, now);
  db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?").run(now, uid);
  logAdminAction(uid, 'ADMIN_BOOTSTRAP_CLAIMED', 'user', uid, 'Initial administrator claimed first-run passcode', getClientIpHash(req));
  db.exec('COMMIT');

  const newToken = signSessionToken(uid, 'admin');
  res.json({ ok: true, token: newToken, ...getSafeUserPayload(uid) });
});

app.post('/api/admin/elevate', requireAuth, (req: AuthedRequest, res) => {
  const { passcode } = req.body as { passcode?: string };
  if (!passcode || !verifyAdminPasscode(String(passcode).trim())) {
    res.status(403).json({ error: 'Invalid admin passcode' });
    return;
  }
  const uid = req.authUser!.id;
  db.prepare("UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?").run(nowIso(), uid);
  logAdminAction(uid, 'ADMIN_ROLE_VERIFIED', 'user', uid, 'Elevated session via server passcode check', getClientIpHash(req));
  const newToken = signSessionToken(uid, 'admin');
  res.json({ ok: true, token: newToken, ...getSafeUserPayload(uid) });
});

app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.unique_user_id, u.email, u.role, u.status, u.email_verified, u.created_at,
           p.username, p.country, w.available_balance, w.pending_balance, w.total_earnings
    FROM users u
    LEFT JOIN profiles p ON p.user_id = u.id
    LEFT JOIN wallets w ON w.user_id = u.id
    WHERE u.id != 'usr_system_platform'
    ORDER BY u.created_at DESC LIMIT 100
  `).all();

  const tasks = db.prepare('SELECT * FROM tasks ORDER BY created_at DESC LIMIT 50').all();
  const taskSubmissions = db.prepare(`
    SELECT s.*, t.title as task_title, t.reward_amount, t.funded_budget, p.username, u.email
    FROM task_submissions s
    JOIN tasks t ON t.id = s.task_id
    JOIN users u ON u.id = s.user_id
    LEFT JOIN profiles p ON p.user_id = s.user_id
    ORDER BY s.created_at DESC LIMIT 60
  `).all();

  const videos = db.prepare(`
    SELECT v.*, p.username, c.title as campaign_title, c.budget_remaining
    FROM videos v
    LEFT JOIN profiles p ON p.user_id = v.user_id
    LEFT JOIN campaigns c ON c.id = v.campaign_id
    ORDER BY v.created_at DESC LIMIT 60
  `).all();

  const campaigns = db.prepare('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 50').all();
  const withdrawals = db.prepare(`
    SELECT w.*, p.username, u.email, u.unique_user_id
    FROM withdrawals w
    LEFT JOIN profiles p ON p.user_id = w.user_id
    LEFT JOIN users u ON u.id = w.user_id
    ORDER BY w.created_at DESC LIMIT 60
  `).all();
  const transactions = db.prepare('SELECT * FROM transactions ORDER BY created_at DESC LIMIT 50').all();
  const games = db.prepare('SELECT * FROM games').all();
  const vipRow = db.prepare("SELECT value FROM system_settings WHERE key = 'vip_plans'").get() as { value: string } | undefined;
  const adminLogs = db.prepare('SELECT * FROM admin_logs ORDER BY created_at DESC LIMIT 60').all();

  const stats = {
    totalUsers: (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE id != 'usr_system_platform'").get() as { cnt: number }).cnt,
    pendingSubmissions: (db.prepare("SELECT COUNT(*) as cnt FROM task_submissions WHERE status = 'pending'").get() as { cnt: number }).cnt,
    pendingVideos: (db.prepare("SELECT COUNT(*) as cnt FROM videos WHERE status = 'submitted'").get() as { cnt: number }).cnt,
    pendingWithdrawals: (db.prepare("SELECT COUNT(*) as cnt FROM withdrawals WHERE status IN ('pending_review', 'approved')").get() as { cnt: number }).cnt,
    activeCampaigns: (db.prepare("SELECT COUNT(*) as cnt FROM campaigns WHERE status = 'active'").get() as { cnt: number }).cnt,
  };

  res.json({
    stats,
    users,
    tasks,
    taskSubmissions,
    videos,
    campaigns,
    withdrawals,
    transactions,
    games,
    vipPlans: vipRow ? JSON.parse(vipRow.value) : [],
    adminLogs,
  });
});

app.post('/api/admin/tasks', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const { title, category, description, instructions, rewardAmount, slots } = req.body as {
    title?: string;
    category?: string;
    description?: string;
    instructions?: string;
    rewardAmount?: number;
    slots?: number;
  };
  const reward = Number(rewardAmount);
  const slotCount = Math.max(1, Math.min(1000, Number(slots) || 10));
  if (!title || !description || !instructions || !Number.isFinite(reward) || reward <= 0) {
    res.status(400).json({ error: 'Title, description, instructions, and positive reward amount are required' });
    return;
  }
  const id = generateId('tsk');
  const funded = Math.round(reward * slotCount * 100) / 100;
  db.prepare(`
    INSERT INTO tasks (id, creator_id, title, category, description, instructions, reward_amount, currency, funded_budget, remaining_slots, requires_proof, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, 1, 'open', ?)
  `).run(
    id,
    req.authUser!.id,
    String(title).trim().slice(0, 120),
    String(category || 'Digital Work').trim().slice(0, 50),
    String(description).trim().slice(0, 800),
    String(instructions).trim().slice(0, 1200),
    Math.round(reward * 100) / 100,
    funded,
    slotCount,
    nowIso()
  );
  logAdminAction(req.authUser!.id, 'TASK_CREATED', 'task', id, `Created task with ${slotCount} slots ($${reward}/task)`, getClientIpHash(req));
  res.status(201).json({ ok: true, id });
});

app.post('/api/admin/submissions/:id/review', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const subId = String(req.params.id);
  const { decision, note } = req.body as { decision?: 'approved' | 'rejected'; note?: string };
  if (decision !== 'approved' && decision !== 'rejected') {
    res.status(400).json({ error: 'Decision must be approved or rejected' });
    return;
  }

  const sub = db.prepare(`
    SELECT s.*, t.reward_amount, t.funded_budget, t.remaining_slots, t.title as task_title
    FROM task_submissions s
    JOIN tasks t ON t.id = s.task_id
    WHERE s.id = ?
  `).get(subId) as {
    id: string;
    task_id: string;
    user_id: string;
    status: string;
    reward_amount: number;
    funded_budget: number;
    remaining_slots: number;
    task_title: string;
  } | undefined;

  if (!sub || sub.status !== 'pending') {
    res.status(404).json({ error: 'Pending submission not found' });
    return;
  }

  const now = nowIso();
  if (decision === 'approved' && sub.funded_budget < sub.reward_amount) {
    res.status(400).json({ error: 'Task funded budget is insufficient to credit this reward' });
    return;
  }

  db.exec('BEGIN');
  db.prepare(`
    UPDATE task_submissions
    SET status = ?, reviewer_note = ?, reviewed_by = ?, reviewed_at = ?
    WHERE id = ?
  `).run(decision, String(note || '').trim().slice(0, 300), req.authUser!.id, now, subId);

  if (decision === 'approved') {
    db.prepare(`
      UPDATE tasks
      SET funded_budget = ROUND(funded_budget - ?, 2),
          remaining_slots = MAX(0, remaining_slots - 1)
      WHERE id = ?
    `).run(sub.reward_amount, sub.task_id);

    db.prepare(`
      UPDATE wallets
      SET pending_balance = MAX(0, ROUND(pending_balance - ?, 2)),
          available_balance = ROUND(available_balance + ?, 2),
          total_earnings = ROUND(total_earnings + ?, 2),
          updated_at = ?
      WHERE user_id = ?
    `).run(sub.reward_amount, sub.reward_amount, sub.reward_amount, now, sub.user_id);

    db.prepare(`
      INSERT INTO transactions (id, user_id, type, amount, currency, status, reference, provider, note, created_at)
      VALUES (?, ?, 'task_reward', ?, 'USD', 'verified', ?, 'MAX WORK Escrow', ?, ?)
    `).run(generateId('txn'), sub.user_id, sub.reward_amount, sub.id, `Verified task: ${sub.task_title}`, now);

    // Qualify pending referral if user email is verified and not flagged for fraud
    const ref = db.prepare(`
      SELECT r.id, r.referrer_user_id, r.anti_fraud_flag, u.email_verified
      FROM referrals r
      JOIN users u ON u.id = r.referred_user_id
      WHERE r.referred_user_id = ? AND r.condition_status IN ('registered', 'email_verified')
    `).get(sub.user_id) as { id: string; referrer_user_id: string; anti_fraud_flag: number; email_verified: number } | undefined;

    if (ref && ref.anti_fraud_flag === 0 && ref.email_verified === 1) {
      const refBonus = 0.5;
      db.prepare(`
        UPDATE referrals
        SET condition_status = 'qualified', reward_amount = ?, qualified_at = ?
        WHERE id = ?
      `).run(refBonus, now, ref.id);
      db.prepare(`
        UPDATE wallets
        SET available_balance = ROUND(available_balance + ?, 2),
            total_earnings = ROUND(total_earnings + ?, 2),
            updated_at = ?
        WHERE user_id = ?
      `).run(refBonus, refBonus, now, ref.referrer_user_id);
      db.prepare(`
        INSERT INTO transactions (id, user_id, type, amount, currency, status, reference, provider, note, created_at)
        VALUES (?, ?, 'referral_bonus', ?, 'USD', 'verified', ?, 'Referral Program', 'Verified referral condition met (email + first approved task)', ?)
      `).run(generateId('txn'), ref.referrer_user_id, refBonus, ref.id, now);
    }
  } else {
    db.prepare(`
      UPDATE wallets
      SET pending_balance = MAX(0, ROUND(pending_balance - ?, 2)),
          updated_at = ?
      WHERE user_id = ?
    `).run(sub.reward_amount, now, sub.user_id);
  }

  logAdminAction(req.authUser!.id, `SUBMISSION_${decision.toUpperCase()}`, 'task_submission', subId, `Reviewed submission for ${sub.task_title}`, getClientIpHash(req));
  db.exec('COMMIT');

  res.json({ ok: true });
});

app.post('/api/admin/videos/:id/review', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const videoId = String(req.params.id);
  const { decision, note } = req.body as { decision?: 'approved' | 'rejected'; note?: string };
  if (decision !== 'approved' && decision !== 'rejected') {
    res.status(400).json({ error: 'Decision must be approved or rejected' });
    return;
  }

  const video = db.prepare(`
    SELECT v.*, c.budget_remaining, c.reward_per_action, c.title as campaign_title
    FROM videos v
    LEFT JOIN campaigns c ON c.id = v.campaign_id
    WHERE v.id = ?
  `).get(videoId) as {
    id: string;
    user_id: string;
    campaign_id: string | null;
    status: string;
    eligible_reward: number;
    budget_remaining: number | null;
    reward_per_action: number | null;
    campaign_title: string | null;
  } | undefined;

  if (!video || video.status !== 'submitted') {
    res.status(404).json({ error: 'Submitted video not found' });
    return;
  }

  const now = nowIso();
  const payout = decision === 'approved' && video.campaign_id && (video.budget_remaining ?? 0) >= (video.reward_per_action ?? 0)
    ? Number(video.reward_per_action || 0)
    : 0;

  db.exec('BEGIN');
  db.prepare('UPDATE videos SET status = ?, reviewer_note = ? WHERE id = ?').run(decision, String(note || '').trim().slice(0, 300), videoId);

  if (decision === 'approved' && payout > 0 && video.campaign_id) {
    db.prepare('UPDATE campaigns SET budget_remaining = ROUND(budget_remaining - ?, 2), clicks = clicks + 1 WHERE id = ?').run(payout, video.campaign_id);
    db.prepare(`
      UPDATE wallets
      SET available_balance = ROUND(available_balance + ?, 2),
          total_earnings = ROUND(total_earnings + ?, 2),
          updated_at = ?
      WHERE user_id = ?
    `).run(payout, payout, now, video.user_id);
    db.prepare(`
      INSERT INTO transactions (id, user_id, type, amount, currency, status, reference, provider, note, created_at)
      VALUES (?, ?, 'video_campaign_reward', ?, 'USD', 'verified', ?, 'Campaign Escrow', ?, ?)
    `).run(generateId('txn'), video.user_id, payout, videoId, `Approved video for ${video.campaign_title || 'campaign'}`, now);
  }
  logAdminAction(req.authUser!.id, `VIDEO_${decision.toUpperCase()}`, 'video', videoId, `Video review (${decision})`, getClientIpHash(req));
  db.exec('COMMIT');
  res.json({ ok: true });
});

app.post('/api/admin/users/:id/status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const targetId = String(req.params.id);
  const { status } = req.body as { status?: 'active' | 'suspended' };
  if (status !== 'active' && status !== 'suspended') {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  if (targetId === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot suspend your own active admin account' });
    return;
  }
  db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), targetId);
  logAdminAction(req.authUser!.id, `USER_${status.toUpperCase()}`, 'user', targetId, `Account status updated to ${status}`, getClientIpHash(req));
  res.json({ ok: true });
});

app.post('/api/admin/campaigns/:id/status', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const campId = String(req.params.id);
  const { status, fundBudget } = req.body as { status?: string; fundBudget?: boolean };
  const cleanStatus = String(status || '');
  if (!['active', 'paused', 'completed'].includes(cleanStatus)) {
    res.status(400).json({ error: 'Invalid campaign status' });
    return;
  }
  const camp = db.prepare('SELECT budget_total, budget_remaining FROM campaigns WHERE id = ?').get(campId) as { budget_total: number; budget_remaining: number } | undefined;
  if (!camp) {
    res.status(404).json({ error: 'Campaign not found' });
    return;
  }
  const newRemaining = fundBudget && camp.budget_remaining === 0 ? camp.budget_total : camp.budget_remaining;
  db.prepare('UPDATE campaigns SET status = ?, budget_remaining = ? WHERE id = ?').run(cleanStatus, newRemaining, campId);
  logAdminAction(req.authUser!.id, 'CAMPAIGN_UPDATED', 'campaign', campId, `Status set to ${cleanStatus}`, getClientIpHash(req));
  res.json({ ok: true });
});

app.post('/api/admin/withdrawals/:id/review', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const withdrawalId = String(req.params.id);
  const { action, adminNote, mpesaReference } = req.body as {
    action?: 'approve' | 'process' | 'reject';
    adminNote?: string;
    mpesaReference?: string;
  };

  if (action !== 'approve' && action !== 'process' && action !== 'reject') {
    res.status(400).json({ error: 'Action must be approve, process, or reject' });
    return;
  }

  const wd = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(withdrawalId) as {
    id: string;
    user_id: string;
    amount: number;
    amount_usd: number;
    currency: string;
    payment_method: string;
    destination_masked: string;
    status: string;
  } | undefined;

  if (!wd) {
    res.status(404).json({ error: 'Withdrawal request not found' });
    return;
  }

  const now = nowIso();
  const cleanNote = String(adminNote || '').trim().slice(0, 300);
  const cleanRef = String(mpesaReference || '').trim().slice(0, 80);

  if (action === 'approve') {
    if (wd.status !== 'pending_review') {
      res.status(400).json({ error: 'Only pending withdrawal requests can be approved' });
      return;
    }
    db.exec('BEGIN');
    db.prepare("UPDATE withdrawals SET status = 'approved', admin_note = ?, reviewed_at = ? WHERE id = ?").run(
      cleanNote || 'Approved for M-Pesa disbursement',
      now,
      withdrawalId
    );
    db.prepare(`
      INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
      VALUES (?, ?, 'M-Pesa Withdrawal Approved', ?, 'wallet', 0, ?)
    `).run(
      generateId('ntf'),
      wd.user_id,
      `Your M-Pesa withdrawal of ${wd.amount.toFixed(2)} ${wd.currency} to ${wd.destination_masked} was approved and is queued for payment processing.`,
      now
    );
    logAdminAction(req.authUser!.id, 'WITHDRAWAL_APPROVED', 'withdrawal', withdrawalId, `Approved ${wd.amount} ${wd.currency}`, getClientIpHash(req));
    db.exec('COMMIT');
    res.json({ ok: true });
    return;
  }

  if (action === 'process') {
    if (wd.status !== 'pending_review' && wd.status !== 'approved') {
      res.status(400).json({ error: 'Only pending or approved withdrawals can be marked processed' });
      return;
    }
    if (!cleanRef || cleanRef.length < 4) {
      res.status(400).json({ error: 'Enter the M-Pesa transaction reference to mark this payout processed' });
      return;
    }
    db.exec('BEGIN');
    db.prepare(`
      UPDATE withdrawals
      SET status = 'processed', mpesa_reference = ?, admin_note = ?, reviewed_at = COALESCE(reviewed_at, ?), processed_at = ?
      WHERE id = ?
    `).run(cleanRef, cleanNote || `M-Pesa Ref: ${cleanRef}`, now, now, withdrawalId);
    db.prepare(`
      UPDATE transactions
      SET status = 'verified', note = ?
      WHERE reference = ? AND type = 'withdrawal'
    `).run(`M-Pesa paid (${wd.amount.toFixed(2)} ${wd.currency}) · Ref: ${cleanRef}`, withdrawalId);
    db.prepare(`
      INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
      VALUES (?, ?, 'M-Pesa Payment Processed', ?, 'wallet', 0, ?)
    `).run(
      generateId('ntf'),
      wd.user_id,
      `Your M-Pesa payout of ${wd.amount.toFixed(2)} ${wd.currency} to ${wd.destination_masked} has been processed (Ref: ${cleanRef}).`,
      now
    );
    logAdminAction(req.authUser!.id, 'WITHDRAWAL_PROCESSED', 'withdrawal', withdrawalId, `Processed M-Pesa payout ${wd.amount} ${wd.currency} (Ref: ${cleanRef})`, getClientIpHash(req));
    db.exec('COMMIT');
    res.json({ ok: true });
    return;
  }

  // Reject & atomically refund reserved USD back to user's available_balance
  if (wd.status !== 'pending_review' && wd.status !== 'approved') {
    res.status(400).json({ error: 'Only pending or approved withdrawals can be rejected' });
    return;
  }

  db.exec('BEGIN');
  db.prepare("UPDATE withdrawals SET status = 'rejected', admin_note = ?, reviewed_at = ? WHERE id = ?").run(
    cleanNote || 'Withdrawal rejected by moderator; funds returned to wallet',
    now,
    withdrawalId
  );
  if (wd.amount_usd > 0) {
    db.prepare('UPDATE wallets SET available_balance = ROUND(available_balance + ?, 2), updated_at = ? WHERE user_id = ?').run(
      wd.amount_usd,
      now,
      wd.user_id
    );
  }
  db.prepare("UPDATE transactions SET status = 'rejected', note = ? WHERE reference = ? AND type = 'withdrawal'").run(
    `M-Pesa withdrawal rejected & refunded ($${wd.amount_usd.toFixed(2)} USD)`,
    withdrawalId
  );
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, message, category, is_read, created_at)
    VALUES (?, ?, 'M-Pesa Withdrawal Rejected', ?, 'wallet', 0, ?)
  `).run(
    generateId('ntf'),
    wd.user_id,
    `Your M-Pesa withdrawal of ${wd.amount.toFixed(2)} ${wd.currency} was rejected (${cleanNote || 'Policy check'}). $${wd.amount_usd.toFixed(2)} USD returned to Available Balance.`,
    now
  );
  logAdminAction(req.authUser!.id, 'WITHDRAWAL_REJECTED', 'withdrawal', withdrawalId, `Rejected & refunded $${wd.amount_usd}`, getClientIpHash(req));
  db.exec('COMMIT');
  res.json({ ok: true });
});

app.post('/api/admin/games/:id/pool', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const gameId = String(req.params.id);
  const { rewardPoolFunded, sponsorName } = req.body as { rewardPoolFunded?: number; sponsorName?: string };
  const amount = Math.max(0, Number(rewardPoolFunded) || 0);
  db.prepare('UPDATE games SET reward_pool_funded = ?, sponsor_name = ? WHERE id = ?').run(
    Math.round(amount * 100) / 100,
    String(sponsorName || (amount > 0 ? 'Verified Sponsor Pool' : 'No Active Sponsor Pool (Points Mode)')).trim().slice(0, 80),
    gameId
  );
  logAdminAction(req.authUser!.id, 'GAME_POOL_UPDATED', 'game', gameId, `Updated game sponsor pool to $${amount}`, getClientIpHash(req));
  res.json({ ok: true });
});

app.put('/api/admin/vip-plans', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
  const { plans } = req.body as { plans?: unknown[] };
  if (!Array.isArray(plans) || plans.length === 0) {
    res.status(400).json({ error: 'At least one VIP plan is required' });
    return;
  }
  db.prepare("INSERT OR REPLACE INTO system_settings (key, value, updated_at) VALUES ('vip_plans', ?, ?)").run(
    JSON.stringify(plans),
    nowIso()
  );
  logAdminAction(req.authUser!.id, 'VIP_PLANS_UPDATED', 'system_settings', 'vip_plans', `Updated ${plans.length} VIP plan definitions`, getClientIpHash(req));
  res.json({ ok: true });
});

// ---------- VITE / STATIC SERVING ----------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAX WORK server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MAX WORK server:', err);
  process.exit(1);
});

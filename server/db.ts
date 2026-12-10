import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'maxwork.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const schemaPath = path.resolve(process.cwd(), 'database', 'schema.sql');
if (fs.existsSync(schemaPath)) {
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
}

// Ensure existing withdrawals table includes M-Pesa processing & refund columns
const wdCols = db.prepare('PRAGMA table_info(withdrawals)').all() as Array<{ name: string }>;
const wdColNames = new Set(wdCols.map((c) => c.name));
if (!wdColNames.has('amount_usd')) {
  db.exec('ALTER TABLE withdrawals ADD COLUMN amount_usd REAL NOT NULL DEFAULT 0;');
}
if (!wdColNames.has('destination_full')) {
  db.exec("ALTER TABLE withdrawals ADD COLUMN destination_full TEXT NOT NULL DEFAULT '';");
}
if (!wdColNames.has('mpesa_reference')) {
  db.exec("ALTER TABLE withdrawals ADD COLUMN mpesa_reference TEXT NOT NULL DEFAULT '';");
}
if (!wdColNames.has('processed_at')) {
  db.exec('ALTER TABLE withdrawals ADD COLUMN processed_at TEXT;');
}

// Ensure existing users table includes Google OAuth identity columns & unique constraint
const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
const userColNames = new Set(userCols.map((c) => c.name));
if (!userColNames.has('google_uid')) {
  db.exec('ALTER TABLE users ADD COLUMN google_uid TEXT;');
}
if (!userColNames.has('auth_provider')) {
  db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'password';");
}
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_uid
  ON users(google_uid)
  WHERE google_uid IS NOT NULL;
`);

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`maxwork_ip:${ip}`).digest('hex').slice(0, 24);
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function maskDestination(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 6) return '***';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

// Seed structural marketplace connectors & platform baseline items (NO invented earnings or transactions)
export function ensurePlatformCatalog(): void {
  const seededFlag = db.prepare('SELECT value FROM system_settings WHERE key = ?').get('catalog_seeded') as { value: string } | undefined;
  if (seededFlag) return;

  const now = nowIso();
  const systemId = 'usr_system_platform';

  // Ensure system publisher identity exists for catalog listings (disabled login)
  db.prepare(`
    INSERT OR IGNORE INTO users (id, unique_user_id, email, password_hash, role, status, email_verified, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'admin', 'active', 1, ?, ?)
  `).run(systemId, 'MW-SYSTEM', 'platform@maxwork.local', 'DISABLED_LOGIN_ACCOUNT', now, now);

  db.prepare(`
    INSERT OR IGNORE INTO profiles (user_id, username, full_name, country, language, avatar_url, bio, skills_json, referral_code, updated_at)
    VALUES (?, 'maxwork_desk', 'MAX WORK Operations', 'Mozambique', 'en', '', 'Official MAX WORK verified task & campaign publisher.', '["Digital Operations","Verification"]', 'MWOFFICIAL', ?)
  `).run(systemId, now);

  // 1. Jobs (Real applyable marketplace postings)
  const insertJob = db.prepare(`
    INSERT OR IGNORE INTO jobs (id, employer_id, title, company, category, location_type, country_scope, pay_display, currency, description, requirements, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
  `);
  insertJob.run(
    'job_pt_en_qa',
    systemId,
    'Portuguese & English Content Quality Reviewer',
    'Lusophone Digital Media',
    'Localization & QA',
    'Remote',
    'Mozambique, Portugal, Brazil, Global',
    '12–18 USD / hr (Contract)',
    'USD',
    'Evaluate short-form creator captions, product descriptions, and community guidelines across Portuguese and English campaigns.',
    'Fluency in Portuguese and English. Reliable internet connection. Attention to editorial accuracy.',
    now
  );
  insertJob.run(
    'job_chichewa_trans',
    systemId,
    'Chichewa Audio & Text Localization Specialist',
    'Zambezi Language Collective',
    'Translation',
    'Remote',
    'Malawi, Mozambique, Zambia',
    '15 USD / task batch',
    'USD',
    'Translate onboarding prompts, mobile app labels, and community tutorials from English into natural Chichewa.',
    'Native or professional Chichewa proficiency. Prior translation or subtitling experience preferred.',
    now
  );
  insertJob.run(
    'job_video_mod',
    systemId,
    'Junior Short-Form Video Campaign Moderator',
    'Kuro Studio Global',
    'Media Operations',
    'Remote',
    'International',
    '450 USD / mo (Part-Time)',
    'USD',
    'Review creator video submissions against sponsor briefs, aspect ratio checklists, and brand safety rules.',
    'Familiarity with vertical video formats and creator compliance standards.',
    now
  );

  // 2. Tasks (Structured micro-work with proof review; funded_budget starts at 0 unless funded by admin/sponsor)
  const insertTask = db.prepare(`
    INSERT OR IGNORE INTO tasks (id, creator_id, title, category, description, instructions, reward_amount, currency, funded_budget, remaining_slots, requires_proof, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'open', ?)
  `);
  insertTask.run(
    'task_ux_audit',
    systemId,
    'Mobile Onboarding Usability Audit (3-Screen Flow)',
    'Product Testing',
    'Test a mobile web checkout flow and write a structured 100-word friction report with screenshot proof.',
    '1. Open the test brief. 2. Record any unclear labels or slow steps. 3. Submit your written report and screenshot link for admin verification.',
    2.50,
    'USD',
    25.00,
    10,
    now
  );
  insertTask.run(
    'task_locale_check',
    systemId,
    'Portuguese / Chichewa Terminology Verification',
    'Localization',
    'Verify 15 UI labels in Portuguese or Chichewa for natural phrasing and regional accuracy.',
    'Review the provided glossary terms, suggest corrections in the submission form, and include language region notes.',
    1.75,
    'USD',
    17.50,
    10,
    now
  );
  insertTask.run(
    'task_creator_brief',
    systemId,
    'Creator Channel Readiness Checklist',
    'Creator Ops',
    'Audit your social channel bio, link placement, and content format compliance before applying to brand video briefs.',
    'Submit your channel URL and confirm 3 checklist items in the proof field.',
    1.00,
    'USD',
    10.00,
    10,
    now
  );

  // 3. Campaigns (Video & Ad campaigns)
  const insertCampaign = db.prepare(`
    INSERT OR IGNORE INTO campaigns (id, advertiser_id, title, brand_name, campaign_type, requirements, thumbnail_url, budget_total, budget_remaining, reward_per_action, currency, impressions, clicks, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'active', ?)
  `);
  insertCampaign.run(
    'camp_fintech_vid',
    systemId,
    'Mobile Wallet Security Explainer (30–60s Video)',
    'PaySafe Africa',
    'video',
    'Original 1080p vertical or landscape video explaining two-factor wallet protection. Must include clear voiceover in EN, PT, or NY.',
    '/src/assets/images/campaign_fintech_review_1796843689096.jpg',
    150.00,
    150.00,
    15.00,
    'USD',
    now
  );
  insertCampaign.run(
    'camp_creator_gear',
    systemId,
    'Studio Setup & Creator Productivity Showcase',
    'Kuro Gear',
    'video',
    'Original 45-second video showing your mobile or desktop digital work setup and workflow tips. No stock footage.',
    '/src/assets/images/campaign_video_creator_1796843689927.jpg',
    120.00,
    120.00,
    12.00,
    'USD',
    now
  );

  // 4. Freelance Services (Initial verified service showcase by platform studio)
  db.prepare(`
    INSERT OR IGNORE INTO freelance_services (id, freelancer_id, title, category, description, price_amount, currency, delivery_days, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'USD', ?, 'active', ?)
  `).run(
    'srv_bilingual_copy',
    systemId,
    'English to Portuguese & Chichewa App Localization Pack',
    'Translation & Copy',
    'Complete UI string localization and cultural QA review up to 1,500 words with glossary delivery.',
    45.00,
    3,
    now
  );

  // 5. Surveys (Explicitly labeled as requiring external provider integration)
  const insertSurvey = db.prepare(`
    INSERT OR IGNORE INTO surveys (id, provider_name, integration_status, title, category, eligibility_countries, estimated_minutes, reward_amount, currency, status, external_url)
    VALUES (?, ?, 'requires_external_api', ?, ?, ?, ?, ?, 'USD', 'requires_integration', '')
  `);
  insertSurvey.run(
    'surv_bitlabs_01',
    'BitLabs SDK (External Integration)',
    'Mobile Banking & Digital Payments Habits Study',
    'Fintech Research',
    'Mozambique, South Africa, Kenya, Portugal, Global',
    8,
    0.85
  );
  insertSurvey.run(
    'surv_cpx_02',
    'CPX Research API (External Integration)',
    'Creator Economy & Remote Work Tools Pulse',
    'Market Insights',
    'Global (EN / PT)',
    12,
    1.20
  );
  insertSurvey.run(
    'surv_pollfish_03',
    'Pollfish Network (External Integration)',
    'Regional Telecom & Data Pricing Feedback',
    'Consumer Telecom',
    'Mozambique, Malawi, Angola',
    5,
    0.55
  );

  // 6. Max Games (Points, levels, missions — reward_pool_funded = 0 by default; no guaranteed earnings)
  const insertGame = db.prepare(`
    INSERT OR IGNORE INTO games (id, title, mission_title, sponsor_name, reward_pool_funded, currency, points_per_clear, level_target, status, emblem_url)
    VALUES (?, ?, ?, ?, ?, 'USD', ?, ?, 'active', ?)
  `);
  insertGame.run(
    'game_cipher_sprint',
    'Cipher Grid Sprint',
    'Clear 3 sequential number matrices under 20 seconds',
    'No Active Sponsor Pool (Points Mode)',
    0,
    50,
    3,
    '/src/assets/images/maxgames_crest_emblem_1796843688678.jpg'
  );
  insertGame.run(
    'game_precision_pulse',
    'Precision Sequence Match',
    'Complete 5 pattern memory rounds without a miss',
    'No Active Sponsor Pool (Points Mode)',
    0,
    75,
    5,
    '/src/assets/images/maxgames_crest_emblem_1796843688678.jpg'
  );

  // 7. System Settings (VIP plans config & payment gateway flags)
  const vipPlans = [
    {
      code: 'starter_plus',
      name: 'Creator Plus',
      priceUsd: 9.0,
      priceMzn: 575,
      billingCycle: 'Monthly (Manual Renewal)',
      benefits: [
        'Priority queue for manual task submission review',
        'Up to 10 video campaign submissions per month',
        'Reduced freelance platform service fee (8% vs 12%)',
        'CSV export for personal ledger & tax records',
      ],
      disclaimer: 'VIP membership provides productivity tools and lower service fees only. It does not guarantee income, tasks, or approvals.',
    },
    {
      code: 'pro_creator',
      name: 'Pro Studio',
      priceUsd: 24.0,
      priceMzn: 1530,
      billingCycle: 'Monthly (Manual Renewal)',
      benefits: [
        'Unlimited video campaign submissions & brief alerts',
        'Featured placement in Freelance Marketplace listings',
        'Reduced freelance platform service fee (5%)',
        'Dedicated support escalation channel',
      ],
      disclaimer: 'VIP membership provides productivity tools and visibility features only. It does not guarantee income or earnings.',
    },
  ];
  db.prepare(`
    INSERT OR IGNORE INTO system_settings (key, value, updated_at)
    VALUES ('vip_plans', ?, ?)
  `).run(JSON.stringify(vipPlans), now);

  db.prepare(`
    INSERT OR IGNORE INTO system_settings (key, value, updated_at)
    VALUES ('catalog_seeded', '1', ?)
  `).run(now);
}

ensurePlatformCatalog();

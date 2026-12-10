export type Language = 'en' | 'pt' | 'ny';

export type NavTab =
  | 'home'
  | 'jobs'
  | 'videos'
  | 'tasks'
  | 'freelance'
  | 'surveys'
  | 'ads'
  | 'referrals'
  | 'games'
  | 'wallet'
  | 'vip'
  | 'profile'
  | 'admin';

export interface UserAccount {
  id: string;
  unique_user_id: string;
  email: string;
  auth_provider?: 'password' | 'google' | 'password_and_google';
  role: 'user' | 'advertiser' | 'admin';
  status: 'active' | 'suspended';
  email_verified: number;
  created_at: string;
}

export interface UserProfile {
  user_id: string;
  username: string;
  full_name: string;
  country: string;
  language: Language;
  avatar_url: string;
  bio: string;
  skills: string[];
  referral_code: string;
  referred_by_user_id: string | null;
  updated_at: string;
}

export interface WalletRecord {
  user_id: string;
  available_balance: number;
  pending_balance: number;
  total_earnings: number;
  currency: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  is_read: number;
  created_at: string;
}

export interface JobPosting {
  id: string;
  title: string;
  company: string;
  category: string;
  location_type: string;
  country_scope: string;
  pay_display: string;
  currency: string;
  description: string;
  requirements: string;
  status: string;
  created_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string;
  job_title: string;
  company: string;
  cover_note: string;
  portfolio_url: string;
  status: string;
  created_at: string;
}

export interface WorkTask {
  id: string;
  title: string;
  category: string;
  description: string;
  instructions: string;
  reward_amount: number;
  currency: string;
  funded_budget: number;
  remaining_slots: number;
  requires_proof: number;
  status: string;
  created_at: string;
}

export interface TaskSubmission {
  id: string;
  task_id: string;
  task_title: string;
  reward_amount: number;
  currency: string;
  proof_text: string;
  proof_file_name: string;
  proof_url: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewer_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export interface CampaignItem {
  id: string;
  advertiser_id: string;
  title: string;
  brand_name: string;
  campaign_type: 'video' | 'ad_banner' | 'sponsored_task';
  requirements: string;
  thumbnail_url: string;
  budget_total: number;
  budget_remaining: number;
  reward_per_action: number;
  currency: string;
  impressions: number;
  clicks: number;
  status: string;
  created_at: string;
}

export interface VideoSubmission {
  id: string;
  user_id: string;
  campaign_id: string | null;
  campaign_title: string | null;
  brand_name: string | null;
  title: string;
  description: string;
  video_url: string;
  file_name: string;
  duration_sec: number;
  status: 'uploaded' | 'submitted' | 'approved' | 'rejected';
  eligible_reward: number;
  currency: string;
  reviewer_note: string;
  created_at: string;
}

export interface FreelanceService {
  id: string;
  freelancer_id: string;
  username: string;
  country: string;
  title: string;
  category: string;
  description: string;
  price_amount: number;
  currency: string;
  delivery_days: number;
  status: string;
  created_at: string;
}

export interface FreelanceOrder {
  id: string;
  service_id: string;
  service_title: string;
  client_id: string;
  client_username: string;
  freelancer_id: string;
  freelancer_username: string;
  proposal_note: string;
  agreed_amount: number;
  currency: string;
  deliverable_note: string;
  deliverable_url: string;
  status: 'proposal' | 'in_progress' | 'delivered' | 'completed' | 'disputed';
  payment_verified: number;
  created_at: string;
  updated_at: string;
}

export interface SurveyItem {
  id: string;
  provider_name: string;
  integration_status: string;
  title: string;
  category: string;
  eligibility_countries: string;
  estimated_minutes: number;
  reward_amount: number;
  currency: string;
  status: string;
}

export interface ReferralRecord {
  id: string;
  condition_status: string;
  reward_amount: number;
  currency: string;
  anti_fraud_flag: number;
  created_at: string;
  qualified_at: string | null;
  referred_username: string;
  referred_country: string;
  email_verified: number;
}

export interface GameDefinition {
  id: string;
  title: string;
  mission_title: string;
  sponsor_name: string;
  reward_pool_funded: number;
  currency: string;
  points_per_clear: number;
  level_target: number;
  status: string;
  emblem_url: string;
}

export interface GameProgressRecord {
  id: string;
  game_id: string;
  points: number;
  level: number;
  missions_completed: number;
  updated_at: string;
}

export interface TransactionRecord {
  id: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  reference: string;
  provider: string;
  note: string;
  created_at: string;
}

export interface WithdrawalRecord {
  id: string;
  amount: number;
  amount_usd: number;
  currency: string;
  payment_method: string;
  destination_masked: string;
  mpesa_reference: string;
  status: string;
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
  processed_at: string | null;
}

export interface VipPlan {
  code: string;
  name: string;
  priceUsd: number;
  priceMzn: number;
  billingCycle: string;
  benefits: string[];
  disclaimer: string;
}

export interface IntegrationStatusMap {
  binanceUsdtBep20: { configured: boolean; testedAndVerified: boolean; label: string; requiredEnv: string[] };
  mpesa: { configured: boolean; testedAndVerified: boolean; label: string; minWithdrawalMzn: number; requiredEnv: string[] };
  emola: { configured: boolean; testedAndVerified: boolean; label: string; minWithdrawalMzn: number; requiredEnv: string[] };
  emailSmtp: { configured: boolean; label: string; requiredEnv: string[] };
  surveysApi: { configured: boolean; label: string; note: string };
}

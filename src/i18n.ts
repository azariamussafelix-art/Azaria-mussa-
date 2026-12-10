import type { Language } from './types';

interface Dictionary {
  slogan: string;
  nav: {
    home: string;
    jobs: string;
    videos: string;
    tasks: string;
    wallet: string;
    profile: string;
    freelance: string;
    surveys: string;
    ads: string;
    referrals: string;
    games: string;
    vip: string;
    admin: string;
  };
  auth: {
    signIn: string;
    register: string;
    forgotPassword: string;
    email: string;
    username: string;
    fullName: string;
    password: string;
    country: string;
    language: string;
    referralOptional: string;
    createAccount: string;
    backToLogin: string;
    sendReset: string;
    signOut: string;
    verifyEmail: string;
    verifiedBadge: string;
    unverifiedNotice: string;
    continueWithGoogle: string;
    orUseEmailPassword: string;
    googleAutoProfileNote: string;
  };
  dashboard: {
    heroTitle: string;
    heroSubtitle: string;
    availableBalance: string;
    totalEarnings: string;
    pendingEarnings: string;
    completedTasks: string;
    latestJobs: string;
    featuredVideos: string;
    dailyOpportunities: string;
    referralStats: string;
    openWorkspace: string;
  };
  wallet: {
    title: string;
    subtitle: string;
    available: string;
    pending: string;
    totalEarned: string;
    withdrawHeading: string;
    mozambiqueRule: string;
    integrationWarning: string;
    transactions: string;
    withdrawals: string;
    noTransactions: string;
  };
  common: {
    submit: string;
    cancel: string;
    save: string;
    loading: string;
    requiresIntegration: string;
    noGuaranteedEarnings: string;
    viewAll: string;
  };
}

export const TRANSLATIONS: Record<Language, Dictionary> = {
  en: {
    slogan: 'WORK • EARN • GROW',
    nav: {
      home: 'Home',
      jobs: 'Jobs',
      videos: 'Videos',
      tasks: 'Tasks',
      wallet: 'Wallet',
      profile: 'Profile',
      freelance: 'Freelance',
      surveys: 'Surveys',
      ads: 'Advertisements',
      referrals: 'Referrals',
      games: 'Max Games',
      vip: 'VIP',
      admin: 'Admin',
    },
    auth: {
      signIn: 'Sign In',
      register: 'Create Account',
      forgotPassword: 'Forgot Password',
      email: 'Email Address',
      username: 'Username',
      fullName: 'Full Name',
      password: 'Password',
      country: 'Country',
      language: 'Preferred Language',
      referralOptional: 'Referral Code (Optional)',
      createAccount: 'Join MAX WORK',
      backToLogin: 'Back to Sign In',
      sendReset: 'Request Password Reset',
      signOut: 'Sign Out',
      verifyEmail: 'Verify Email',
      verifiedBadge: 'Email Verified',
      unverifiedNotice: 'Verify your email to submit paid tasks and qualify referral milestones.',
      continueWithGoogle: 'Continue with Google',
      orUseEmailPassword: 'or use email and password',
      googleAutoProfileNote: 'Your unique MAX WORK profile is created and saved automatically on first Google sign-in.',
    },
    dashboard: {
      heroTitle: 'International Digital Work & Verified Earnings',
      heroSubtitle: 'Complete structured tasks, submit original campaign videos, deliver freelance milestones, and manage payouts transparently.',
      availableBalance: 'Available Balance',
      totalEarnings: 'Total Earnings',
      pendingEarnings: 'Pending Earnings',
      completedTasks: 'Completed Tasks',
      latestJobs: 'Latest Jobs',
      featuredVideos: 'Featured Video Campaigns',
      dailyOpportunities: 'Daily Task Opportunities',
      referralStats: 'Referral Statistics',
      openWorkspace: 'Open Workspace',
    },
    wallet: {
      title: 'Wallet & M-Pesa Withdrawals',
      subtitle: 'Real-time ledger balances, M-Pesa payout requests, and payment status tracking.',
      available: 'Available Balance',
      pending: 'Pending Balance',
      totalEarned: 'Total Earnings',
      withdrawHeading: 'Withdraw via M-Pesa (Mozambique)',
      mozambiqueRule: 'M-Pesa is currently the active withdrawal method (minimum 500 MT). Additional methods (e-Mola, Binance USDT BEP20) will be added later.',
      integrationWarning: 'Requests are reviewed, approved, and processed by platform administrators. Rejected requests automatically refund your wallet balance.',
      transactions: 'Transaction Ledger',
      withdrawals: 'Withdrawal Status Tracker',
      noTransactions: 'No verified transactions recorded yet.',
    },
    common: {
      submit: 'Submit',
      cancel: 'Cancel',
      save: 'Save Changes',
      loading: 'Loading...',
      requiresIntegration: 'External Integration Required',
      noGuaranteedEarnings: 'No guaranteed earnings',
      viewAll: 'View All',
    },
  },
  pt: {
    slogan: 'WORK • EARN • GROW',
    nav: {
      home: 'Início',
      jobs: 'Empregos',
      videos: 'Vídeos',
      tasks: 'Tarefas',
      wallet: 'Carteira',
      profile: 'Perfil',
      freelance: 'Freelance',
      surveys: 'Pesquisas',
      ads: 'Anúncios',
      referrals: 'Indicações',
      games: 'Max Games',
      vip: 'VIP',
      admin: 'Admin',
    },
    auth: {
      signIn: 'Entrar',
      register: 'Criar Conta',
      forgotPassword: 'Esqueceu a Senha',
      email: 'Endereço de Email',
      username: 'Nome de Utilizador',
      fullName: 'Nome Completo',
      password: 'Senha',
      country: 'País',
      language: 'Idioma Preferido',
      referralOptional: 'Código de Indicação (Opcional)',
      createAccount: 'Registar no MAX WORK',
      backToLogin: 'Voltar ao Login',
      sendReset: 'Solicitar Redefinição',
      signOut: 'Terminar Sessão',
      verifyEmail: 'Verificar Email',
      verifiedBadge: 'Email Verificado',
      unverifiedNotice: 'Verifique o seu email para enviar tarefas e validar indicações.',
      continueWithGoogle: 'Continuar com Google',
      orUseEmailPassword: 'ou usar e-mail e palavra-passe',
      googleAutoProfileNote: 'O seu perfil único MAX WORK é criado e guardado automaticamente após o primeiro registo com Google.',
    },
    dashboard: {
      heroTitle: 'Trabalho Digital Internacional e Ganhos Verificados',
      heroSubtitle: 'Conclua tarefas estruturadas, envie vídeos originais para campanhas, entregue projetos freelance e acompanhe saldos com transparência.',
      availableBalance: 'Saldo Disponível',
      totalEarnings: 'Ganhos Totais',
      pendingEarnings: 'Saldo Pendente',
      completedTasks: 'Tarefas Concluídas',
      latestJobs: 'Últimas Vagas',
      featuredVideos: 'Campanhas de Vídeo em Destaque',
      dailyOpportunities: 'Oportunidades Diárias',
      referralStats: 'Estatísticas de Indicação',
      openWorkspace: 'Abrir Secção',
    },
    wallet: {
      title: 'Carteira e Levantamentos M-Pesa',
      subtitle: 'Saldos reais, pedidos de levantamento via M-Pesa e acompanhamento do estado de pagamento.',
      available: 'Saldo Disponível',
      pending: 'Saldo Pendente',
      totalEarned: 'Ganhos Totais',
      withdrawHeading: 'Levantar via M-Pesa (Moçambique)',
      mozambiqueRule: 'O M-Pesa é atualmente o método de levantamento ativo (mínimo 500 MT). Outros métodos (e-Mola, Binance USDT BEP20) serão adicionados posteriormente.',
      integrationWarning: 'Os pedidos são analisados, aprovados e processados pelo administrador. Pedidos rejeitados devolvem automaticamente o valor ao seu saldo.',
      transactions: 'Histórico de Transações',
      withdrawals: 'Estado dos Levantamentos',
      noTransactions: 'Ainda não existem transações verificadas.',
    },
    common: {
      submit: 'Enviar',
      cancel: 'Cancelar',
      save: 'Guardar Alterações',
      loading: 'A carregar...',
      requiresIntegration: 'Requer Integração Externa',
      noGuaranteedEarnings: 'Sem ganhos garantidos',
      viewAll: 'Ver Tudo',
    },
  },
  ny: {
    slogan: 'WORK • EARN • GROW',
    nav: {
      home: 'Poyamba',
      jobs: 'Ntchito',
      videos: 'Mavidiyo',
      tasks: 'Ntchito Zazing’ono',
      wallet: 'Chikwama',
      profile: 'Mbiri Yanga',
      freelance: 'Za Luso',
      surveys: 'Mafunso',
      ads: 'Zotsatsa',
      referrals: 'Kuitana Anzanu',
      games: 'Max Games',
      vip: 'VIP',
      admin: 'Admin',
    },
    auth: {
      signIn: 'Lowani',
      register: 'Pangani Akaunti',
      forgotPassword: 'Ndaiwala Mawu Achinsinsi',
      email: 'Imelo',
      username: 'Dzina la Wogwiritsa',
      fullName: 'Dzina Lonse',
      password: 'Mawu Achinsinsi',
      country: 'Dziko',
      language: 'Chilankhulo',
      referralOptional: 'Khodi yoitana (Ngati ilipo)',
      createAccount: 'Lowani ku MAX WORK',
      backToLogin: 'Bwererani ku Kulowa',
      sendReset: 'Pemphani Kusintha Mawu',
      signOut: 'Tulukani',
      verifyEmail: 'Tsimikizirani Imelo',
      verifiedBadge: 'Imelo Yatsimikizidwa',
      unverifiedNotice: 'Tsimikizirani imelo yanu kuti mutumize ntchito ndi kupeza mphotho zovomerezeka.',
      continueWithGoogle: 'Pitirizani ndi Google',
      orUseEmailPassword: 'kapena gwiritsani ntchito imelo ndi mawu achinsinsi',
      googleAutoProfileNote: 'Mbiri yanu yapadera ya MAX WORK imasungidwa yokha mukalowa ndi Google koyamba.',
    },
    dashboard: {
      heroTitle: 'Ntchito za Pa Intaneti ndi Malipiro Ovomerezeka',
      heroSubtitle: 'Gwirani ntchito zolondola, tumizani mavidiyo anu a makampani, gwirani ntchito za luso, ndi kuyang’anira ndalama zanu mosabisa.',
      availableBalance: 'Ndalama Zilipo',
      totalEarnings: 'Zopeza Zonse',
      pendingEarnings: 'Zikudikira',
      completedTasks: 'Ntchito Zatha',
      latestJobs: 'Ntchito Zatsopano',
      featuredVideos: 'Kampeni za Mavidiyo',
      dailyOpportunities: 'Mwayi wa Tsiku',
      referralStats: 'Ziwerengero za Kuitana',
      openWorkspace: 'Tsegulani',
    },
    wallet: {
      title: 'Chikwama ndi Kutulutsa kwa M-Pesa',
      subtitle: 'Ndalama zenizeni, kupempha M-Pesa, ndi kutsata momwe malipiro akuyendera.',
      available: 'Ndalama Zilipo',
      pending: 'Zikudikira',
      totalEarned: 'Zopeza Zonse',
      withdrawHeading: 'Tulutsani kudzera pa M-Pesa (Mozambique)',
      mozambiqueRule: 'M-Pesa ndi njira yoyamba yotulutsira ndalama (osachepera 500 MT). Njira zina (e-Mola, Binance USDT BEP20) zidzawonjezedwa mtsogolo.',
      integrationWarning: 'Mapempho amawonedwa, kuvomerezedwa, ndi kulipidwa ndi Admin. Mapempho okanidwa amabweza ndalama mwachindunji ku chikwama chanu.',
      transactions: 'Mbiri ya Zochitika',
      withdrawals: 'Kutsata Kutulutsa Ndalama',
      noTransactions: 'Palibe malipiro otsimikizidwa pano.',
    },
    common: {
      submit: 'Tumizani',
      cancel: 'Letsani',
      save: 'Sungani',
      loading: 'Ikutsegula...',
      requiresIntegration: 'Imafunika Kulumikiza Kunja',
      noGuaranteedEarnings: 'Palibe ndalama zotsimikizika',
      viewAll: 'Onani Zonse',
    },
  },
};

export const COUNTRIES = [
  'Mozambique',
  'Malawi',
  'Angola',
  'Portugal',
  'Brazil',
  'South Africa',
  'Zambia',
  'Kenya',
  'Nigeria',
  'United States',
  'United Kingdom',
  'Canada',
  'Germany',
  'India',
  'Other International',
];

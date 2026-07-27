import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AnimatePresence, motion } from 'framer-motion';
import supabase from './lib/supabase';
import { signInWithGoogle } from './lib/googleAuth';
import Sidebar from './components/Sidebar';
import RightPanel from './components/RightPanel';
import TemplateGrid from './components/TemplateGrid';
import Skeleton from './components/Skeleton';
import ProgressStages from './components/ProgressStages';
import MobileNav from './components/MobileNav';

const glassCard =
  'rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-[0_0_40px_rgba(15,23,42,0.4)]';

const appName = 'VisionAI Pro';

const statusColors = {
  pending: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
  processing: 'bg-sky-500/20 text-sky-200 border-sky-500/40',
  completed: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40',
  failed: 'bg-rose-500/20 text-rose-200 border-rose-500/40',
};

type Role = 'user' | 'owner';

type Style = {
  id: number;
  name: string;
  description?: string | null;
};

type DurationOption = {
  id: number;
  label: string;
  seconds: number;
  credits_cost: number;
};

type PromptTemplate = {
  id: number;
  name: string;
  prompt: string;
  category?: string | null;
};

type VideoItem = {
  id: number;
  user_id: string;
  type: string;
  prompt: string;
  motion_prompt?: string | null;
  style: string;
  duration: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  thumbnail_url?: string | null;
  video_url?: string | null;
  source_image_url?: string | null;
  credits_used?: number | null;
  created_at: string;
  updated_at?: string | null;
};

type JobStatus =
  | (VideoItem & {
      stage?: 'queued' | 'preview' | 'final';
      preview_url?: string | null;
      final_url?: string | null;
    })
  | { error: string };

type Filters = {
  status: 'all' | 'pending' | 'processing' | 'completed' | 'failed';
  from: string;
  to: string;
};

type UserCredits = {
  credits: number;
  role: Role;
  unlimitedPlan?: boolean;
};

type AdminUser = {
  user_id: string;
  email: string | null;
  role: Role;
  credits: number;
  total_jobs: number;
  unlimited_plan: boolean;
};

type AnalyticsSummary = {
  totalVideos: number;
  activeDaily: number;
  activeWeekly: number;
  activeMonthly: number;
  creditsConsumed: number;
  revenueEstimate: number;
  templateUsage: { name: string; count: number }[];
  dailySeries: { date: string; total: number }[];
  recentUsers: { email: string | null; videos: number; lastSeen: string | null }[];
};

type RevisionNote = {
  id: number;
  title: string;
  detail: string;
};

const formatDate = (value: string) => new Date(value).toLocaleString();

const legalContent = {
  terms: {
    title: 'Terms & Conditions',
    body: `Welcome to VisionAI Pro. By using our services you agree to comply with all applicable laws and to use generated content responsibly. You retain ownership of your prompts, and you receive a non-exclusive license to outputs. You agree not to upload restricted content, infringe IP, or misuse the platform. We may suspend accounts for abuse, security risks, or fraudulent activity. Service availability may fluctuate due to model updates, infrastructure, or maintenance. We provide the service as-is without warranties and limit liability to the maximum extent permitted by law.`,
  },
  privacy: {
    title: 'Privacy Policy',
    body: `We collect account identifiers, usage events, and generation metadata to operate VisionAI Pro. Prompts and outputs are stored securely to provide access to your history and improve system quality. We do not sell personal data. We use analytics for performance and feature insights. You may request deletion of your data at any time, subject to legal or operational retention requirements. We secure data in transit and at rest, and access is limited to authorized personnel.`,
  },
  refund: {
    title: 'Refund Policy',
    body: `VisionAI Pro offers credit packs and subscriptions. Credits are non-transferable and expire according to your plan. If a generation fails or returns unusable results, contact support within 7 days for a credit review. Refunds are evaluated on a case-by-case basis and may be issued as credits. Charges for completed renders are generally non-refundable.`,
  },
};

const plans = [
  { id: 'starter', name: 'Starter Pack', credits: 500, price: '$39' },
  { id: 'pro', name: 'Pro Pack', credits: 2000, price: '$129' },
  { id: 'unlimited', name: 'Unlimited Monthly', credits: null, price: '$299/mo' },
];

const sidebarItems = [
  { key: 'generate', label: 'Studio', icon: '✨' },
  { key: 'dashboard', label: 'Library', icon: '🎬' },
  { key: 'billing', label: 'Plans', icon: '💳' },
];

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [tab, setTab] = useState<'generate' | 'dashboard' | 'billing' | 'admin'>('generate');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [styles, setStyles] = useState<Style[]>([]);
  const [durations, setDurations] = useState<DurationOption[]>([]);
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [credits, setCredits] = useState(0);
  const [role, setRole] = useState<Role>('user');
  const [unlimitedPlan, setUnlimitedPlan] = useState(false);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingCredits, setLoadingCredits] = useState(true);

  const [prompt, setPrompt] = useState('');
  const [motionPrompt, setMotionPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('');
  const [selectedDuration, setSelectedDuration] = useState<DurationOption | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<PromptTemplate | null>(null);
  const [enhancing, setEnhancing] = useState(false);

  const [imageData, setImageData] = useState('');
  const [imageFileName, setImageFileName] = useState('');
  const [activeMode, setActiveMode] = useState<'text' | 'image'>('text');

  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [creatingJob, setCreatingJob] = useState(false);
  const [filters, setFilters] = useState<Filters>({ status: 'all', from: '', to: '' });

  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [legalOpen, setLegalOpen] = useState<keyof typeof legalContent | null>(null);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [buyingPlan, setBuyingPlan] = useState('');
  const [purchaseMessage, setPurchaseMessage] = useState('');

  const [revisions, setRevisions] = useState<RevisionNote[]>([]);

  const sendAnalyticsEvent = async (eventType: string, metadata?: Record<string, unknown>) => {
    try {
      await fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType, metadata }),
      });
    } catch (err) {
      console.error('Analytics event failed', err);
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session ?? null);
      setLoadingSession(false);
    };
    init();
    sendAnalyticsEvent('page_view', { page: 'home' });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event: string, newSession: Session | null) => {
        setSession(newSession ?? null);
      }
    );

    const draft = localStorage.getItem('visionai_prompt');
    if (draft) setPrompt(draft);

    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        createJob();
      }
    };
    window.addEventListener('keydown', handleKey);

    fetch('/api/ui-revisions')
      .then((res) => res.json())
      .then((data) => setRevisions(Array.isArray(data) ? data : []))
      .catch((err) => console.error('Revision fetch failed', err));

    return () => {
      subscription.subscription?.unsubscribe();
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    fetchCredits();
  }, [session]);

  useEffect(() => {
    localStorage.setItem('visionai_prompt', prompt);
  }, [prompt]);

  const fetchCredits = async () => {
    if (!session) return;
    setLoadingCredits(true);
    const res = await fetch('/api/user/credits', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const data: UserCredits = await res.json();
      setCredits(data.credits ?? 0);
      setRole(data.role ?? 'user');
      setUnlimitedPlan(Boolean(data.unlimitedPlan));
    }
    setLoadingCredits(false);
  };

  const fetchMeta = async () => {
    try {
      const [stylesRes, durationsRes, templatesRes] = await Promise.all([
        fetch('/api/styles'),
        fetch('/api/durations'),
        fetch('/api/prompt-templates'),
      ]);
      const stylesData = await stylesRes.json();
      const durationsData = await durationsRes.json();
      const templatesData = await templatesRes.json();
      setStyles(stylesData);
      setDurations(durationsData);
      setTemplates(templatesData);
      setSelectedStyle(stylesData?.[0]?.name ?? '');
      setSelectedDuration(durationsData?.[0] ?? null);
      setSelectedTemplate(templatesData?.[0] ?? null);
    } catch (err) {
      console.error('Meta fetch failed', err);
    } finally {
      setLoadingMeta(false);
    }
  };

  const fetchVideos = async () => {
    if (!session) return;
    setLoadingVideos(true);
    const params = new URLSearchParams();
    if (filters.status !== 'all') params.set('status', filters.status);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    try {
      const res = await fetch(`/api/videos?${params.toString()}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      setVideos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Fetch videos error', err);
    } finally {
      setLoadingVideos(false);
    }
  };

  const fetchAdminUsers = async () => {
    if (!session || role !== 'owner') return;
    setLoadingAdmin(true);
    try {
      const [usersRes, analyticsRes] = await Promise.all([
        fetch('/api/admin/users', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }),
        fetch('/api/admin/analytics', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }),
      ]);
      const usersData = await usersRes.json();
      const analyticsData = await analyticsRes.json();
      setAdminUsers(Array.isArray(usersData) ? usersData : []);
      if (analyticsRes.ok) setAnalytics(analyticsData);
    } catch (err) {
      console.error('Fetch admin users error', err);
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    fetchMeta();
  }, []);

  useEffect(() => {
    fetchVideos();
  }, [session, filters]);

  useEffect(() => {
    if (role === 'owner' && tab === 'admin') {
      fetchAdminUsers();
    }
  }, [role, tab, session]);

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Authentication failed';
      setAuthError(message);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setVideos([]);
  };

  const applyTemplate = (template: PromptTemplate) => {
    setPrompt(template.prompt);
    setSelectedTemplate(template);
  };

  const improvePrompt = async () => {
    if (!prompt.trim()) return;
    setEnhancing(true);
    try {
      const res = await fetch('/api/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, style: selectedStyle }),
      });
      const data = await res.json();
      if (res.ok) setPrompt(data.enhancedPrompt);
    } catch (err) {
      console.error('Enhance failed', err);
    } finally {
      setEnhancing(false);
    }
  };

  const handleImageUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setImageData(reader.result?.toString() ?? '');
      setImageFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const createJob = async () => {
    if (!session) return;
    if (!selectedDuration) {
      setJobStatus({ error: 'Select a duration to generate a video.' });
      return;
    }
    if (!prompt.trim()) {
      setJobStatus({ error: 'Add a cinematic prompt to continue.' });
      return;
    }
    if (activeMode === 'image' && !imageData) {
      setJobStatus({ error: 'Upload a reference image first.' });
      return;
    }
    if (!isOwner && !unlimitedPlan && credits <= 0) {
      setJobStatus({ error: 'You are out of credits.' });
      setUpgradeOpen(true);
      return;
    }
    setCreatingJob(true);
    setJobStatus(null);
    try {
      const payload = {
        mode: activeMode,
        prompt,
        style: selectedStyle,
        duration: selectedDuration.seconds,
        motionPrompt,
        imageData: activeMode === 'image' ? imageData : null,
        imageFileName,
        templateId: selectedTemplate?.id ?? null,
      };
      const res = await fetch('/api/generate-video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.code === 'INSUFFICIENT_CREDITS') {
          setUpgradeOpen(true);
        }
        throw new Error(data.error || 'Generation failed');
      }
      setJobStatus(data);
      await fetchVideos();
      await fetchCredits();
      sendAnalyticsEvent('generation_requested', { mode: activeMode });
    } catch (err) {
      console.error('Create job error', err);
      const message = err instanceof Error ? err.message : 'Generation failed';
      setJobStatus({ error: message });
    } finally {
      setCreatingJob(false);
    }
  };

  useEffect(() => {
    if (!session || !jobStatus || 'error' in jobStatus) return;
    if (!jobStatus.id) return;
    let timer: number | undefined;
    const poll = async () => {
      try {
        const res = await fetch(`/api/job-status?id=${jobStatus.id}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const data = await res.json();
        if (res.ok) {
          setJobStatus(data);
          if (data.status === 'completed' || data.status === 'failed') {
            if (timer) clearInterval(timer);
            fetchVideos();
          }
        }
      } catch (err) {
        console.error('Polling error', err);
      }
    };
    timer = window.setInterval(poll, 3000);
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [jobStatus, session]);

  const deleteVideo = async (id: number) => {
    if (!session) return;
    await fetch('/api/videos', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ id }),
    });
    fetchVideos();
  };

  const resetUserCredits = async (userId: string) => {
    if (!session) return;
    await fetch('/api/admin/reset-user-credits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ userId }),
    });
    fetchAdminUsers();
  };

  const handlePurchase = async (planId: string) => {
    if (!session) return;
    setBuyingPlan(planId);
    setPurchaseMessage('');
    try {
      const res = await fetch('/api/buy-credits', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ planId, paymentReference: 'demo-payment' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Payment failed');
      setPurchaseMessage('Credits added successfully.');
      await fetchCredits();
      setUpgradeOpen(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Payment failed';
      setPurchaseMessage(message);
    } finally {
      setBuyingPlan('');
    }
  };

  const templatesByCategory = useMemo(() => {
    return templates.reduce<Record<string, PromptTemplate[]>>((acc, template) => {
      const key = template.category || 'General';
      if (!acc[key]) acc[key] = [];
      acc[key].push(template);
      return acc;
    }, {});
  }, [templates]);

  const filteredVideos = useMemo(() => videos ?? [], [videos]);
  const isOwner = role === 'owner';
  const warningCredits = !isOwner && !unlimitedPlan && credits <= 20;

  if (loadingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-200">
        Loading VisionAI Pro...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen px-6 py-12">
        <div className="mx-auto max-w-5xl">
          <header className="mb-12 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500" />
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-indigo-200">VisionAI Pro</p>
                <h1 className="text-3xl font-semibold">Cinematic AI video generation at studio scale</h1>
              </div>
            </div>
            <p className="max-w-2xl text-lg text-slate-300">
              Build, queue, and ship cinematic AI videos with job tracking, motion prompts, and
              credit-aware billing. Sign in to start generating.
            </p>
          </header>

          <div className={`grid gap-8 lg:grid-cols-2 ${glassCard} p-8`}>
            <div>
              <h2 className="text-2xl font-semibold">Sign in to VisionAI Pro</h2>
              <p className="mt-2 text-slate-300">
                Manage prompt templates, jobs, and production-ready outputs with a secure
                dashboard.
              </p>
              <ul className="mt-6 space-y-3 text-slate-300">
                <li>• One-time 100 credit welcome grant</li>
                <li>• Upgrade to starter, pro, or unlimited monthly plans</li>
                <li>• Prompt enhancement and cinematic templates</li>
              </ul>
            </div>
            <form className="space-y-4" onSubmit={handleAuth}>
              <div className="flex gap-2 rounded-full bg-white/10 p-1 text-sm">
                <button
                  type="button"
                  onClick={() => setAuthMode('signin')}
                  className={`flex-1 rounded-full px-4 py-2 transition ${
                    authMode === 'signin' ? 'bg-white/20 text-white' : 'text-slate-300'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`flex-1 rounded-full px-4 py-2 transition ${
                    authMode === 'signup' ? 'bg-white/20 text-white' : 'text-slate-300'
                  }`}
                >
                  Sign Up
                </button>
              </div>
              <div className="space-y-3">
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-slate-400"
                  required
                />
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password"
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-slate-400"
                  required
                />
              </div>
              {authError && <p className="text-sm text-rose-300">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-500/30"
              >
                {authMode === 'signup' ? 'Create account' : 'Sign in'}
              </button>
              <div className="text-center text-sm text-slate-400">or</div>
              <button
                type="button"
                onClick={() => signInWithGoogle(appName)}
                className="w-full rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-white"
              >
                Sign in with Google
              </button>
            </form>
          </div>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-400">
            <p>© 2024 VisionAI Pro. All rights reserved.</p>
            <div className="flex gap-4">
              <button onClick={() => setLegalOpen('terms')} className="hover:text-white">
                Terms
              </button>
              <button onClick={() => setLegalOpen('privacy')} className="hover:text-white">
                Privacy
              </button>
              <button onClick={() => setLegalOpen('refund')} className="hover:text-white">
                Refunds
              </button>
            </div>
          </footer>
        </div>

        {legalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
            <div className="max-w-2xl rounded-3xl border border-white/10 bg-slate-900 p-8 text-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-semibold">{legalContent[legalOpen].title}</h3>
                <button onClick={() => setLegalOpen(null)} className="text-slate-400 hover:text-white">
                  Close
                </button>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-300">{legalContent[legalOpen].body}</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="flex min-h-screen">
        <Sidebar
          active={tab}
          onChange={(key) => setTab(key as 'generate' | 'dashboard' | 'billing' | 'admin')}
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((prev) => !prev)}
          items={sidebarItems}
        />

        <main className="flex-1 px-4 pb-24 pt-6 md:px-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold">AI Workspace</h1>
              <p className="text-sm text-slate-400">
                Premium cinematic AI pipeline with preview-to-final delivery.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setUpgradeOpen(true)}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200"
              >
                Buy credits
              </button>
              <button
                onClick={handleSignOut}
                className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200"
              >
                Sign out
              </button>
            </div>
          </header>

          {warningCredits && (
            <div className="mt-6 rounded-3xl border border-amber-400/30 bg-amber-500/10 p-5 text-sm text-amber-100">
              Your credits are running low. Upgrade now to keep generating without interruption.
            </div>
          )}

          <div className="mt-6 grid gap-6">
            <AnimatePresence mode="wait">
              {tab === 'generate' && (
                <motion.section
                  key="generate"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="grid gap-6 xl:grid-cols-[1.4fr_1fr]"
                >
                  <div className={`${glassCard} p-6`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActiveMode('text')}
                          className={`rounded-full px-4 py-2 text-xs ${
                            activeMode === 'text'
                              ? 'bg-white/20 text-white'
                              : 'border border-white/10 text-slate-300'
                          }`}
                        >
                          Text to Video
                        </button>
                        <button
                          onClick={() => setActiveMode('image')}
                          className={`rounded-full px-4 py-2 text-xs ${
                            activeMode === 'image'
                              ? 'bg-white/20 text-white'
                              : 'border border-white/10 text-slate-300'
                          }`}
                        >
                          Image to Video
                        </button>
                      </div>
                      <span className="text-xs text-slate-400">Ctrl + Enter to generate</span>
                    </div>

                    <div className="mt-5">
                      <label className="text-xs uppercase tracking-[0.3em] text-slate-400">
                        Prompt focus mode
                      </label>
                      <textarea
                        value={prompt}
                        onChange={(event) => setPrompt(event.target.value)}
                        rows={6}
                        placeholder="Describe the scene, lighting, camera movement, and mood..."
                        className="mt-3 w-full rounded-3xl border border-white/10 bg-black/40 px-5 py-4 text-base text-white placeholder:text-slate-500 focus:border-indigo-500/50 focus:outline-none"
                      />
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <button
                          onClick={improvePrompt}
                          disabled={enhancing}
                          className="rounded-full border border-white/10 px-4 py-2 text-xs text-indigo-200 hover:border-indigo-400/50"
                        >
                          {enhancing ? 'Improving...' : 'Improve Prompt with AI'}
                        </button>
                        <span className="text-xs text-slate-500">
                          Auto-saved. Changes sync across sessions.
                        </span>
                      </div>
                    </div>

                    {activeMode === 'image' && (
                      <div className="mt-5">
                        <label className="text-xs uppercase tracking-[0.3em] text-slate-400">
                          Reference image
                        </label>
                        <div
                          className="mt-3 flex flex-col gap-4 rounded-3xl border border-dashed border-white/20 bg-white/5 p-6 text-center"
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault();
                            handleImageUpload(event.dataTransfer.files[0]);
                          }}
                        >
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event: ChangeEvent<HTMLInputElement>) =>
                              handleImageUpload(event.target.files?.[0])
                            }
                            className="text-sm text-slate-300"
                          />
                          {imageData && (
                            <img
                              src={imageData}
                              alt="Preview"
                              className="mx-auto max-h-48 rounded-2xl object-cover"
                            />
                          )}
                          <p className="text-xs text-slate-400">
                            Drag & drop a still frame. Stored securely for this render.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="mt-6 grid gap-4 md:grid-cols-2">
                      <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-slate-400">
                          Motion prompt
                        </label>
                        <input
                          value={motionPrompt}
                          onChange={(event) => setMotionPrompt(event.target.value)}
                          placeholder="Optional camera motion, dolly, parallax..."
                          className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white placeholder:text-slate-500"
                        />
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-slate-400">Style</label>
                        <select
                          value={selectedStyle}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) => setSelectedStyle(event.target.value)}
                          className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm"
                        >
                          {styles.map((style) => (
                            <option key={style.id} value={style.name}>
                              {style.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-[0.3em] text-slate-400">Duration</label>
                        <select
                          value={selectedDuration?.id ?? ''}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                            setSelectedDuration(
                              durations.find((item) => item.id === Number(event.target.value)) || null
                            )
                          }
                          className="mt-2 w-full rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm"
                        >
                          {durations.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.label} · {item.credits_cost} credits
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={createJob}
                      disabled={creatingJob || loadingMeta || (!isOwner && !unlimitedPlan && credits <= 0)}
                      className="mt-6 flex w-full items-center justify-center gap-3 rounded-3xl bg-[linear-gradient(120deg,#2563eb,#7c3aed,#2563eb)] bg-[length:200%_200%] px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition disabled:opacity-60"
                      style={{ animation: 'gradientShift 6s ease infinite, glowPulse 3s ease-in-out infinite' }}
                    >
                      {creatingJob ? 'Queuing...' : 'Generate cinematic video'}
                    </motion.button>

                    {jobStatus && (
                      <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                        {'error' in jobStatus ? (
                          <p className="text-rose-300">{jobStatus.error}</p>
                        ) : (
                          <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                              <span>Job #{jobStatus.id}</span>
                              <span
                                className={`rounded-full border px-3 py-1 text-xs ${
                                  statusColors[jobStatus.status] || 'border-white/10 text-white'
                                }`}
                              >
                                {jobStatus.status}
                              </span>
                            </div>
                            <ProgressStages
                              currentStage={
                                jobStatus.status === 'completed'
                                  ? 'final'
                                  : jobStatus.stage === 'preview'
                                  ? 'preview'
                                  : 'analyze'
                              }
                            />
                            {jobStatus.preview_url && jobStatus.status !== 'completed' && (
                              <video
                                src={jobStatus.preview_url ?? undefined}
                                controls
                                className="mt-2 w-full rounded-2xl"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    <div className={`${glassCard} p-5`}>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Templates</p>
                      <div className="mt-4">
                        {loadingMeta ? (
                          <div className="grid gap-3">
                            <Skeleton className="h-20" />
                            <Skeleton className="h-20" />
                            <Skeleton className="h-20" />
                          </div>
                        ) : (
                          <TemplateGrid
                            templates={templates}
                            onApply={(promptValue) => {
                              setPrompt(promptValue);
                              const matched = templates.find((temp) => temp.prompt === promptValue);
                              if (matched) setSelectedTemplate(matched);
                            }}
                          />
                        )}
                      </div>
                    </div>
                    <div className={`${glassCard} p-5`}>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Latest output</p>
                      {filteredVideos[0] ? (
                        <div className="mt-4 space-y-4">
                          <video
                            src={filteredVideos[0].video_url ?? undefined}
                            controls
                            className="w-full rounded-2xl"
                          />
                          <p className="text-sm text-slate-400">{filteredVideos[0].prompt}</p>
                        </div>
                      ) : (
                        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-400">
                          Ready when you are. Generate your first cinematic output.
                        </div>
                      )}
                    </div>
                  </div>
                </motion.section>
              )}

              {tab === 'dashboard' && (
                <motion.section
                  key="dashboard"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`${glassCard} p-6`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold">Library</h2>
                      <p className="text-slate-400">Your cinematic archive with status tracking.</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <select
                        value={filters.status}
                        onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                          setFilters({
                            ...filters,
                            status: event.target.value as Filters['status'],
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2"
                      >
                        <option value="all">All statuses</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="completed">Completed</option>
                        <option value="failed">Failed</option>
                      </select>
                      <input
                        type="date"
                        value={filters.from}
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          setFilters({ ...filters, from: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2"
                      />
                      <input
                        type="date"
                        value={filters.to}
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          setFilters({ ...filters, to: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/40 px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6">
                    {loadingVideos ? (
                      <Skeleton className="h-40" />
                    ) : filteredVideos.length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-slate-400">
                        No videos yet. Start a render to populate your library.
                      </div>
                    ) : (
                      filteredVideos.map((video) => (
                        <div
                          key={video.id}
                          className="grid gap-6 rounded-3xl border border-white/10 bg-white/5 p-6 lg:grid-cols-[240px_1fr]"
                        >
                          <video
                            src={video.video_url ?? undefined}
                            poster={video.thumbnail_url ?? undefined}
                            controls
                            className="h-40 w-full rounded-2xl object-cover"
                          />
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <p className="text-sm text-slate-400">{formatDate(video.created_at)}</p>
                              <span
                                className={`rounded-full border px-3 py-1 text-xs ${
                                  statusColors[video.status] || 'border-white/10 text-white'
                                }`}
                              >
                                {video.status}
                              </span>
                            </div>
                            <p className="text-lg font-semibold text-white">{video.prompt}</p>
                            <div className="flex flex-wrap gap-3 text-sm text-slate-300">
                              <span>Style: {video.style}</span>
                              <span>Duration: {video.duration}s</span>
                              <span>Type: {video.type}</span>
                            </div>
                            <div className="flex flex-wrap gap-3">
                              <a
                                href={video.video_url ?? undefined}
                                download
                                className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-white"
                              >
                                Download
                              </a>
                              <button
                                onClick={() => deleteVideo(video.id)}
                                className="rounded-2xl border border-rose-400/40 px-4 py-2 text-sm text-rose-200"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </motion.section>
              )}

              {tab === 'billing' && (
                <motion.section
                  key="billing"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`${glassCard} p-6`}
                >
                  <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
                    <div>
                      <h2 className="text-2xl font-semibold">Plans</h2>
                      <p className="mt-2 text-slate-400">
                        Upgrade to keep your pipeline running. Credits never reset.
                      </p>
                      <div className="mt-6 grid gap-4">
                        {plans.map((plan) => (
                          <div
                            key={plan.id}
                            className="flex items-center justify-between rounded-3xl border border-white/10 bg-white/5 p-5"
                          >
                            <div>
                              <p className="text-lg font-semibold text-white">{plan.name}</p>
                              <p className="text-sm text-slate-400">
                                {plan.credits ? `${plan.credits} credits` : 'Unlimited renders'}
                              </p>
                            </div>
                            <button
                              onClick={() => handlePurchase(plan.id)}
                              disabled={buyingPlan === plan.id}
                              className="rounded-2xl bg-white/10 px-4 py-2 text-sm text-white"
                            >
                              {buyingPlan === plan.id ? 'Processing...' : plan.price}
                            </button>
                          </div>
                        ))}
                      </div>
                      {purchaseMessage && (
                        <p className="mt-4 text-sm text-indigo-200">{purchaseMessage}</p>
                      )}
                    </div>
                    <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-6">
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Usage summary</p>
                      <div className="mt-4 space-y-3 text-sm text-slate-300">
                        <div className="flex items-center justify-between">
                          <span>Current balance</span>
                          <span className="font-semibold text-indigo-200">
                            {isOwner ? 'Unlimited' : unlimitedPlan ? 'Unlimited Monthly' : `${credits} credits`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Plan status</span>
                          <span>{isOwner ? 'Owner' : unlimitedPlan ? 'Unlimited' : 'Pay-as-you-go'}</span>
                        </div>
                        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-slate-400">
                          Credits do not reset. Upgrade anytime to keep generating.
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.section>
              )}

              {tab === 'admin' && isOwner && (
                <motion.section
                  key="admin"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`${glassCard} p-6`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-semibold">Analytics</h2>
                      <p className="text-slate-400">Enterprise usage, revenue, and activity.</p>
                    </div>
                    <button
                      onClick={fetchAdminUsers}
                      className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-slate-200"
                    >
                      Refresh
                    </button>
                  </div>

                  {analytics && (
                    <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                      {[
                        { label: 'Total videos', value: analytics.totalVideos },
                        { label: 'Credits used', value: analytics.creditsConsumed },
                        { label: 'Active users', value: analytics.activeWeekly },
                        { label: 'Revenue', value: `$${analytics.revenueEstimate.toFixed(2)}` },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-3xl border border-white/10 bg-white/5 p-5"
                        >
                          <p className="text-sm text-slate-400">{item.label}</p>
                          <p className="mt-2 text-2xl font-semibold text-white">{item.value}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {analytics && (
                    <div className="mt-6 grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
                      <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Daily renders</p>
                        <div className="mt-4 flex items-end gap-3">
                          {analytics.dailySeries.map((point) => (
                            <div key={point.date} className="flex flex-col items-center gap-2">
                              <div
                                className="w-6 rounded-full bg-gradient-to-b from-indigo-400 to-blue-500"
                                style={{ height: `${Math.max(point.total * 6, 6)}px` }}
                                title={`${point.total} renders`}
                              />
                              <span className="text-xs text-slate-400">{point.date.slice(5)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Top templates</p>
                        <div className="mt-4 space-y-3 text-sm text-slate-300">
                          {analytics.templateUsage.map((item) => (
                            <div key={item.name} className="flex items-center justify-between">
                              <span>{item.name}</span>
                              <span className="font-semibold text-white">{item.count}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-6 grid gap-4">
                    <p className="text-xs uppercase tracking-[0.3em] text-slate-400">User activity</p>
                    {loadingAdmin ? (
                      <Skeleton className="h-32" />
                    ) : adminUsers.length === 0 ? (
                      <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-slate-400">
                        No users found.
                      </div>
                    ) : (
                      adminUsers.map((user) => (
                        <div
                          key={user.user_id}
                          className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 md:grid-cols-[1.4fr_1fr_1fr_auto]"
                        >
                          <div>
                            <p className="text-sm text-slate-400">{user.email ?? 'Unknown email'}</p>
                            <p className="text-lg font-semibold text-white">
                              {user.role === 'owner' ? 'Owner' : 'Member'}
                            </p>
                          </div>
                          <div className="text-sm text-slate-300">
                            <p className="font-semibold text-indigo-200">{user.credits}</p>
                            <p>Credits</p>
                          </div>
                          <div className="text-sm text-slate-300">
                            <p className="font-semibold text-white">{user.total_jobs}</p>
                            <p>Videos</p>
                          </div>
                          <button
                            onClick={() => resetUserCredits(user.user_id)}
                            className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-slate-200"
                          >
                            Reset credits
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </div>
        </main>

        <RightPanel
          credits={credits}
          unlimited={unlimitedPlan}
          role={role}
          warning={warningCredits}
          onUpgrade={() => setUpgradeOpen(true)}
          stage={
            jobStatus && 'stage' in jobStatus
              ? jobStatus.stage === 'preview'
                ? 'Preview render'
                : jobStatus.stage === 'final'
                ? 'Final render'
                : 'Analyzing'
              : 'Idle'
          }
          prompt={prompt}
          revisions={revisions}
        />
      </div>

      <MobileNav
        active={tab}
        onChange={(key) => setTab(key as 'generate' | 'dashboard' | 'billing' | 'admin')}
        onGenerate={createJob}
      />

      {legalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
          <div className="max-w-2xl rounded-3xl border border-white/10 bg-slate-900 p-8 text-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-semibold">{legalContent[legalOpen].title}</h3>
              <button onClick={() => setLegalOpen(null)} className="text-slate-400 hover:text-white">
                Close
              </button>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">{legalContent[legalOpen].body}</p>
          </div>
        </div>
      )}

      {upgradeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
          <div className="max-w-xl rounded-3xl border border-white/10 bg-slate-900 p-8 text-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-2xl font-semibold">Upgrade for more credits</h3>
              <button onClick={() => setUpgradeOpen(false)} className="text-slate-400 hover:text-white">
                Close
              </button>
            </div>
            <p className="mt-2 text-sm text-slate-400">
              You have {credits} credits remaining. Choose a plan to continue generating.
            </p>
            <div className="mt-6 grid gap-3">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => handlePurchase(plan.id)}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white"
                >
                  <span>{plan.name}</span>
                  <span>{plan.price}</span>
                </button>
              ))}
            </div>
            {purchaseMessage && <p className="mt-4 text-sm text-indigo-200">{purchaseMessage}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import {
  AlertCircle,
  Bell,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import type { BuildRun, Pipeline, RegistryResponse, SystemStats } from './types';
import { DashboardTab } from './components/DashboardTab';
import { PipelinesTab } from './components/PipelinesTab';
import { RegistryTab } from './components/RegistryTab';
import { SettingsTab } from './components/SettingsTab';
import { UsersTab } from './components/UsersTab';
import { PipeGuardLogo } from './components/PipeGuardLogo';

const SERVER_BASE = `http://${window.location.hostname}:5000`;
const API_BASE = `${SERVER_BASE}/api/pipelines`;
const AUTH_BASE = `${SERVER_BASE}/api/auth`;

export type Tab = 'dashboard' | 'pipelines' | 'registry' | 'settings' | 'users';

export interface AuthUser {
  id: number;
  username: string;
  isAdmin: boolean;
  token?: string;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('aidevops_user');
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [registry, setRegistry] = useState<RegistryResponse | null>(null);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedPipelineId, setSelectedPipelineId] = useState<number | null>(null);
  const [inspectedRun, setInspectedRun] = useState<BuildRun | null>(null);
  const [runningPipelineId, setRunningPipelineId] = useState<number | null>(null);
  const [runStartTime, setRunStartTime] = useState<number | null>(null);
  const [liveElapsedSeconds, setLiveElapsedSeconds] = useState<number>(0);
  const [strictJson, setStrictJson] = useState(true);
  const [testPrompt, setTestPrompt] = useState(
    'Return a valid JSON object with keys "status" and "summary".'
  );

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEnv, setNewEnv] = useState('DEV');
  const [newModel, setNewModel] = useState('');
  const [newTemp, setNewTemp] = useState(0.2);
  const [newLatency, setNewLatency] = useState(5.0);

  const loadAll = useCallback(async () => {
    if (!currentUser) return;
    try {
      setError(null);
      const [pRes, rRes, sRes] = await Promise.all([
        fetch(API_BASE),
        fetch(`${API_BASE}/registry`),
        fetch(`${API_BASE}/system-stats`),
      ]);
      if (!pRes.ok) throw new Error('API unreachable on port 5000');
      const pData: Pipeline[] = await pRes.json();
      setPipelines(pData);

      if (rRes.ok) {
        const rData: RegistryResponse = await rRes.json();
        setRegistry(rData);
        setNewModel((prev) => prev || (rData.models[0]?.name ?? ''));
      }
      if (sRes.ok) setStats(await sRes.json());

      if (pData.length > 0) {
        setSelectedPipelineId((prev) => prev ?? pData[0].id);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Connection error');
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      void loadAll();
    }
  }, [currentUser, loadAll]);

  useEffect(() => {
    if (!currentUser) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${SERVER_BASE}/hubs/pipelines`)
      .withAutomaticReconnect()
      .build();

    connection.on('RunStarted', (pipelineId: number) => {
      setRunningPipelineId(pipelineId);
      setRunStartTime(Date.now());
      setLiveElapsedSeconds(0);
    });

    connection.on('DataUpdated', async () => {
      await loadAll();
      setRunningPipelineId(null);
      setRunStartTime(null);
      setLiveElapsedSeconds(0);
    });

    connection
      .start()
      .catch((err) => console.error('SignalR connection failed:', err));

    return () => {
      void connection.stop();
    };
  }, [currentUser, loadAll]);

  useEffect(() => {
    if (!runningPipelineId || !runStartTime) return;
    const timer = setInterval(() => {
      setLiveElapsedSeconds(Number(((Date.now() - runStartTime) / 1000).toFixed(1)));
    }, 100);
    return () => clearInterval(timer);
  }, [runningPipelineId, runStartTime]);

  useEffect(() => {
    if (!currentUser) return;
    const ping = async () => {
      try {
        const res = await fetch(`${AUTH_BASE}/heartbeat/${currentUser.id}`, { method: 'POST' });
        if (res.status === 401) {
          localStorage.removeItem('aidevops_user');
          setCurrentUser(null);
        }
      } catch {
        // Ignore transient drops
      }
    };
    void ping();
    const interval = setInterval(() => void ping(), 30000);
    return () => clearInterval(interval);
  }, [currentUser]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authMode === 'register' && passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? `${AUTH_BASE}/login` : `${AUTH_BASE}/register`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
        }),
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Authentication failed (${res.status})`);
      }

      const authenticatedUser: AuthUser = await res.json();
      localStorage.setItem('aidevops_user', JSON.stringify(authenticatedUser));
      setCurrentUser(authenticatedUser);
      setActiveTab('dashboard');
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (currentUser) {
      await fetch(`${AUTH_BASE}/logout/${currentUser.id}`, { method: 'POST' }).catch(() => {});
    }
    localStorage.removeItem('aidevops_user');
    setCurrentUser(null);
    setPipelines([]);
    setSelectedPipelineId(null);
    setInspectedRun(null);
    setError(null);
  };

  const selectedPipeline = useMemo(
    () => pipelines.find((p) => p.id === selectedPipelineId) ?? pipelines[0] ?? null,
    [pipelines, selectedPipelineId]
  );

  const handleRunPipeline = async (pipeline: Pipeline) => {
    setRunningPipelineId(pipeline.id);
    setRunStartTime(Date.now());
    setLiveElapsedSeconds(0);
    try {
      const res = await fetch(`${API_BASE}/${pipeline.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: testPrompt,
          requireJson: strictJson,
          triggeredBy: currentUser?.username ?? 'manual',
        }),
      });
      if (!res.ok) throw new Error('Pipeline run failed');
      setInspectedRun(await res.json());
      await loadAll();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Run failed');
    } finally {
      setRunningPipelineId(null);
      setRunStartTime(null);
      setLiveElapsedSeconds(0);
    }
  };

  const handleCreatePipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await fetch(API_BASE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName,
        environment: newEnv,
        modelName: newModel || registry?.models[0]?.name || 'llama3.2:latest',
        temperature: Number(newTemp),
        maxLatencySeconds: Number(newLatency),
      }),
    });
    setNewName('');
    setShowCreateModal(false);
    await loadAll();
  };

  const allRuns = useMemo(() => pipelines.flatMap((p) => p.buildRuns), [pipelines]);
  const openIssues = useMemo(() => pipelines.flatMap((p) => p.issues), [pipelines]);
  const pendingPrs = useMemo(() => pipelines.flatMap((p) => p.pullRequests), [pipelines]);

  const errorRate = useMemo(() => {
    if (allRuns.length === 0) return '0.0%';
    return `${((allRuns.filter((r) => r.status === 'FAILED').length / allRuns.length) * 100).toFixed(1)}%`;
  }, [allRuns]);

  const latestInsight = useMemo(
    () =>
      allRuns
        .filter((r) => r.aiInsight)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null,
    [allRuns]
  );

  const { chartSeries, maxYLabel } = useMemo(() => {
    const colors = ['#10B981', '#F59E0B', '#3B82F6', '#E4E4E7'];
    const scaleMax =
      Math.ceil(Math.max(10, liveElapsedSeconds, ...allRuns.map((r) => r.durationSeconds)) / 2) * 2;

    const series = pipelines.map((p, idx) => {
      const baseRuns = [...p.buildRuns].slice(0, 8).reverse().map((r) => r.durationSeconds);

      if (p.id === runningPipelineId && liveElapsedSeconds > 0) {
        if (baseRuns.length >= 8) baseRuns.shift();
        baseRuns.push(liveElapsedSeconds);
      }

      return {
        id: p.id,
        name: p.name,
        color: colors[idx % colors.length],
        points: baseRuns.map((val, i) => ({
          x: baseRuns.length <= 1 ? 240 : 48 + (i / (baseRuns.length - 1)) * 390,
          y: 168 - (val / scaleMax) * 156,
          val,
        })),
      };
    });
    return { chartSeries: series, maxYLabel: scaleMax };
  }, [pipelines, allRuns, runningPipelineId, liveElapsedSeconds]);

  // ===========================================================================
  // 1. LOGIN & REGISTER
  // ===========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] font-['Inter',sans-serif] flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-[#111113] border border-[#27272A] rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <PipeGuardLogo />
            <div>
              <h1 className="text-sm font-semibold text-[#FAFAFA] leading-tight">
                PipeGuard
              </h1>
              <p className="text-xs text-[#71717A]">
                Pipeline & Model Monitor
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#09090B] border border-[#27272A] text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-1.5 rounded-md transition ${
                authMode === 'login'
                  ? 'bg-[#27272A] text-[#FAFAFA]'
                  : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-1.5 rounded-md transition ${
                authMode === 'register'
                  ? 'bg-[#27272A] text-[#FAFAFA]'
                  : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              Create account
            </button>
          </div>

          {authError && (
            <div className="p-2.5 rounded-lg bg-[#2A1215] border border-[#5C1D24] text-[#FCA5A5] text-xs flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="operator"
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
              />
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#A1A1AA] mb-1">
                  Confirm password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2 rounded-lg bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-50 text-xs font-semibold text-[#09090B] transition"
            >
              {authLoading
                ? 'Please wait...'
                : authMode === 'login'
                ? 'Continue'
                : 'Register'}
            </button>
          </form>

          
        </div>
      </div>
    );
  }

  const navTabs: Tab[] = [
    'dashboard',
    'pipelines',
    'registry',
    'settings',
    ...(currentUser.isAdmin ? (['users'] as Tab[]) : []),
  ];

  const tabLabels: Record<Tab, string> = {
    dashboard: 'Overview',
    pipelines: 'Pipelines',
    registry: 'Models',
    settings: 'Settings',
    users: 'Users',
  };

  // ===========================================================================
  // 2. MAIN WORKSPACE
  // ===========================================================================
  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] font-['Inter',sans-serif]">
      <header className="bg-[#111113] border-b border-[#27272A]">
        <div className="max-w-325 mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <PipeGuardLogo />
            <div className="flex items-baseline gap-2.5">
              <h1 className="text-sm font-semibold text-[#FAFAFA]">PipeGuard</h1>
              <span className="hidden sm:inline text-xs text-[#52525B]">/</span>
              <span className="hidden sm:inline text-xs text-[#71717A]">
                Pipeline & Model Monitor
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#18181B] border border-[#27272A] text-xs font-mono text-[#D4D4D8]">
              <span>{currentUser.username}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#27272A] text-[#A1A1AA]">
                {currentUser.isAdmin ? 'admin' : 'member'}
              </span>
            </div>

            <button
              onClick={loadAll}
              title="Refresh"
              className="p-2 rounded-md border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] text-[#A1A1AA] hover:text-[#FAFAFA] transition"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={() => setActiveTab('dashboard')}
              title="Open issues"
              className="relative p-2 rounded-md border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] text-[#A1A1AA] hover:text-[#FAFAFA] transition"
            >
              <Bell className="w-4 h-4" />
              {openIssues.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
              )}
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] text-xs font-medium text-[#A1A1AA] hover:text-[#FAFAFA] transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        <nav className="border-t border-[#27272A]/70">
          <div className="max-w-325 mx-auto px-6 flex items-center gap-6 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navTabs.map((id) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`py-2.5 text-xs font-medium border-b-2 transition whitespace-nowrap ${
                    isActive
                      ? 'text-[#FAFAFA] border-[#FAFAFA]'
                      : 'text-[#71717A] border-transparent hover:text-[#D4D4D8]'
                  }`}
                >
                  {tabLabels[id]}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="max-w-325 mx-auto px-6 py-6 space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-[#2A1215] border border-[#5C1D24] text-[#FCA5A5] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            pipelines={pipelines}
            runningPipelineId={runningPipelineId}
            liveElapsedSeconds={liveElapsedSeconds}
            handleRunPipeline={handleRunPipeline}
            selectPipeline={(p) => setSelectedPipelineId(p.id)}
            setInspectedRun={setInspectedRun}
            setActiveTab={setActiveTab}
            chartSeries={chartSeries}
            maxYLabel={maxYLabel}
            openIssues={openIssues}
            closedIssuesCount={stats?.closedIssuesCount ?? 0}
            errorRate={errorRate}
            pendingPrs={pendingPrs}
            registry={registry}
            latestInsight={latestInsight}
          />
        )}

        {activeTab === 'pipelines' && (
          <PipelinesTab
            apiBase={API_BASE}
            pipelines={pipelines}
            selectedPipeline={selectedPipeline}
            selectPipeline={(p) => setSelectedPipelineId(p.id)}
            registry={registry}
            stats={stats}
            allRunsCount={allRuns.length}
            runningPipelineId={runningPipelineId}
            handleRunPipeline={handleRunPipeline}
            inspectedRun={inspectedRun}
            testPrompt={testPrompt}
            setTestPrompt={setTestPrompt}
            onOpenCreate={() => setShowCreateModal(true)}
            onReload={loadAll}
          />
        )}

        {activeTab === 'registry' && (
          <RegistryTab apiBase={API_BASE} registry={registry} onReload={loadAll} />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            apiBase={API_BASE}
            pipelines={pipelines}
            registry={registry}
            stats={stats}
            strictJson={strictJson}
            setStrictJson={setStrictJson}
            onReload={loadAll}
          />
        )}

        {activeTab === 'users' && currentUser.isAdmin && (
          <UsersTab authBase={AUTH_BASE} currentUser={currentUser} />
        )}
      </main>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreatePipeline}
            className="w-full max-w-md p-5 rounded-xl bg-[#111113] border border-[#27272A] space-y-4"
          >
            <h2 className="text-sm font-semibold text-[#FAFAFA]">New pipeline</h2>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. docs-rag-indexer"
              className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newEnv}
                onChange={(e) => setNewEnv(e.target.value)}
                className="rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
              >
                <option value="DEV">DEV</option>
                <option value="STAGING">STAGING</option>
                <option value="PRODUCTION">PRODUCTION</option>
              </select>
              <input
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                placeholder="Model name"
                className="rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#71717A] mb-1">Temperature</label>
                <input
                  type="number"
                  step="0.1"
                  value={newTemp}
                  onChange={(e) => setNewTemp(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#71717A] mb-1">Max latency (s)</label>
                <input
                  type="number"
                  step="0.5"
                  value={newLatency}
                  onChange={(e) => setNewLatency(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#18181B] border border-[#27272A] text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] text-xs font-semibold text-[#09090B]"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
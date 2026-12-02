import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Layers,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Sun,
  UserPlus,
} from 'lucide-react';
import type { BuildRun, Pipeline, RegistryResponse, SystemStats } from './types';
import { DashboardTab } from './components/DashboardTab';
import { PipelinesTab } from './components/PipelinesTab';
import { RegistryTab } from './components/RegistryTab';
import { SettingsTab } from './components/SettingsTab';

const SERVER_BASE = 'http://localhost:5000';
const API_BASE = `${SERVER_BASE}/api/pipelines`;
const AUTH_BASE = `${SERVER_BASE}/api/auth`;

export type Tab = 'dashboard' | 'pipelines' | 'registry' | 'settings';

interface AuthUser {
  id: number;
  username: string;
  token?: string;
}

export default function App() {
  // Auth session state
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

  // Dashboard state
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [registry, setRegistry] = useState<RegistryResponse | null>(null);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedPipelineId, setSelectedPipelineId] = useState<number | null>(null);
  const [inspectedRun, setInspectedRun] = useState<BuildRun | null>(null);
  const [runningPipelineId, setRunningPipelineId] = useState<number | null>(null);
  const [strictJson, setStrictJson] = useState(true);
  const [testPrompt, setTestPrompt] = useState(
    'Return a valid JSON object with keys "status" and "summary".'
  );

  // Create Pipeline modal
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
      if (!pRes.ok) throw new Error('Backend API unreachable on port 5000');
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

  const handleLogout = () => {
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
    try {
      const res = await fetch(`${API_BASE}/${pipeline.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: testPrompt,
          requireJson: strictJson,
          triggeredBy: currentUser?.username ?? 'Control Center',
        }),
      });
      if (!res.ok) throw new Error('Pipeline execution failed');
      setInspectedRun(await res.json());
      await loadAll();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Run failed');
    } finally {
      setRunningPipelineId(null);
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
    const colors = ['#4ADE80', '#F87171', '#60A5FA', '#A78BFA'];
    const scaleMax = Math.ceil(Math.max(10, ...allRuns.map((r) => r.durationSeconds)) / 2) * 2;
    const series = pipelines.map((p, idx) => {
      const runs = [...p.buildRuns].slice(0, 8).reverse();
      return {
        id: p.id,
        name: p.name,
        color: colors[idx % colors.length],
        points: runs.map((r, i) => ({
          x: runs.length <= 1 ? 240 : 48 + (i / (runs.length - 1)) * 390,
          y: 168 - (r.durationSeconds / scaleMax) * 156,
          val: r.durationSeconds,
        })),
      };
    });
    return { chartSeries: series, maxYLabel: scaleMax };
  }, [pipelines, allRuns]);

  // ===========================================================================
  // 1. LOGIN & REGISTER GATE (PIPEGUARD AI THEME)
  // ===========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#0F1117] text-white font-['Inter',sans-serif] flex items-center justify-center p-4 selection:bg-[#7C3AED]/40">
        <div className="w-full max-w-md bg-[#16181D] border border-[#2D323E] rounded-2xl p-6 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <div
              className="p-2.5 rounded-lg flex items-center justify-center shadow-md"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 49.5%)' }}
            >
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold tracking-[2px] text-[#7C3AED] uppercase leading-[13.5px]">
                PIPEGUARD AI
              </p>
              <h1 className="text-[16px] font-bold tracking-[0.2px] text-white">
                Local LLMOps Control Center
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0F1117] border border-[#2D323E] text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-2 rounded-md transition ${
                authMode === 'login'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-2 rounded-md transition ${
                authMode === 'register'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              Register
            </button>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-[#2D0A0A] border border-[#7F1D1D] text-[#F87171] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
                Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="operator"
                className="w-full rounded-lg bg-[#0F1117] border border-[#2D323E] focus:border-[#7C3AED] px-3 py-2.5 text-xs text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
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
                className="w-full rounded-lg bg-[#0F1117] border border-[#2D323E] focus:border-[#7C3AED] px-3 py-2.5 text-xs text-white outline-none"
              />
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#9CA3AF] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg bg-[#0F1117] border border-[#2D323E] focus:border-[#7C3AED] px-3 py-2.5 text-xs text-white outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-xs font-bold text-white transition"
            >
              {authMode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" />
                  {authLoading ? 'Signing in...' : 'Sign In to Control Center'}
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  {authLoading ? 'Creating account...' : 'Register & Enter Control Center'}
                </>
              )}
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#9CA3AF]">
            <Lock className="w-3 h-3 text-[#7C3AED]" />
            <span>PBKDF2 Hashed Credentials • SQLite Store</span>
          </div>
        </div>
      </div>
    );
  }

  // ===========================================================================
  // 2. AUTHENTICATED PIPEGUARD AI CONTROL CENTER
  // ===========================================================================
  return (
    <div className="min-h-screen bg-[#0F1117] text-white font-['Inter',sans-serif] selection:bg-[#7C3AED]/40">
      <header className="bg-[#16181D] border-b border-[#2D323E]">
        <div className="max-w-325 mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="p-2.5 rounded-lg flex items-center justify-center shadow-md"
              style={{ background: 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 49.5%)' }}
            >
              <Layers className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <p className="text-[9px] font-bold tracking-[2px] text-[#7C3AED] uppercase leading-[13.5px]">
                PIPEGUARD AI
              </p>
              <h1 className="text-[15px] font-bold tracking-[0.2px] text-white leading-[22.5px]">
                Local LLMOps Control Center
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-lg bg-[#1E2128] border border-[#2D323E] text-xs font-semibold text-[#A78BFA]">
              @{currentUser.username}
            </span>
            <button
              onClick={loadAll}
              title="Refresh"
              className="px-2.75 py-2.25 rounded-lg border border-[#2D323E] bg-[#1E2128] hover:border-[#7C3AED]/60 text-[#9CA3AF] hover:text-white transition"
            >
              <RefreshCw className="w-4.5 h-4.5" />
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              title="Open Issues"
              className="relative px-2.75 py-2.25 rounded-lg border border-[#2D323E] bg-[#1E2128] hover:border-[#7C3AED]/60 text-[#9CA3AF] hover:text-white transition"
            >
              <Bell className="w-4.5 h-4.5" />
              {openIssues.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F87171]" />
              )}
            </button>
            <div className="px-2.75 py-2.25 rounded-lg border border-[#2D323E] bg-[#1E2128] text-[#9CA3AF]">
              <Sun className="w-4.5 h-4.5" />
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2D323E] bg-[#1E2128] hover:border-[#F87171]/60 text-xs font-semibold text-[#9CA3AF] hover:text-[#F87171] transition"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>

        <nav className="border-t border-[#2D323E] bg-[#16181D]">
          <div className="max-w-325 mx-auto px-6 flex flex-wrap items-center">
            {(['dashboard', 'pipelines', 'registry', 'settings'] as Tab[]).map((id) => {
              const labels: Record<Tab, string> = {
                dashboard: 'Dashboard',
                pipelines: 'Pipelines',
                registry: 'Model Registry',
                settings: 'Settings',
              };
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`px-4 py-3 text-[13px] font-semibold tracking-[0.3px] border-x border-t -mb-px transition ${
                    isActive
                      ? 'text-[#7C3AED] border-[#7C3AED] bg-[#1E2128]'
                      : 'text-[#9CA3AF] border-[#2D323E] hover:text-white bg-transparent'
                  }`}
                >
                  {labels[id]}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="max-w-325 mx-auto px-6 py-6 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-[#2D0A0A] border border-[#7F1D1D] text-[#F87171] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            pipelines={pipelines}
            runningPipelineId={runningPipelineId}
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
      </main>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleCreatePipeline}
            className="w-full max-w-md p-6 rounded-xl bg-[#1E2128] border border-[#2D323E] space-y-4"
          >
            <h2 className="text-base font-bold text-white">Create Pipeline</h2>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Pipeline name"
              className="w-full rounded-lg bg-[#16181D] border border-[#2D323E] px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newEnv}
                onChange={(e) => setNewEnv(e.target.value)}
                className="rounded-lg bg-[#16181D] border border-[#2D323E] px-3 py-2 text-xs text-white"
              >
                <option value="DEV">DEV</option>
                <option value="STAGING">STAGING</option>
                <option value="PRODUCTION">PRODUCTION</option>
              </select>
              <input
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                placeholder="Model"
                className="rounded-lg bg-[#16181D] border border-[#2D323E] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                step="0.1"
                value={newTemp}
                onChange={(e) => setNewTemp(Number(e.target.value))}
                className="rounded-lg bg-[#16181D] border border-[#2D323E] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                step="0.5"
                value={newLatency}
                onChange={(e) => setNewLatency(Number(e.target.value))}
                className="rounded-lg bg-[#16181D] border border-[#2D323E] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg bg-[#16181D] border border-[#2D323E] text-xs text-[#9CA3AF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#7C3AED] text-xs font-bold text-white"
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
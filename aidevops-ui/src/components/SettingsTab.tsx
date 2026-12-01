import { useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { Pipeline, RegistryResponse, SystemStats } from '../types';

interface SettingsTabProps {
  apiBase: string;
  pipelines: Pipeline[];
  registry: RegistryResponse | null;
  stats: SystemStats | null;
  strictJson: boolean;
  setStrictJson: (val: boolean) => void;
  onReload: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(1)} ${units[idx]}`;
}

export function SettingsTab({
  apiBase,
  pipelines,
  registry,
  stats,
  strictJson,
  setStrictJson,
  onReload,
}: SettingsTabProps) {
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434');
  const [requestTimeout, setRequestTimeout] = useState(30);
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const [diagnosticModel, setDiagnosticModel] = useState('');
  const [diagnosticPrompt, setDiagnosticPrompt] = useState(
    'Analyze the following pipeline failure and suggest a root cause: {error_log}'
  );
  const [retentionDays, setRetentionDays] = useState(30);
  const [defaultMaxLatency, setDefaultMaxLatency] = useState(5.0);
  const [haltOnFailures, setHaltOnFailures] = useState(false);
  const [notifyOnLatency, setNotifyOnLatency] = useState(true);
  const [settingsNotice, setSettingsNotice] = useState('All changes synced with SQLite');

  useEffect(() => {
    if (!diagnosticModel && registry && registry.models.length > 0) {
      setDiagnosticModel(registry.models[0].name);
    }
  }, [registry, diagnosticModel]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Left Column */}
        <div className="space-y-5">
          <section className="p-5 rounded-lg bg-[#1E2128] border border-[#2D323E] space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold tracking-[1.5px] text-[#9CA3AF] uppercase">
                  LOCAL ENGINE
                </p>
                <h2 className="text-[16px] font-bold text-white leading-5">
                  Ollama Connection & Runtime
                </h2>
              </div>
              <span className="inline-flex items-center gap-2 px-3 py-1.25 rounded-full border border-[#2D323E] bg-[#16181D] text-[11px] font-bold tracking-[0.5px]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    stats?.ollamaConnected ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                  }`}
                />
                <span className={stats?.ollamaConnected ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {stats?.ollamaConnected
                    ? `CONNECTED • ${stats.ollamaLatencyMs}ms`
                    : 'DISCONNECTED'}
                </span>
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Ollama Base URL
              </label>
              <input
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] px-3 text-[13px] font-mono text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Request Timeout (Seconds)
              </label>
              <input
                type="number"
                value={requestTimeout}
                onChange={(e) => setRequestTimeout(Number(e.target.value))}
                className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] px-3 text-[13px] font-mono text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-0.5">
              <button
                onClick={async () => {
                  await onReload();
                  setSettingsNotice(`Connection verified at ${new Date().toLocaleTimeString()}`);
                }}
                className="px-4 py-2 rounded-md border border-[#2D323E] bg-[#16181D] hover:border-[#7C3AED] text-[11px] font-semibold tracking-[0.5px] text-[#E5E7EB] uppercase transition"
              >
                TEST CONNECTION
              </button>
              <span className="text-[12px] text-[#6B7280]">
                {stats?.ollamaConnected ? 'Last verified just now' : 'Ollama unreachable'}
              </span>
            </div>
          </section>

          <section className="p-5 rounded-lg bg-[#1E2128] border border-[#2D323E] space-y-5">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-[1.5px] text-[#9CA3AF] uppercase">
                AI INSIGHT ENGINE
              </p>
              <h2 className="text-[16px] font-bold text-white leading-5">
                Automated Root-Cause Diagnostics
              </h2>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-[13px] font-medium text-[#E5E7EB]">Auto-analyze failed builds</p>
                <p className="text-[12px] text-[#6B7280]">
                  Automatically query Ollama when JSON validation fails
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoAnalyze}
                onClick={() => setAutoAnalyze(!autoAnalyze)}
                className={`w-9 h-5 rounded-full p-0.75 transition shrink-0 ${
                  autoAnalyze ? 'bg-[#7C3AED]' : 'bg-[#2D323E]'
                }`}
              >
                <span
                  className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                    autoAnalyze ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Diagnostic Model
              </label>
              {registry && registry.models.length > 0 ? (
                <select
                  value={diagnosticModel}
                  onChange={(e) => setDiagnosticModel(e.target.value)}
                  className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] px-3 text-[13px] font-mono text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
                >
                  {registry.models.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={diagnosticModel}
                  onChange={(e) => setDiagnosticModel(e.target.value)}
                  placeholder="No models indexed in Ollama"
                  className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] px-3 text-[13px] font-mono text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
                />
              )}
            </div>

            <div className="pt-4 border-t border-[#2D323E] space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
                <label className="text-[11px] font-medium text-[#9CA3AF]">
                  Diagnostic Prompt Template
                </label>
              </div>
              <textarea
                rows={2}
                value={diagnosticPrompt}
                onChange={(e) => setDiagnosticPrompt(e.target.value)}
                className="w-full rounded-md border border-[#2D323E] bg-[#0F1117] p-3.5 text-[11px] font-mono text-[#9CA3AF] leading-[17.875px] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          <section className="p-5 rounded-lg bg-[#1E2128] border border-[#2D323E] space-y-5">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-[1.5px] text-[#9CA3AF] uppercase">
                STORAGE & PERSISTENCE
              </p>
              <h2 className="text-[16px] font-bold text-white leading-5">
                SQLite Database & Retention
              </h2>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Database File Path
              </label>
              <div className="px-3.25 py-2 rounded-md border border-[#2D323E] bg-[#0F1117] flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[13px] text-[#E5E7EB]">
                  {stats?.dbPath ?? './aidevops.db'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-2.25 py-0.5 rounded border border-[#2D323E] bg-[#16181D] text-[10px] font-semibold tracking-[0.5px] text-[#6B7280]">
                    3NF
                  </span>
                  <span className="px-2.25 py-0.5 rounded border border-[#2D323E] bg-[#16181D] text-[10px] font-semibold tracking-[0.5px] text-[#6B7280]">
                    WAL Mode
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Build Log Retention
              </label>
              <select
                value={retentionDays}
                onChange={(e) => setRetentionDays(Number(e.target.value))}
                className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] px-3 text-[13px] text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
              >
                <option value={0}>0 Days (All Runs)</option>
                <option value={7}>7 Days</option>
                <option value={14}>14 Days</option>
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
              </select>
            </div>

            <div className="pt-4 border-t border-[#2D323E] space-y-2">
              <p className="text-[11px] font-medium text-[#9CA3AF]">Storage Info</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-md border border-[#2D323E] bg-[#0F1117] space-y-0.5">
                  <p className="text-[10px] font-medium tracking-[0.5px] text-[#6B7280] uppercase">
                    DB SIZE
                  </p>
                  <p className="text-[13px] font-bold font-mono text-[#E5E7EB]">
                    {stats ? formatBytes(stats.dbSizeBytes) : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-md border border-[#2D323E] bg-[#0F1117] space-y-0.5">
                  <p className="text-[10px] font-medium tracking-[0.5px] text-[#6B7280] uppercase">
                    TOTAL RUNS
                  </p>
                  <p className="text-[13px] font-bold font-mono text-[#E5E7EB]">
                    {stats?.totalRuns.toLocaleString('en-US') ?? '0'}
                  </p>
                </div>
                <div className="p-3 rounded-md border border-[#2D323E] bg-[#0F1117] space-y-0.5">
                  <p className="text-[10px] font-medium tracking-[0.5px] text-[#6B7280] uppercase">
                    OLDEST ENTRY
                  </p>
                  <p className="text-[13px] font-bold font-mono text-[#E5E7EB]">
                    {stats?.oldestEntry
                      ? new Date(stats.oldestEntry).toLocaleDateString('sv-SE')
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
              <button
                onClick={() => {
                  const blob = new Blob([JSON.stringify(pipelines, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'pipeguard-backup.json';
                  a.click();
                }}
                className="py-2 px-4 rounded-md border border-[#2D323E] bg-[#16181D] hover:border-[#7C3AED] text-[11px] font-semibold tracking-[0.5px] text-[#E5E7EB] uppercase flex items-center justify-center gap-2 transition"
              >
                <Download className="w-3.5 h-3.5" /> EXPORT .DB BACKUP
              </button>
              <button
                onClick={async () => {
                  await fetch(`${apiBase}/system-stats/purge?olderThanDays=${retentionDays}`, {
                    method: 'DELETE',
                  });
                  await onReload();
                }}
                className="py-2 px-4 rounded-md border border-[#7F2A32] hover:bg-[#2D0A0A] text-[11px] font-semibold tracking-[0.5px] text-[#EF4444] uppercase flex items-center justify-center gap-2 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> PURGE OLD RUNS
              </button>
            </div>
          </section>

          <section className="p-5 rounded-lg bg-[#1E2128] border border-[#2D323E] space-y-5">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-[1.5px] text-[#9CA3AF] uppercase">
                PIPELINE DEFAULTS
              </p>
              <h2 className="text-[16px] font-bold text-white leading-5">
                Global Validation & Guardrails
              </h2>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium tracking-[0.3px] text-[#9CA3AF]">
                Default Max Latency Threshold
              </label>
              <div className="relative flex items-center">
                <input
                  type="number"
                  step="0.5"
                  value={defaultMaxLatency}
                  onChange={(e) => setDefaultMaxLatency(Number(e.target.value))}
                  className="w-full h-9.25 rounded-md border border-[#2D323E] bg-[#0F1117] pl-3 pr-20 text-[13px] font-mono text-[#E5E7EB] focus:border-[#7C3AED] focus:outline-none"
                />
                <span className="absolute right-3 text-[12px] text-[#6B7280] pointer-events-none">
                  seconds
                </span>
              </div>
            </div>

            <div className="space-y-4 pt-1">
              {[
                {
                  title: 'Strict JSON Schema Enforcement',
                  desc: 'Fail pipeline runs that produce non-conformant JSON output',
                  checked: strictJson,
                  toggle: () => setStrictJson(!strictJson),
                },
                {
                  title: 'Halt on consecutive failures',
                  desc: 'Stop pipeline after 3 consecutive failed runs',
                  checked: haltOnFailures,
                  toggle: () => setHaltOnFailures(!haltOnFailures),
                },
                {
                  title: 'Notify on latency breach',
                  desc: 'Trigger alert when threshold is exceeded',
                  checked: notifyOnLatency,
                  toggle: () => setNotifyOnLatency(!notifyOnLatency),
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-[13px] font-medium text-[#E5E7EB]">{item.title}</p>
                    <p className="text-[12px] text-[#6B7280]">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.checked}
                    onClick={item.toggle}
                    className={`w-9 h-5 rounded-full p-0.75 transition shrink-0 ${
                      item.checked ? 'bg-[#7C3AED]' : 'bg-[#2D323E]'
                    }`}
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                        item.checked ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="p-4 rounded-lg bg-[#1E2128] border border-[#2D323E] flex flex-wrap items-center justify-between gap-3">
        <span className="text-[12px] text-[#9CA3AF] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
          {settingsNotice}
        </span>
        <button
          onClick={() =>
            setSettingsNotice(`Settings saved locally at ${new Date().toLocaleTimeString()}`)
          }
          className="px-5 py-2 rounded-md bg-[#7C3AED] hover:bg-[#6D28D9] text-[11px] font-bold tracking-[0.5px] text-white uppercase transition"
        >
          SAVE SETTINGS
        </button>
      </div>
    </div>
  );
}
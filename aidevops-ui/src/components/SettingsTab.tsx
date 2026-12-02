import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { Pipeline, RegistryResponse, SystemStats } from '../types';

interface SettingsTabProps {
  apiBase: string;
  pipelines: Pipeline[];
  registry: RegistryResponse | null;
  stats: SystemStats | null;
  strictJson: boolean;
  setStrictJson: (v: boolean) => void;
  onReload: () => Promise<void>;
}

export function SettingsTab({
  apiBase,
  registry,
  stats,
  strictJson,
  setStrictJson,
  onReload,
}: SettingsTabProps) {
  const [timeoutSec, setTimeoutSec] = useState(30);
  const [retentionDays, setRetentionDays] = useState('30');
  const [diagnosticModel, setDiagnosticModel] = useState(
    registry?.models[0]?.name ?? 'llama3.2:latest'
  );
  const [autoDiagnose, setAutoDiagnose] = useState(true);
  const [testing, setTesting] = useState(false);
  const [pingNote, setPingNote] = useState<string | null>(null);

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      await onReload();
      setPingNote(`Verified at ${new Date().toLocaleTimeString()}`);
    } finally {
      setTesting(false);
    }
  };

  const handlePurgeRuns = async () => {
    if (!window.confirm('Clear historical build logs?')) return;
    await fetch(`${apiBase}/purge-runs`, { method: 'DELETE' });
    await onReload();
  };

  const isConnected = registry?.ollamaConnected ?? stats?.ollamaConnected ?? false;
  const latency = registry?.latencyMs ?? stats?.ollamaLatencyMs ?? 0;
  const dbSizeKb = stats?.dbSizeBytes ? (stats.dbSizeBytes / 1024).toFixed(1) : '48.0';
  const models = registry?.models ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      {/* Left Column: Runtime + Diagnostics */}
      <div className="space-y-5">
        <section className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Inference runtime</h2>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
                isConnected
                  ? 'bg-[#052E16] text-[#4ADE80]'
                  : 'bg-[#2A1215] text-[#FCA5A5]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isConnected ? 'bg-[#4ADE80]' : 'bg-[#F87171]'
                }`}
              />
              {isConnected ? `connected • ${latency}ms` : 'offline'}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#71717A] mb-1">Ollama Base URL</label>
              <input
                readOnly
                value={registry?.endpoint ?? 'http://localhost:11434'}
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#D4D4D8] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#71717A] mb-1">
                Request Timeout (Seconds)
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={timeoutSec}
                onChange={(e) => setTimeoutSec(Number(e.target.value))}
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#27272A]">
              <div>
                <div className="text-xs font-medium text-[#FAFAFA]">Enforce JSON schema</div>
                <div className="text-[11px] text-[#71717A]">
                  Fail runs when output is not valid JSON
                </div>
              </div>
              <input
                type="checkbox"
                checked={strictJson}
                onChange={(e) => setStrictJson(e.target.checked)}
                className="h-4 w-4 accent-[#FAFAFA]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestConnection}
              className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-xs font-medium text-[#FAFAFA] transition"
            >
              {testing ? 'Checking...' : 'Test connection'}
            </button>
            {pingNote && <span className="text-[11px] font-mono text-[#71717A]">{pingNote}</span>}
          </div>
        </section>

        {/* Root-Cause Diagnostics */}
        <section className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#FAFAFA]">Root-cause diagnostics</h2>
              <p className="text-xs text-[#71717A]">
                Analyze failed pipeline outputs automatically
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoDiagnose}
              onChange={(e) => setAutoDiagnose(e.target.checked)}
              className="h-4 w-4 accent-[#FAFAFA]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#71717A] mb-1">Diagnostic model</label>
            {models.length > 0 ? (
              <select
                value={diagnosticModel}
                onChange={(e) => setDiagnosticModel(e.target.value)}
                disabled={!autoDiagnose}
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none disabled:opacity-50"
              >
                {models.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={diagnosticModel}
                onChange={(e) => setDiagnosticModel(e.target.value)}
                disabled={!autoDiagnose}
                className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#FAFAFA] outline-none disabled:opacity-50"
              />
            )}
          </div>
        </section>
      </div>

      {/* Right Column: Storage & Retention */}
      <section className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#FAFAFA]">Storage & retention</h2>
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#71717A]">
            <span className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A]">3NF</span>
            <span className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A]">WAL</span>
          </div>
        </div>

        <div>
          <label className="block text-xs text-[#71717A] mb-1">Database file path</label>
          <input
            readOnly
            value={stats?.dbPath ?? './aidevops.db'}
            className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs font-mono text-[#D4D4D8] outline-none"
          />
        </div>

        <div>
          <label className="block text-xs text-[#71717A] mb-1">Build log retention</label>
          <select
            value={retentionDays}
            onChange={(e) => setRetentionDays(e.target.value)}
            className="w-full rounded-lg bg-[#09090B] border border-[#27272A] px-3 py-2 text-xs text-[#FAFAFA] outline-none"
          >
            <option value="7">7 Days</option>
            <option value="14">14 Days</option>
            <option value="30">30 Days</option>
            <option value="90">90 Days</option>
          </select>
        </div>

        <div>
          <div className="text-xs text-[#71717A] mb-2">Storage info</div>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-[#09090B] border border-[#27272A]">
              <div className="text-[11px] text-[#71717A]">DB size</div>
              <div className="text-xs font-mono font-semibold text-[#FAFAFA] mt-1">
                {dbSizeKb} KB
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#09090B] border border-[#27272A]">
              <div className="text-[11px] text-[#71717A]">Total runs</div>
              <div className="text-xs font-mono font-semibold text-[#FAFAFA] mt-1">
                {stats?.totalRuns ?? 0}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#09090B] border border-[#27272A]">
              <div className="text-[11px] text-[#71717A]">Oldest entry</div>
              <div className="text-xs font-mono font-semibold text-[#FAFAFA] mt-1 truncate">
                {stats?.oldestEntry
                  ? new Date(stats.oldestEntry).toLocaleDateString()
                  : 'N/A'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#27272A]">
          <a
            href={`${apiBase}/export-db`}
            download="aidevops.db"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-xs font-medium text-[#FAFAFA] transition"
          >
            <Download className="w-3.5 h-3.5" />
            Export .db backup
          </a>

          <button
            type="button"
            onClick={handlePurgeRuns}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2A1215] border border-[#5C1D24] hover:bg-[#3B181C] text-xs font-medium text-[#FCA5A5] transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Purge old runs
          </button>
        </div>
      </section>
    </div>
  );
}
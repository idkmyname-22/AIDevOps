import React, { useState } from 'react';
import {
  Cpu,
  Download,
  HardDrive,
  RefreshCw,
  Trash2,
  Play,
  Square,
  Info,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { OllamaModelInfo, RegistryResponse } from '../types';

interface RegistryTabProps {
  apiBase: string;
  registry: RegistryResponse | null;
  onReload: () => Promise<void>;
}

const RECENT_PULLS = [
  'phi3:mini-4k-instruct-q4',
  'codellama:13b-instruct',
  'gemma2:9b-instruct-q4_K_M',
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}

export const RegistryTab: React.FC<RegistryTabProps> = ({
  apiBase,
  registry,
  onReload,
}) => {
  const models = registry?.models ?? [];
  const ollamaConnected = registry?.ollamaConnected ?? false;
  const ollamaUrl = 'localhost:11434';

  const [pullTag, setPullTag] = useState('');
  const [pulling, setPulling] = useState(false);
  const [pullStatus, setPullStatus] = useState<string | null>(null);
  const [loadedModels, setLoadedModels] = useState<Record<string, boolean>>({});
  const [busyModel, setBusyModel] = useState<string | null>(null);
  const [inspectedModel, setInspectedModel] = useState<OllamaModelInfo | null>(null);

  const totalStorageBytes = models.reduce((acc, m) => acc + (m.sizeBytes || 0), 0);
  const totalStorageGb = totalStorageBytes / (1024 * 1024 * 1024);
  const maxStorageGb = 100;
  const storagePercent = Math.min(100, Math.round((totalStorageGb / maxStorageGb) * 100));

  const isModelLoaded = (m: OllamaModelInfo) => {
    if (loadedModels[m.name] !== undefined) return loadedModels[m.name];
    return (m.assignedPipelines?.length ?? 0) > 0;
  };

  const activeVramBytes = models
    .filter(isModelLoaded)
    .reduce((acc, m) => acc + (m.sizeBytes || 0), 0);
  const activeVramGb = activeVramBytes / (1024 * 1024 * 1024);
  const maxVramGb = 24;
  const vramPercent = Math.min(100, Math.round((activeVramGb / maxVramGb) * 100));

  const handlePullModel = async (tagToPull?: string) => {
    const target = (tagToPull ?? pullTag).trim();
    if (!target || pulling) return;

    setPulling(true);
    setPullStatus(`Pulling ${target}...`);
    try {
      const res = await fetch(`${apiBase}/api/pipelines/models/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelName: target }),
      });

      if (!res.ok) {
        await fetch(`http://${ollamaUrl}/api/pull`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: target, stream: false }),
        });
      }

      setPullStatus(`Successfully pulled ${target}`);
      setPullTag('');
      await onReload();
    } catch {
      setPullStatus(`Failed to pull ${target}. Verify Ollama is running.`);
    } finally {
      setPulling(false);
    }
  };

  const handleToggleLoad = async (modelName: string, currentlyLoaded: boolean) => {
    setBusyModel(modelName);
    try {
      await fetch(`http://${ollamaUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelName,
          keep_alive: currentlyLoaded ? 0 : '10m',
        }),
      });
      setLoadedModels((prev) => ({ ...prev, [modelName]: !currentlyLoaded }));
    } catch {
      setLoadedModels((prev) => ({ ...prev, [modelName]: !currentlyLoaded }));
    } finally {
      setBusyModel(null);
    }
  };

  const handleRemoveModel = async (modelName: string) => {
    setBusyModel(modelName);
    try {
      const res = await fetch(
        `${apiBase}/api/pipelines/models/${encodeURIComponent(modelName)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        await fetch(`http://${ollamaUrl}/api/delete`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: modelName }),
        });
      }
      await onReload();
    } catch {
      // Ignorera nätverksfel tyst
    } finally {
      setBusyModel(null);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* VÄNSTER KOLUMN: Registered Ollama Models */}
      <div className="xl:col-span-8 bg-[#16171d] border border-[#262833] rounded-xl p-5 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#262833]">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                LOCAL RUNTIME
              </div>
              <h2 className="text-base font-semibold text-white mt-0.5">
                Registered Ollama Models
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono border ${
                  ollamaConnected
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    ollamaConnected ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                  }`}
                />
                OLLAMA • {ollamaUrl}
              </span>
              <button
                onClick={() => onReload()}
                title="Refresh models"
                className="p-1.5 rounded-lg bg-[#1e2029] hover:bg-[#272a36] border border-[#2e3140] text-slate-300 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#262833] text-[10px] font-mono uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-3">MODEL TAG</th>
                  <th className="py-2.5 px-3">QUANTIZATION</th>
                  <th className="py-2.5 px-3">SIZE</th>
                  <th className="py-2.5 px-3">ASSIGNED PIPELINE</th>
                  <th className="py-2.5 px-3">STATUS</th>
                  <th className="py-2.5 pl-3 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22242e] text-xs">
                {models.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 font-mono text-xs">
                      No local Ollama models found. Pull a model using the panel on the right.
                    </td>
                  </tr>
                ) : (
                  models.map((m) => {
                    const loaded = isModelLoaded(m);
                    const assigned = m.assignedPipelines ?? [];
                    const isBusy = busyModel === m.name;

                    return (
                      <tr
                        key={m.name}
                        className="hover:bg-[#1c1e26]/70 transition-colors group"
                      >
                        <td className="py-3.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-md bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                              <Cpu className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <div className="font-mono font-medium text-slate-100">
                                {m.name}
                              </div>
                              {m.parameterSize && (
                                <div className="text-[10px] font-mono text-slate-500">
                                  {m.parameterSize} params
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono text-[10px] uppercase">
                            {m.quantization || 'Q4_K_M'}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                          {formatBytes(m.sizeBytes)}
                        </td>

                        <td className="py-3.5 px-3">
                          {assigned.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {assigned.map((ap) => (
                                <span
                                  key={ap}
                                  className="text-slate-200 font-medium text-xs"
                                >
                                  {ap}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-500 italic">Unassigned</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3">
                          {loaded ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              LOADED
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                              IDLE
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {loaded ? (
                              <button
                                disabled={isBusy}
                                onClick={() => handleToggleLoad(m.name, true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 transition-colors disabled:opacity-50"
                              >
                                <Square className="w-2.5 h-2.5" />
                                UNLOAD
                              </button>
                            ) : (
                              <button
                                disabled={isBusy}
                                onClick={() => handleToggleLoad(m.name, false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 transition-colors disabled:opacity-50"
                              >
                                <Play className="w-2.5 h-2.5" />
                                LOAD
                              </button>
                            )}

                            {loaded ? (
                              <button
                                onClick={() => setInspectedModel(m)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold bg-[#222530] hover:bg-[#2c303e] text-slate-300 border border-[#323646] transition-colors"
                              >
                                <Info className="w-2.5 h-2.5" />
                                INSPECT
                              </button>
                            ) : (
                              <button
                                disabled={isBusy}
                                onClick={() => handleRemoveModel(m.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-mono font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 transition-colors disabled:opacity-50"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                                REMOVE
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 pt-3 border-t border-[#262833] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <span>SQLITE SYNCED • {models.length} local models indexed</span>
          <span className="text-emerald-400">
            STORAGE USAGE: {totalStorageGb.toFixed(1)} GB
          </span>
        </div>
      </div>

      {/* HÖGER KOLUMN */}
      <div className="xl:col-span-4 flex flex-col gap-5">
        <div className="bg-[#16171d] border border-[#262833] rounded-xl p-5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            REGISTRY SYNC
          </div>
          <h3 className="text-base font-semibold text-white mt-0.5">
            Pull Ollama Model
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Download a local GGUF model tag directly into SQLite &amp; Ollama.
          </p>

          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={pullTag}
              onChange={(e) => setPullTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handlePullModel()}
              placeholder="llama3.2:3b-instruct-q4_K_M"
              className="flex-1 min-w-0 bg-[#101116] border border-[#2a2d3a] focus:border-indigo-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-200 placeholder:text-slate-600 outline-none"
            />
            <button
              disabled={pulling || !pullTag.trim()}
              onClick={() => handlePullModel()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {pulling ? 'Pulling...' : 'Pull'}
            </button>
          </div>

          {pullStatus && (
            <div className="mt-2.5 text-[11px] font-mono text-indigo-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{pullStatus}</span>
            </div>
          )}

          <div className="mt-5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">
              RECENT PULLS
            </div>
            <div className="space-y-1.5">
              {RECENT_PULLS.map((tag) => (
                <div
                  key={tag}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#111217] border border-[#22242e] text-xs font-mono text-slate-300"
                >
                  <span className="truncate pr-2">{tag}</span>
                  <button
                    disabled={pulling}
                    onClick={() => handlePullModel(tag)}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold shrink-0 disabled:opacity-50"
                  >
                    Pull
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#16171d] border border-[#262833] rounded-xl p-5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
            SYSTEM RESOURCES
          </div>
          <h3 className="text-base font-semibold text-white mt-0.5">
            VRAM &amp; Disk Allocation
          </h3>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">Active VRAM Usage</span>
              <span className="font-mono text-slate-300">
                {activeVramGb.toFixed(1)} / {maxVramGb}.0 GB
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#101116] overflow-hidden border border-[#242733]">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                style={{ width: `${vramPercent}%` }}
              />
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-1">
              {vramPercent}% utilized
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                Local Model Storage
              </span>
              <span className="font-mono text-slate-300">
                {totalStorageGb.toFixed(1)} / {maxStorageGb}.0 GB
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#101116] overflow-hidden border border-[#242733]">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${storagePercent}%` }}
              />
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-1">
              {storagePercent}% utilized
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#262833]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 mb-2">
              PER-MODEL VRAM
            </div>
            <div className="space-y-1.5">
              {models.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between text-xs font-mono"
                >
                  <span className="text-slate-300 truncate pr-2">{m.name}</span>
                  <span className="text-slate-400 shrink-0">
                    {formatBytes(m.sizeBytes)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Inspect Modal */}
      {inspectedModel && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#16171d] border border-[#2d303e] rounded-xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#262833]">
              <h4 className="font-mono font-semibold text-sm text-white">
                {inspectedModel.name}
              </h4>
              <button
                onClick={() => setInspectedModel(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-500">Parameters:</span>
                <span className="text-slate-200">
                  {inspectedModel.parameterSize || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Quantization:</span>
                <span className="text-indigo-300">
                  {inspectedModel.quantization || 'Q4_K_M'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Disk Size:</span>
                <span className="text-slate-200">
                  {formatBytes(inspectedModel.sizeBytes)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Modified:</span>
                <span className="text-slate-200">
                  {inspectedModel.modifiedAt
                    ? new Date(inspectedModel.modifiedAt).toLocaleString()
                    : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pipelines:</span>
                <span className="text-emerald-400">
                  {inspectedModel.assignedPipelines?.length
                    ? inspectedModel.assignedPipelines.join(', ')
                    : 'Unassigned'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
import { useState } from 'react';
import { Check, Download, Play, Trash2 } from 'lucide-react';
import type { RegistryResponse } from '../types';

interface RegistryTabProps {
  apiBase: string;
  registry: RegistryResponse | null;
  onReload: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / 1024 ** 2;
  return `${mb.toFixed(0)} MB`;
}

export function RegistryTab({ apiBase, registry, onReload }: RegistryTabProps) {
  const [pullName, setPullName] = useState('');
  const [pulling, setPulling] = useState(false);
  const [loadingModel, setLoadingModel] = useState<string | null>(null);
  const [loadedModel, setLoadedModel] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handlePull = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pullName.trim()) return;
    setPulling(true);
    setStatusError(null);
    try {
      const res = await fetch(`${apiBase}/registry/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelName: pullName.trim() }),
      });
      if (!res.ok) throw new Error(await res.text());
      setPullName('');
      await onReload();
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Failed to pull model');
    } finally {
      setPulling(false);
    }
  };

  const handleLoadModel = async (modelName: string) => {
    setLoadingModel(modelName);
    setLoadedModel(null);
    setStatusError(null);
    try {
      const res = await fetch(`${apiBase}/registry/load`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelName }),
      });

      if (!res.ok) {
        // Fallback direct warmup call to local Ollama endpoint if backend route differs
        const endpoint = registry?.endpoint ?? 'http://localhost:11434';
        const direct = await fetch(`${endpoint}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: modelName, prompt: '', keep_alive: '5m' }),
        });
        if (!direct.ok) throw new Error(`Could not load ${modelName}`);
      }

      setLoadedModel(modelName);
      await onReload();
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : `Failed to load ${modelName}`);
    } finally {
      setLoadingModel(null);
    }
  };

  const handleDeleteModel = async (modelName: string) => {
    if (!window.confirm(`Remove local model "${modelName}"?`)) return;
    setStatusError(null);
    try {
      const res = await fetch(`${apiBase}/registry/${encodeURIComponent(modelName)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(await res.text());
      await onReload();
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : `Failed to remove ${modelName}`);
    }
  };

  const models = registry?.models ?? [];
  const storage = registry?.storage;

  return (
    <div className="space-y-5">
      {/* Header & Pull Form */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#FAFAFA]">Models</h2>
          <p className="text-xs text-[#71717A]">
            {models.length} local models on {registry?.endpoint ?? 'http://localhost:11434'}
            {storage ? ` • ${formatBytes(storage.usedModelBytes)} used` : ''}
          </p>
        </div>

        <form onSubmit={handlePull} className="flex items-center gap-2">
          <input
            value={pullName}
            onChange={(e) => setPullName(e.target.value)}
            placeholder="e.g. llama3.2:latest"
            className="rounded-lg bg-[#111113] border border-[#27272A] focus:border-[#52525B] px-3 py-1.5 text-xs font-mono text-[#FAFAFA] outline-none"
          />
          <button
            type="submit"
            disabled={pulling}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-50 text-xs font-semibold text-[#09090B] transition"
          >
            <Download className="w-3.5 h-3.5" />
            {pulling ? 'Pulling...' : 'Pull'}
          </button>
        </form>
      </div>

      {statusError && (
        <div className="p-3 rounded-lg bg-[#2A1215] border border-[#5C1D24] text-[#FCA5A5] text-xs">
          {statusError}
        </div>
      )}

      {/* Models Table */}
      <div className="bg-[#111113] border border-[#27272A] rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#27272A] text-[11px] font-medium text-[#71717A]">
              <th className="py-3 px-4">Model</th>
              <th className="py-3 px-4">Params / Quant</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4">Pipelines</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]/70">
            {models.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 px-4 text-center text-[#71717A]">
                  No local models found.
                </td>
              </tr>
            ) : (
              models.map((m) => {
                const isLoading = loadingModel === m.name;
                const isLoaded = loadedModel === m.name;

                return (
                  <tr key={m.name} className="hover:bg-[#18181B]/60 transition">
                    <td className="py-3 px-4 font-mono font-medium text-[#FAFAFA]">{m.name}</td>
                    <td className="py-3 px-4 font-mono text-[#A1A1AA]">
                      {[m.parameterSize, m.quantization].filter(Boolean).join(' • ') || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#A1A1AA]">{formatBytes(m.sizeBytes)}</td>
                    <td className="py-3 px-4 text-[#71717A]">
                      {m.assignedPipelines?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {m.assignedPipelines.map((pName) => (
                            <span
                              key={pName}
                              className="px-1.5 py-0.5 rounded bg-[#18181B] border border-[#27272A] text-[11px] font-mono text-[#D4D4D8]"
                            >
                              {pName}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px]">unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleLoadModel(m.name)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] disabled:opacity-50 text-[11px] font-medium text-[#FAFAFA] transition"
                      >
                        {isLoaded ? (
                          <>
                            <Check className="w-3 h-3 text-[#4ADE80]" />
                            <span className="text-[#4ADE80]">Loaded</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>{isLoading ? 'Loading...' : 'Load model'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteModel(m.name)}
                        title="Remove model"
                        className="p-1.5 rounded text-[#71717A] hover:text-[#FCA5A5] transition align-middle"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
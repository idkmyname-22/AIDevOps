import { useEffect, useState } from 'react';
import { Check, CheckCheck, GitPullRequest, Play, Plus, Trash2 } from 'lucide-react';
import type { BuildRun, Pipeline, RegistryResponse, SystemStats } from '../types';

interface PipelinesTabProps {
  apiBase: string;
  pipelines: Pipeline[];
  selectedPipeline: Pipeline | null;
  selectPipeline: (pipeline: Pipeline) => void;
  registry: RegistryResponse | null;
  stats: SystemStats | null;
  allRunsCount: number;
  runningPipelineId: number | null;
  handleRunPipeline: (pipeline: Pipeline) => Promise<void>;
  inspectedRun: BuildRun | null;
  testPrompt: string;
  setTestPrompt: (prompt: string) => void;
  onOpenCreate: () => void;
  onReload: () => Promise<void>;
}

export function PipelinesTab({
  apiBase,
  pipelines,
  selectedPipeline,
  selectPipeline,
  registry,
  allRunsCount,
  runningPipelineId,
  handleRunPipeline,
  inspectedRun,
  testPrompt,
  setTestPrompt,
  onOpenCreate,
  onReload,
}: PipelinesTabProps) {
  const [editModel, setEditModel] = useState('');
  const [editTemp, setEditTemp] = useState(0.2);
  const [editLatency, setEditLatency] = useState(5.0);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [resolvingIds, setResolvingIds] = useState<number[]>([]);

  useEffect(() => {
    if (selectedPipeline) {
      setEditModel(selectedPipeline.modelName);
      setEditTemp(selectedPipeline.temperature);
      setEditLatency(selectedPipeline.maxLatencySeconds);
      setSavedNotice(false);
    }
  }, [selectedPipeline]);

  const handleSaveConfig = async () => {
    if (!selectedPipeline) return;
    setSavingConfig(true);
    setSavedNotice(false);
    try {
      await fetch(`${apiBase}/${selectedPipeline.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: selectedPipeline.name,
          environment: selectedPipeline.environment,
          modelName: editModel,
          temperature: Number(editTemp),
          maxLatencySeconds: Number(editLatency),
        }),
      });
      await onReload();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this pipeline and its run history?')) return;
    await fetch(`${apiBase}/${id}`, { method: 'DELETE' });
    await onReload();
  };

  const sendCloseIssue = async (issueId: number) => {
    const candidates: Array<{ url: string; method: string }> = [
      { url: `${apiBase}/issues/${issueId}/close`, method: 'PUT' },
      { url: `${apiBase}/issues/${issueId}/close`, method: 'POST' },
      { url: `${apiBase}/issues/${issueId}/resolve`, method: 'PUT' },
      { url: `${apiBase}/issues/${issueId}/resolve`, method: 'POST' },
      { url: `${apiBase}/issues/${issueId}`, method: 'DELETE' },
    ];

    for (const candidate of candidates) {
      const res = await fetch(candidate.url, { method: candidate.method });
      if (res.ok) return;
      if (res.status !== 404 && res.status !== 405) {
        throw new Error(`Failed with status ${res.status}`);
      }
    }
  };

  const handleResolveIssue = async (issueId: number) => {
    setResolvingIds((prev) => [...prev, issueId]);
    try {
      await sendCloseIssue(issueId);
      await onReload();
    } finally {
      setResolvingIds((prev) => prev.filter((id) => id !== issueId));
    }
  };

  const handleResolveAllIssues = async () => {
    if (!selectedPipeline) return;
    const open = selectedPipeline.issues.filter((i) => !i.isClosed);
    if (open.length === 0) return;

    const ids = open.map((i) => i.id);
    setResolvingIds((prev) => [...prev, ...ids]);
    try {
      await Promise.all(ids.map((id) => sendCloseIssue(id)));
      await onReload();
    } finally {
      setResolvingIds((prev) => prev.filter((id) => !ids.includes(id)));
    }
  };

  const handleMergePr = async (prId: number) => {
    const candidates: Array<{ url: string; method: string }> = [
      { url: `${apiBase}/pull-requests/${prId}/merge`, method: 'PUT' },
      { url: `${apiBase}/pull-requests/${prId}/merge`, method: 'POST' },
      { url: `${apiBase}/prs/${prId}/merge`, method: 'PUT' },
      { url: `${apiBase}/prs/${prId}/merge`, method: 'POST' },
    ];

    for (const candidate of candidates) {
      const res = await fetch(candidate.url, { method: candidate.method });
      if (res.ok) break;
    }
    await onReload();
  };

  const activeRun = inspectedRun ?? selectedPipeline?.buildRuns[0] ?? null;
  const availableModels = registry?.models ?? [];
  const openIssues = selectedPipeline?.issues.filter((i) => !i.isClosed) ?? [];
  const openPrs = selectedPipeline?.pullRequests ?? [];

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#FAFAFA]">Pipelines</h2>
          <p className="text-xs text-[#71717A]">
            {pipelines.length} configured • {allRunsCount} total runs
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-[#E4E4E7] text-xs font-semibold text-[#09090B] transition"
        >
          <Plus className="w-3.5 h-3.5" />
          New pipeline
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left List */}
        <div className="lg:col-span-4 bg-[#111113] border border-[#27272A] rounded-xl divide-y divide-[#27272A] overflow-hidden h-fit">
          {pipelines.map((p) => {
            const isSelected = selectedPipeline?.id === p.id;
            const pOpenIssues = p.issues.filter((i) => !i.isClosed).length;
            return (
              <div
                key={p.id}
                onClick={() => selectPipeline(p)}
                className={`p-3.5 cursor-pointer flex items-center justify-between gap-3 transition ${
                  isSelected ? 'bg-[#18181B]' : 'hover:bg-[#18181B]/50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#FAFAFA] truncate">{p.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#27272A] text-[#A1A1AA]">
                      {p.environment}
                    </span>
                    {pOpenIssues > 0 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#2A1E0A] text-[#FBBF24]">
                        {pOpenIssues} issue{pOpenIssues > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#71717A] mt-0.5 truncate">
                    {p.modelName} • temp {p.temperature} • max {p.maxLatencySeconds}s
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleDelete(p.id);
                  }}
                  title="Delete pipeline"
                  className="p-1.5 rounded text-[#71717A] hover:text-[#FCA5A5] transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Right Runner, Config, Output & Issues */}
        <div className="lg:col-span-8 space-y-5">
          {selectedPipeline ? (
            <>
              <div className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-[#FAFAFA]">{selectedPipeline.name}</h3>
                    <p className="text-xs font-mono text-[#71717A]">
                      {selectedPipeline.environment} • {selectedPipeline.buildRuns.length} runs
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={runningPipelineId === selectedPipeline.id}
                    onClick={() => handleRunPipeline(selectedPipeline)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-50 text-xs font-semibold text-[#09090B] transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {runningPipelineId === selectedPipeline.id ? 'Running...' : 'Execute'}
                  </button>
                </div>

                {/* Model, Temperature & Max Latency Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#27272A]">
                  <div>
                    <label className="block text-[11px] text-[#71717A] mb-1">Model</label>
                    {availableModels.length > 0 ? (
                      <select
                        value={editModel}
                        onChange={(e) => setEditModel(e.target.value)}
                        className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-2.5 py-1.5 text-xs font-mono text-[#FAFAFA] outline-none"
                      >
                        {!availableModels.some((m) => m.name === editModel) && editModel && (
                          <option value={editModel}>{editModel}</option>
                        )}
                        {availableModels.map((m) => (
                          <option key={m.name} value={m.name}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={editModel}
                        onChange={(e) => setEditModel(e.target.value)}
                        className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] px-2.5 py-1.5 text-xs font-mono text-[#FAFAFA] outline-none"
                      />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#71717A] mb-1">
                      <span>Temperature</span>
                      <span className="font-mono text-[#D4D4D8]">{editTemp.toFixed(1)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.1}
                        value={editTemp}
                        onChange={(e) => setEditTemp(Number(e.target.value))}
                        className="w-full accent-[#FAFAFA] cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0}
                        max={2}
                        step={0.1}
                        value={editTemp}
                        onChange={(e) => setEditTemp(Number(e.target.value))}
                        className="w-16 rounded-lg bg-[#09090B] border border-[#27272A] px-2 py-1 text-xs font-mono text-[#FAFAFA] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[#71717A] mb-1">
                      <span>Max latency (s)</span>
                      <span className="font-mono text-[#D4D4D8]">{editLatency.toFixed(1)}s</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={1}
                        max={60}
                        step={0.5}
                        value={editLatency}
                        onChange={(e) => setEditLatency(Number(e.target.value))}
                        className="w-full accent-[#FAFAFA] cursor-pointer"
                      />
                      <input
                        type="number"
                        min={0.5}
                        max={300}
                        step={0.5}
                        value={editLatency}
                        onChange={(e) => setEditLatency(Number(e.target.value))}
                        className="w-16 rounded-lg bg-[#09090B] border border-[#27272A] px-2 py-1 text-xs font-mono text-[#FAFAFA] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  {savedNotice && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#4ADE80]">
                      <Check className="w-3.5 h-3.5" />
                      Saved
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={savingConfig}
                    onClick={handleSaveConfig}
                    className="px-3 py-1.5 rounded-lg bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] disabled:opacity-50 text-xs font-medium text-[#FAFAFA] transition"
                  >
                    {savingConfig ? 'Saving...' : 'Save parameters'}
                  </button>
                </div>

                {/* Test Payload */}
                <div className="pt-2 border-t border-[#27272A]">
                  <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                    Test payload
                  </label>
                  <textarea
                    rows={3}
                    value={testPrompt}
                    onChange={(e) => setTestPrompt(e.target.value)}
                    className="w-full rounded-lg bg-[#09090B] border border-[#27272A] focus:border-[#52525B] p-3 text-xs font-mono text-[#FAFAFA] outline-none"
                  />
                </div>
              </div>

              {/* Latest Run Output */}
              <div className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#FAFAFA]">Output & trace</h3>
                  {activeRun && (
                    <span className="text-[11px] font-mono text-[#71717A]">
                      {activeRun.runCode || `#${activeRun.id}`} • {activeRun.status} •{' '}
                      {activeRun.durationSeconds.toFixed(2)}s
                    </span>
                  )}
                </div>

                {activeRun ? (
                  <div className="space-y-3">
                    <pre className="p-3 rounded-lg bg-[#09090B] border border-[#27272A] text-xs font-mono text-[#D4D4D8] overflow-x-auto whitespace-pre-wrap">
                      {activeRun.rawOutput || activeRun.errorMessage || '(empty output)'}
                    </pre>
                    {activeRun.aiInsight && (
                      <div className="p-3 rounded-lg bg-[#18181B] border border-[#27272A] text-xs text-[#A1A1AA] space-y-1">
                        <div>
                          <span className="font-semibold text-[#FAFAFA]">Root cause: </span>
                          {activeRun.aiInsight.rootCause}
                        </div>
                        <div>
                          <span className="font-semibold text-[#D4D4D8]">Recommendation: </span>
                          {activeRun.aiInsight.recommendation}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717A]">No runs recorded for this pipeline.</p>
                )}
              </div>

              {/* Open Issues & Pull Requests */}
              <div className="bg-[#111113] border border-[#27272A] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-[#FAFAFA]">
                      Open issues ({openIssues.length})
                    </h3>
                    <p className="text-[11px] text-[#71717A]">
                      Failures logged from latency or schema violations
                    </p>
                  </div>

                  {openIssues.length > 0 && (
                    <button
                      type="button"
                      disabled={resolvingIds.length > 0}
                      onClick={handleResolveAllIssues}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#052E16] border border-[#14532D] hover:bg-[#064E3B] disabled:opacity-50 text-xs font-medium text-[#4ADE80] transition"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {resolvingIds.length > 0 ? 'Resolving...' : 'Resolve all'}
                    </button>
                  )}
                </div>

                {openIssues.length === 0 ? (
                  <p className="text-xs text-[#71717A]">No open issues for this pipeline.</p>
                ) : (
                  <div className="divide-y divide-[#27272A] border border-[#27272A] rounded-lg overflow-hidden">
                    {openIssues.map((issue) => {
                      const isBusy = resolvingIds.includes(issue.id);
                      return (
                        <div
                          key={issue.id}
                          className="p-3 bg-[#09090B] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#2A1E0A] text-[#FBBF24]">
                                {issue.severity}
                              </span>
                              <span className="font-medium text-[#FAFAFA] truncate">
                                {issue.title}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-[#71717A] mt-0.5">
                              #{issue.id} • {new Date(issue.createdAt).toLocaleString()}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleResolveIssue(issue.id)}
                            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#18181B] border border-[#27272A] hover:border-[#4ADE80]/50 hover:text-[#4ADE80] disabled:opacity-50 text-[11px] font-medium text-[#D4D4D8] transition"
                          >
                            <Check className="w-3 h-3" />
                            {isBusy ? 'Closing...' : 'Resolve'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {openPrs.length > 0 && (
                  <div className="pt-3 border-t border-[#27272A] space-y-2">
                    <div className="text-xs font-semibold text-[#FAFAFA]">
                      Pull requests ({openPrs.length})
                    </div>
                    <div className="divide-y divide-[#27272A] border border-[#27272A] rounded-lg overflow-hidden">
                      {openPrs.map((pr) => (
                        <div
                          key={pr.id}
                          className="p-3 bg-[#09090B] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <GitPullRequest className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                            <span className="text-[#FAFAFA] truncate">{pr.title}</span>
                            <span className="text-[10px] font-mono text-[#71717A]">#{pr.id}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleMergePr(pr.id)}
                            className="shrink-0 px-2.5 py-1 rounded bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[11px] font-medium text-[#D4D4D8] transition"
                          >
                            Merge
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-[#111113] border border-[#27272A] rounded-xl p-6 text-xs text-[#71717A]">
              Select or create a pipeline to run checks.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
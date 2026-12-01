import React, { useEffect, useMemo, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    Check,
    CheckCircle2,
    Cpu,
    Play,
    Plus,
    RefreshCw,
    Save,
    Sliders,
    Trash2,
    X,
} from 'lucide-react';
import type {
    BuildRun,
    Pipeline,
    RegistryResponse,
    SystemStats,
} from '../types';

export interface ModelInfo {
    name: string;
    size?: number;
    modified_at?: string;
}

export interface RunRecord {
    id: number | string;
    status?: string;
    errorMessage?: string | null;
    timestamp?: string;
    createdAt?: string;
    durationSeconds?: number;
    promptInput?: string;
    rawOutput?: string;
}

export type {
    BuildRun,
    Pipeline,
    RegistryResponse,
    SystemStats,
};

export interface PipelinesTabProps {
    apiBase: string;
    pipelines: Pipeline[];
    selectedPipeline: Pipeline | null;
    selectPipeline: (pipeline: Pipeline) => void;
    registry?: (RegistryResponse & { models?: ModelInfo[] }) | null;
    stats?: SystemStats | null;
    allRunsCount?: number;
    runningPipelineId?: string | number | null;
    handleRunPipeline?: (
        pipeline: Pipeline,
        prompt?: string
    ) => Promise<void> | void;
    inspectedRun?: RunRecord | null;
    testPrompt?: string;
    setTestPrompt?: (value: string) => void;
    onOpenCreate?: () => void;
    onReload: () => Promise<void>;
}

export const PipelinesTab: React.FC<PipelinesTabProps> = ({
    apiBase,
    pipelines,
    selectedPipeline,
    selectPipeline,
    registry,
    runningPipelineId,
    handleRunPipeline: externalRunPipeline,
    inspectedRun,
    testPrompt,
    setTestPrompt,
    onOpenCreate,
    onReload,
}) => {
    const [models, setModels] = useState<ModelInfo[]>([]);
    const [modelName, setModelName] = useState<string>('llama3.2:latest');
    const [temperature, setTemperature] = useState<string>('0.2');
    const [maxLatencySeconds, setMaxLatencySeconds] = useState<string>('30');
    const [prompt, setPrompt] = useState<string>(
        'Return a valid JSON object with {"status":"ok","summary":"health check passed"}.'
    );
    const [saveMethod, setSaveMethod] = useState<'PUT' | 'PATCH'>('PUT');
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isRunningLocal, setIsRunningLocal] = useState<boolean>(false);
    const [deletingId, setDeletingId] = useState<string | number | null>(null);
    const [solvingIssueId, setSolvingIssueId] = useState<string | number | null>(
        null
    );
    const [statusMessage, setStatusMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);
    const [lastRunResult, setLastRunResult] = useState<BuildRun | null>(null);

    // Create modal state
    const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
    const [newName, setNewName] = useState<string>('');
    const [newEnvironment, setNewEnvironment] = useState<string>('DEV');
    const [newModel, setNewModel] = useState<string>('llama3.2:latest');
    const [newTemp, setNewTemp] = useState<string>('0.2');
    const [newLatency, setNewLatency] = useState<string>('30');
    const [isCreating, setIsCreating] = useState<boolean>(false);

    // Sync testPrompt from parent if provided
    useEffect(() => {
        if (typeof testPrompt === 'string') {
            setPrompt(testPrompt);
        }
    }, [testPrompt]);

    // Sync form fields when selected pipeline changes
    useEffect(() => {
        if (!selectedPipeline) return;
        setModelName(selectedPipeline.modelName || 'llama3.2:latest');
        setTemperature(
            typeof selectedPipeline.temperature === 'number'
                ? String(selectedPipeline.temperature)
                : '0.2'
        );
        setMaxLatencySeconds(
            typeof selectedPipeline.maxLatencySeconds === 'number'
                ? String(selectedPipeline.maxLatencySeconds)
                : '30'
        );
        setStatusMessage(null);
    }, [selectedPipeline]);

    // Load models from registry prop or backend endpoint
    useEffect(() => {
        if (registry?.models && registry.models.length > 0) {
            setModels(registry.models);
            setNewModel((prev) => prev || registry.models![0].name);
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(buildApiUrl(apiBase, '/api/pipelines/models'));
                if (!res.ok) return;
                const data = await res.json();
                if (!cancelled && Array.isArray(data)) {
                    const normalized: ModelInfo[] = data.map((item: unknown) =>
                        typeof item === 'string'
                            ? { name: item }
                            : (item as ModelInfo)
                    );
                    setModels(normalized);
                    if (normalized.length > 0) {
                        setNewModel((prev) => prev || normalized[0].name);
                    }
                }
            } catch {
                // Ignore model fetch errors when offline
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [apiBase, registry]);

    const isRunning = useMemo(() => {
        if (isRunningLocal) return true;
        if (!selectedPipeline || runningPipelineId == null) return false;
        return String(runningPipelineId) === String(selectedPipeline.id);
    }, [isRunningLocal, runningPipelineId, selectedPipeline]);

    const handleSaveConfig = async (methodOverride?: 'PUT' | 'PATCH') => {
        if (!selectedPipeline) return;
        const method = methodOverride ?? saveMethod;
        const pipelineIdStr = String(selectedPipeline.id);

        const parsedTemp = Number.parseFloat(temperature);
        const parsedLatency = Number.parseFloat(maxLatencySeconds);

        if (Number.isNaN(parsedTemp) || parsedTemp < 0 || parsedTemp > 2) {
            setStatusMessage({
                type: 'error',
                text: 'Temperature must be a valid number between 0 and 2.',
            });
            return;
        }

        if (Number.isNaN(parsedLatency) || parsedLatency <= 0) {
            setStatusMessage({
                type: 'error',
                text: 'Max latency must be greater than 0 seconds.',
            });
            return;
        }

        setIsSaving(true);
        setStatusMessage(null);

        try {
            const url = buildApiUrl(
                apiBase,
                `/api/pipelines/${encodeURIComponent(pipelineIdStr)}`
            );
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: selectedPipeline.name,
                    environment: selectedPipeline.environment || 'DEV',
                    modelName: modelName.trim(),
                    temperature: parsedTemp,
                    maxLatencySeconds: parsedLatency,
                }),
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(
                    `HTTP ${res.status} (${res.statusText})${errText ? `: ${errText}` : ''}`
                );
            }

            const updated: Pipeline = await res.json();
            await onReload();
            selectPipeline({ ...selectedPipeline, ...updated });
            setStatusMessage({
                type: 'success',
                text: `Saved pipeline configuration via ${method}.`,
            });
        } catch (err) {
            setStatusMessage({
                type: 'error',
                text:
                    err instanceof Error ? err.message : 'Failed to save pipeline config.',
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleRunClick = async () => {
        if (!selectedPipeline) return;
        const pipelineIdStr = String(selectedPipeline.id);

        setIsRunningLocal(true);
        setStatusMessage(null);

        try {
            if (externalRunPipeline) {
                await externalRunPipeline(selectedPipeline, prompt);
                await onReload();
                setStatusMessage({
                    type: 'success',
                    text: `Triggered run for "${selectedPipeline.name}".`,
                });
                return;
            }

            const res = await fetch(
                buildApiUrl(
                    apiBase,
                    `/api/pipelines/${encodeURIComponent(pipelineIdStr)}/run`
                ),
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        prompt,
                        requireJson: true,
                        triggeredBy: 'Pipelines UI',
                    }),
                }
            );

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(
                    `HTTP ${res.status} (${res.statusText})${errText ? `: ${errText}` : ''}`
                );
            }

            const runData: BuildRun = await res.json();
            setLastRunResult(runData);
            await onReload();
            setStatusMessage({
                type: runData.status === 'FAILED' ? 'error' : 'success',
                text: `Run ${runData.runCode ?? runData.id} finished with status: ${runData.status ?? 'DONE'}.`,
            });
        } catch (err) {
            setStatusMessage({
                type: 'error',
                text: err instanceof Error ? err.message : 'Failed to run pipeline.',
            });
        } finally {
            setIsRunningLocal(false);
        }
    };

    const handleDeletePipeline = async (target: Pipeline) => {
        if (!window.confirm(`Delete pipeline "${target.name}"?`)) {
            return;
        }

        const idStr = String(target.id);
        setDeletingId(target.id);
        setStatusMessage(null);

        try {
            const res = await fetch(
                buildApiUrl(apiBase, `/api/pipelines/${encodeURIComponent(idStr)}`),
                { method: 'DELETE' }
            );

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(
                    `HTTP ${res.status} (${res.statusText})${errText ? `: ${errText}` : ''}`
                );
            }

            await onReload();
            setStatusMessage({
                type: 'success',
                text: `Deleted pipeline "${target.name}".`,
            });
        } catch (err) {
            setStatusMessage({
                type: 'error',
                text:
                    err instanceof Error ? err.message : 'Failed to delete pipeline.',
            });
        } finally {
            setDeletingId(null);
        }
    };

    const handleSolveIssue = async (issueId: number | string) => {
        const idStr = String(issueId);
        setSolvingIssueId(issueId);
        setStatusMessage(null);

        try {
            const res = await fetch(
                buildApiUrl(apiBase, `/api/issues/${encodeURIComponent(idStr)}`),
                { method: 'DELETE' }
            );

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(
                    `HTTP ${res.status} (${res.statusText})${errText ? `: ${errText}` : ''}`
                );
            }

            await onReload();
            setStatusMessage({
                type: 'success',
                text: `Marked issue #${idStr} as solved and removed it from database.`,
            });
        } catch (err) {
            setStatusMessage({
                type: 'error',
                text:
                    err instanceof Error ? err.message : 'Failed to remove solved issue.',
            });
        } finally {
            setSolvingIssueId(null);
        }
    };

    const handleCreatePipeline = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) {
            setStatusMessage({ type: 'error', text: 'Pipeline name is required.' });
            return;
        }

        setIsCreating(true);
        setStatusMessage(null);

        try {
            const res = await fetch(buildApiUrl(apiBase, '/api/pipelines'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName.trim(),
                    environment: newEnvironment,
                    modelName:
                        newModel.trim() || models[0]?.name || 'llama3.2:latest',
                    temperature: Number.parseFloat(newTemp) || 0.2,
                    maxLatencySeconds: Number.parseFloat(newLatency) || 30,
                }),
            });

            if (!res.ok) {
                const errText = await res.text();
                throw new Error(
                    `HTTP ${res.status} (${res.statusText})${errText ? `: ${errText}` : ''}`
                );
            }

            const created: Pipeline = await res.json();
            setShowCreateModal(false);
            setNewName('');
            await onReload();
            if (created) {
                selectPipeline(created);
            }
            setStatusMessage({
                type: 'success',
                text: `Created pipeline "${created.name}".`,
            });
        } catch (err) {
            setStatusMessage({
                type: 'error',
                text:
                    err instanceof Error ? err.message : 'Failed to create pipeline.',
            });
        } finally {
            setIsCreating(false);
        }
    };

    const activeRunDetails = lastRunResult ?? inspectedRun ?? null;
    const activeIssues = selectedPipeline?.issues ?? [];

    return (
        <div className="space-y-6 text-slate-200">
            {/* Top Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#151720] border border-[#262936] rounded-xl p-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                        <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-semibold text-white">
                            AI Deployment Pipelines
                        </h2>
                        <p className="text-xs text-slate-400 font-mono">
                            {pipelines.length} configured • API:{' '}
                            {buildApiUrl(apiBase, '/api/pipelines')}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            void onReload();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1c1f2b] hover:bg-[#242838] text-slate-300 border border-[#2c3042] text-xs font-mono transition-colors"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        RELOAD
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setShowCreateModal(true);
                            onOpenCreate?.();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/40 text-xs font-mono font-semibold transition-colors"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        CREATE
                    </button>
                </div>
            </div>

            {/* Status Banner */}
            {statusMessage && (
                <div
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-mono ${statusMessage.type === 'success'
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                        }`}
                >
                    {statusMessage.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="break-all">{statusMessage.text}</span>
                </div>
            )}

            {/* Main Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Pipeline List */}
                <div className="lg:col-span-4 bg-[#151720] border border-[#262936] rounded-xl p-4 space-y-2.5">
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                        Pipelines
                    </div>

                    {pipelines.length === 0 ? (
                        <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-[#2a2d3a] rounded-lg">
                            No pipelines found. Click <strong>CREATE</strong> to add one.
                        </div>
                    ) : (
                        pipelines.map((p) => {
                            const isSelected =
                                selectedPipeline && String(selectedPipeline.id) === String(p.id);
                            const isDeletingThis = String(deletingId) === String(p.id);
                            return (
                                <div
                                    key={String(p.id)}
                                    onClick={() => selectPipeline(p)}
                                    className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${isSelected
                                            ? 'bg-indigo-500/15 border-indigo-500/50 text-white'
                                            : 'bg-[#101116] border-[#242734] hover:border-[#34394d] text-slate-300'
                                        }`}
                                >
                                    <div className="min-w-0">
                                        <div className="text-sm font-medium truncate">{p.name}</div>
                                        <div className="text-[11px] font-mono text-slate-400 truncate">
                                            {p.environment || 'DEV'} • {p.modelName || 'llama3.2:latest'}
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isDeletingThis}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            void handleDeletePipeline(p);
                                        }}
                                        title="Delete pipeline"
                                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-50 transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Config & Run Panel */}
                <div className="lg:col-span-8 space-y-6">
                    {!selectedPipeline ? (
                        <div className="bg-[#151720] border border-[#262936] rounded-xl p-8 text-center text-sm text-slate-400">
                            Select a pipeline from the list to configure or run it.
                        </div>
                    ) : (
                        <>
                            {/* Configuration Card */}
                            <div className="bg-[#151720] border border-[#262936] rounded-xl p-5 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <Sliders className="w-4 h-4 text-indigo-400" />
                                        <h3 className="text-sm font-semibold text-white">
                                            AI Configuration — {selectedPipeline.name} (ID:{' '}
                                            {selectedPipeline.id})
                                        </h3>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-xs font-mono">
                                        <button
                                            type="button"
                                            onClick={() => setSaveMethod('PUT')}
                                            className={`px-2 py-1 rounded border ${saveMethod === 'PUT'
                                                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                                                    : 'bg-[#101116] border-[#262936] text-slate-400'
                                                }`}
                                        >
                                            PUT
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSaveMethod('PATCH')}
                                            className={`px-2 py-1 rounded border ${saveMethod === 'PATCH'
                                                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                                                    : 'bg-[#101116] border-[#262936] text-slate-400'
                                                }`}
                                        >
                                            PATCH
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-mono text-slate-400 mb-1.5">
                                            Model Name
                                        </label>
                                        <input
                                            type="text"
                                            list="ollama-model-options"
                                            value={modelName}
                                            onChange={(e) => setModelName(e.target.value)}
                                            className="w-full bg-[#101116] border border-[#2a2d3a] focus:border-indigo-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 outline-none"
                                        />
                                        <datalist id="ollama-model-options">
                                            {models.map((m) => (
                                                <option key={m.name} value={m.name} />
                                            ))}
                                        </datalist>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-mono text-slate-400 mb-1.5">
                                            Temperature
                                        </label>
                                        <input
                                            type="number"
                                            step="0.1"
                                            min="0"
                                            max="2"
                                            value={temperature}
                                            onChange={(e) => setTemperature(e.target.value)}
                                            className="w-full bg-[#101116] border border-[#2a2d3a] focus:border-indigo-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-mono text-slate-400 mb-1.5">
                                            Max Latency (s)
                                        </label>
                                        <input
                                            type="number"
                                            step="1"
                                            min="1"
                                            value={maxLatencySeconds}
                                            onChange={(e) => setMaxLatencySeconds(e.target.value)}
                                            className="w-full bg-[#101116] border border-[#2a2d3a] focus:border-indigo-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end pt-1">
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => void handleSaveConfig()}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-mono font-semibold transition-colors"
                                    >
                                        <Save className="w-3.5 h-3.5" />
                                        {isSaving
                                            ? 'SAVING...'
                                            : `SAVE CONFIG (${saveMethod})`}
                                    </button>
                                </div>
                            </div>

                            {/* Test Prompt & Trigger Run Card */}
                            <div className="bg-[#151720] border border-[#262936] rounded-xl p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Activity className="w-4 h-4 text-emerald-400" />
                                        <h3 className="text-sm font-semibold text-white">
                                            Test Prompt & Execution
                                        </h3>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isRunning}
                                        onClick={() => void handleRunClick()}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-mono font-semibold transition-colors"
                                    >
                                        <Play className="w-3.5 h-3.5" />
                                        {isRunning ? 'RUNNING...' : 'RUN PIPELINE'}
                                    </button>
                                </div>

                                <textarea
                                    rows={3}
                                    value={prompt}
                                    onChange={(e) => {
                                        setPrompt(e.target.value);
                                        setTestPrompt?.(e.target.value);
                                    }}
                                    className="w-full mt-3 bg-[#101116] border border-[#2a2d3a] focus:border-indigo-500 rounded-lg p-3 text-xs font-mono text-slate-200 outline-none resize-y"
                                />

                                {activeRunDetails && (
                                    <div className="mt-3 p-3 rounded-lg bg-[#101116] border border-[#262936] text-xs font-mono space-y-1.5">
                                        <div className="flex items-center justify-between text-slate-400">
                                            <span>Run ID: {activeRunDetails.id}</span>
                                            <span>Status: {activeRunDetails.status ?? 'UNKNOWN'}</span>
                                        </div>
                                        {activeRunDetails.errorMessage && (
                                            <div className="text-rose-400">
                                                Error: {activeRunDetails.errorMessage}
                                            </div>
                                        )}
                                        {activeRunDetails.rawOutput && (
                                            <pre className="text-slate-300 whitespace-pre-wrap wrap-break-word max-h-48 overflow-auto pt-1">
                                                {activeRunDetails.rawOutput}
                                            </pre>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Active Issues Card */}
                            <div className="bg-[#151720] border border-[#262936] rounded-xl p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                                        <h3 className="text-sm font-semibold text-white">
                                            Active Issues ({activeIssues.length})
                                        </h3>
                                    </div>
                                </div>

                                {activeIssues.length === 0 ? (
                                    <div className="text-xs font-mono text-slate-400 py-4 text-center border border-dashed border-[#2a2d3a] rounded-lg">
                                        No active issues for this pipeline.
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {activeIssues.map((issue) => {
                                            const isSolvingThis =
                                                String(solvingIssueId) === String(issue.id);
                                            return (
                                                <div
                                                    key={String(issue.id)}
                                                    className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#101116] border border-[#242734]"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[10px] font-mono">
                                                                {issue.severity || 'CRITICAL'}
                                                            </span>
                                                            <span className="text-xs font-mono text-slate-400">
                                                                #{issue.id}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs font-mono text-slate-200 mt-1 wrap-break-word">
                                                            {issue.title}
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        disabled={isSolvingThis}
                                                        onClick={() => void handleSolveIssue(issue.id)}
                                                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 disabled:opacity-50 text-xs font-mono font-semibold transition-colors"
                                                    >
                                                        <Check className="w-3.5 h-3.5" />
                                                        {isSolvingThis ? 'SOLVING...' : 'SOLVED'}
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Create Pipeline Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                    <form
                        onSubmit={(e) => void handleCreatePipeline(e)}
                        className="w-full max-w-md bg-[#151720] border border-[#2a2e3f] rounded-xl p-5 space-y-4"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-semibold text-white">
                                Create Pipeline
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="p-1 text-slate-400 hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div>
                            <label className="block text-xs font-mono text-slate-400 mb-1">
                                Name
                            </label>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                placeholder="e.g. PR Reviewer"
                                className="w-full bg-[#101116] border border-[#2a2d3a] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-mono text-slate-400 mb-1">
                                    Environment
                                </label>
                                <select
                                    value={newEnvironment}
                                    onChange={(e) => setNewEnvironment(e.target.value)}
                                    className="w-full bg-[#101116] border border-[#2a2d3a] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
                                >
                                    <option value="DEV">DEV</option>
                                    <option value="STAGING">STAGING</option>
                                    <option value="PROD">PROD</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-mono text-slate-400 mb-1">
                                    Model
                                </label>
                                <input
                                    type="text"
                                    value={newModel}
                                    onChange={(e) => setNewModel(e.target.value)}
                                    className="w-full bg-[#101116] border border-[#2a2d3a] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-mono text-slate-400 mb-1">
                                    Temperature
                                </label>
                                <input
                                    type="number"
                                    step="0.1"
                                    value={newTemp}
                                    onChange={(e) => setNewTemp(e.target.value)}
                                    className="w-full bg-[#101116] border border-[#2a2d3a] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-mono text-slate-400 mb-1">
                                    Max Latency (s)
                                </label>
                                <input
                                    type="number"
                                    step="1"
                                    value={newLatency}
                                    onChange={(e) => setNewLatency(e.target.value)}
                                    className="w-full bg-[#101116] border border-[#2a2d3a] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowCreateModal(false)}
                                className="px-3 py-1.5 rounded-lg bg-[#1c1f2b] text-slate-300 text-xs font-mono"
                            >
                                CANCEL
                            </button>
                            <button
                                type="submit"
                                disabled={isCreating}
                                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-mono font-semibold"
                            >
                                {isCreating ? 'CREATING...' : 'CREATE'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

function buildApiUrl(apiBase: string, path: string): string {
    const cleanBase = apiBase
        .trim()
        .replace(/\/+$/, '')
        .replace(/\/api\/pipelines$/i, '')
        .replace(/\/api$/i, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${cleanBase}${cleanPath}`;
}

export default PipelinesTab;
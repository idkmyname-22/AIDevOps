import { AlertCircle, CheckCircle2, GitPullRequest } from 'lucide-react';
import type { BuildRun, Issue, Pipeline, PullRequest, RegistryResponse } from '../types';

interface ChartSeries {
  id: number;
  name: string;
  color: string;
  points: { x: number; y: number; val: number }[];
}

interface DashboardTabProps {
  pipelines: Pipeline[];
  runningPipelineId: number | null;
  handleRunPipeline: (p: Pipeline) => void;
  selectPipeline: (p: Pipeline) => void;
  setInspectedRun: (r: BuildRun | null) => void;
  setActiveTab: (tab: 'dashboard' | 'pipelines' | 'registry' | 'settings') => void;
  chartSeries: ChartSeries[];
  maxYLabel: number;
  openIssues: Issue[];
  closedIssuesCount: number;
  errorRate: string;
  pendingPrs: PullRequest[];
  registry: RegistryResponse | null;
  latestInsight: BuildRun | null;
}

export function DashboardTab({
  pipelines,
  runningPipelineId,
  handleRunPipeline,
  selectPipeline,
  setInspectedRun,
  setActiveTab,
  chartSeries,
  maxYLabel,
  openIssues,
  closedIssuesCount,
  errorRate,
  pendingPrs,
  registry,
  latestInsight,
}: DashboardTabProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Pipeline Build Status Card */}
      <section className="lg:col-span-7 rounded-xl border border-[#2D323E] bg-[#1E2128] overflow-hidden flex flex-col">
        <div className="px-6 pt-6 pb-4 space-y-1">
          <p className="text-[10px] font-bold tracking-[2px] text-[#7C3AED] uppercase leading-3.75">
            BUILD STATUS
          </p>
          <h2 className="text-[16px] font-bold text-white leading-6">
            Pipeline Build Status
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-y border-[#2D323E] bg-[#16181D]/60 text-[11px] font-semibold tracking-[0.5px] text-[#6B7280] uppercase">
                <th className="py-3 px-6">RUN ID</th>
                <th className="py-3 px-3">STATUS</th>
                <th className="py-3 px-3">TRIGGERED BY</th>
                <th className="py-3 px-3">DURATION</th>
                <th className="py-3 px-3">LAST UPDATED</th>
                <th className="py-3 px-6 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2D323E] text-[12px]">
              {pipelines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#9CA3AF]">
                    No pipelines found in SQLite. Switch to Pipelines to create one.
                  </td>
                </tr>
              ) : (
                pipelines.map((p) => {
                  const latest = p.buildRuns[0];
                  const isRunning = runningPipelineId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-[#16181D]/40 transition">
                      <td className="py-4 px-6">
                        <p className="font-medium text-[#E5E7EB]">{p.name}</p>
                        <p className="text-[11px] font-mono text-[#6B7280]">
                          {latest?.runCode ?? 'No runs yet'}
                        </p>
                      </td>
                      <td className="py-4 px-3">
                        {isRunning ? (
                          <span className="inline-flex px-2.25 py-0.75 rounded-full border border-[#1E40AF] bg-[#0C1A2E] text-[#60A5FA] text-[10px] font-bold tracking-[0.5px] uppercase">
                            RUNNING
                          </span>
                        ) : !latest ? (
                          <span className="inline-flex px-2.25 py-0.75 rounded-full border border-[#2D323E] bg-[#16181D] text-[#9CA3AF] text-[10px] font-bold tracking-[0.5px] uppercase">
                            IDLE
                          </span>
                        ) : latest.status === 'PASSING' ? (
                          <span className="inline-flex px-2.25 py-0.75 rounded-full border border-[#166534] bg-[#052E16] text-[#4ADE80] text-[10px] font-bold tracking-[0.5px] uppercase">
                            PASSING
                          </span>
                        ) : (
                          <span className="inline-flex px-2.25 py-0.75 rounded-full border border-[#7F1D1D] bg-[#2D0A0A] text-[#F87171] text-[10px] font-bold tracking-[0.5px] uppercase">
                            FAILED
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-3 text-[11px] text-[#9CA3AF]">
                        {latest?.triggeredBy ?? '—'}
                      </td>
                      <td className="py-4 px-3 text-[12px] text-[#9CA3AF]">
                        {latest ? `${latest.durationSeconds}s` : '—'}
                      </td>
                      <td className="py-4 px-3 text-[12px] text-[#9CA3AF] whitespace-nowrap">
                        {latest
                          ? new Date(latest.createdAt).toLocaleString('sv-SE', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => handleRunPipeline(p)}
                          disabled={isRunning}
                          className="px-2.5 py-1 rounded-md border border-[#2D323E] bg-[#1A1F2E] hover:border-[#7C3AED] text-[#A78BFA] text-[11px] font-semibold transition"
                        >
                          RUN
                        </button>
                        <button
                          onClick={() => {
                            selectPipeline(p);
                            setInspectedRun(latest ?? null);
                            setActiveTab('pipelines');
                          }}
                          className="px-2.5 py-1 rounded-md border border-[#2D323E] bg-[#1A1F2E] hover:border-[#9CA3AF] text-[#9CA3AF] text-[11px] font-semibold transition"
                        >
                          DETAILS
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Build & Inference Latency Card */}
      <section className="lg:col-span-5 rounded-xl border border-[#2D323E] bg-[#1E2128] p-6 flex flex-col justify-between space-y-4">
        <div className="space-y-2">
          <p className="text-[10px] font-bold tracking-[2px] text-[#7C3AED] uppercase leading-3.75">
            BUILD TIMES
          </p>
          <h2 className="text-[16px] font-bold text-white leading-6">
            Build & Inference Latency (Last 7 Days)
          </h2>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {chartSeries.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-2 text-[12px] text-[#9CA3AF]"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.name}
              </span>
            ))}
          </div>
        </div>

        <div className="w-full pt-2">
          <svg viewBox="0 0 460 195" className="w-full h-48 overflow-visible">
            <line x1="44" y1="12" x2="44" y2="168" stroke="#2D323E" strokeWidth="1" />
            <line x1="44" y1="168" x2="448" y2="168" stroke="#2D323E" strokeWidth="1" />

            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const y = 168 - ratio * 156;
              const labelVal = (maxYLabel * ratio).toFixed(ratio === 1 ? 0 : 1);
              return (
                <g key={i}>
                  {ratio > 0 && (
                    <line
                      x1="44"
                      y1={y}
                      x2="448"
                      y2={y}
                      stroke="#2D323E"
                      strokeWidth="0.7"
                      strokeDasharray="3 3"
                    />
                  )}
                  <text x="36" y={y + 3} textAnchor="end" fill="#6B7280" fontSize="9">
                    {labelVal}s
                  </text>
                </g>
              );
            })}

            {[1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
              const x = 48 + ((idx - 1) / 7) * 390;
              return (
                <text key={idx} x={x} y="184" textAnchor="middle" fill="#6B7280" fontSize="9">
                  {idx}
                </text>
              );
            })}

            {chartSeries.map((s) => {
              if (s.points.length === 0) return null;
              const path = s.points
                .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                .join(' ');
              return (
                <g key={s.id}>
                  <path d={path} fill="none" stroke={s.color} strokeWidth="2" />
                  {s.points.map((pt, i) => (
                    <circle key={i} cx={pt.x} cy={pt.y} r="3.5" fill={s.color} />
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Reliability Metrics & Issues */}
      <section className="lg:col-span-6 rounded-xl border border-[#2D323E] bg-[#1E2128] p-6 space-y-5">
        <div>
          <p className="text-[10px] font-bold tracking-[2px] text-[#7C3AED] uppercase">
            ISSUES & PRS
          </p>
          <h2 className="text-[16px] font-bold text-white mt-0.5">
            Reliability Metrics & Issues
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
          <div className="sm:col-span-5 space-y-4">
            <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="38" fill="none" stroke="#2D323E" strokeWidth="10" />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#F97316"
                  strokeWidth="10"
                  strokeDasharray={`${
                    openIssues.length + closedIssuesCount > 0
                      ? (openIssues.length / (openIssues.length + closedIssuesCount)) * 238
                      : 0
                  } 238`}
                />
              </svg>
              <span className="absolute text-2xl font-bold text-white">{openIssues.length}</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#9CA3AF]">
                  <span className="w-2 h-2 rounded-full bg-[#F97316]" />
                  Open Issues
                </span>
                <span className="font-bold text-[#F97316]">{openIssues.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#9CA3AF]">
                  <span className="w-2 h-2 rounded-full bg-[#6B7280]" />
                  Closed Issues
                </span>
                <span className="font-bold text-[#E5E7EB]">{closedIssuesCount}</span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#16181D] border border-[#2D323E]">
              <p className="text-[11px] text-[#9CA3AF]">Error Rate (all runs)</p>
              <p className="text-sm font-bold text-[#F87171] mt-0.5">{errorRate}</p>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-2.5">
            <p className="text-xs font-semibold text-[#E5E7EB]">Pending PRs</p>
            {pendingPrs.length === 0 ? (
              <p className="text-xs text-[#6B7280] p-3 rounded-lg bg-[#16181D] border border-[#2D323E]">
                No pending pull requests in SQLite.
              </p>
            ) : (
              pendingPrs.map((pr) => (
                <div
                  key={pr.id}
                  className="p-3 rounded-lg bg-[#16181D] border border-[#2D323E] flex items-center justify-between text-xs"
                >
                  <span className="flex items-center gap-2 text-[#E5E7EB]">
                    <GitPullRequest className="w-3.5 h-3.5 text-[#7C3AED]" />
                    {pr.title}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-[#7C3AED]/20 text-[#A78BFA] flex items-center justify-center text-[10px] font-bold">
                    #{pr.id}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* AI Insight: Automated Diagnostics */}
      <section className="lg:col-span-6 rounded-xl border border-[#2D323E] bg-[#1E2128] p-6 space-y-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold tracking-[2px] text-[#7C3AED] uppercase">
              AI INSIGHT
            </p>
            <h2 className="text-[16px] font-bold text-white mt-0.5">
              AI Insight: Automated Diagnostics
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#052E16] text-[#4ADE80] border border-[#166534]">
            <span className="w-2 h-2 rounded-full bg-[#4ADE80] animate-pulse" />
            {registry?.ollamaConnected ? 'OLLAMA • live' : 'OLLAMA • offline'}
          </span>
        </div>

        {!latestInsight?.aiInsight ? (
          <div className="p-5 rounded-lg bg-[#16181D] border border-[#2D323E] text-xs text-[#9CA3AF]">
            No failed runs with AI root-cause diagnostics recorded yet. Trigger a pipeline run to
            generate live Ollama diagnostics.
          </div>
        ) : (
          <div className="p-5 rounded-lg bg-[#2D0A0A]/70 border border-[#7F1D1D] space-y-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#F87171]">
                  Root Cause Detected ({latestInsight.runCode} —{' '}
                  {latestInsight.aiInsight.diagnosticModel})
                </p>
                <p className="text-xs text-[#E5E7EB] mt-1">{latestInsight.aiInsight.rootCause}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-2 border-t border-[#7F1D1D]/60">
              <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0 mt-0.5" />
              <p className="text-xs text-[#4ADE80]">{latestInsight.aiInsight.recommendation}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
import type { BuildRun, Issue, Pipeline, PullRequest, RegistryResponse } from '../types';
import type { Tab } from '../App';

interface ChartSeriesItem {
  id: number;
  name: string;
  color: string;
  points: { x: number; y: number; val: number }[];
}

interface DashboardTabProps {
  pipelines: Pipeline[];
  runningPipelineId: number | null;
  handleRunPipeline: (pipeline: Pipeline) => Promise<void>;
  selectPipeline: (pipeline: Pipeline) => void;
  setInspectedRun: (run: BuildRun | null) => void;
  setActiveTab: (tab: Tab) => void;
  chartSeries: ChartSeriesItem[];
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
  const totalIssues = openIssues.length + closedIssuesCount;
  const openRatio = totalIssues > 0 ? openIssues.length / totalIssues : 0;
  const circumference = 2 * Math.PI * 30;

  return (
    <div className="space-y-5">
      {/* Top Row: Pipelines Table + Latency Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-[#111113] border border-[#27272A] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">Pipeline runs</h2>
              <span className="text-xs font-mono text-[#71717A]">{pipelines.length} configured</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#27272A] text-[11px] font-medium text-[#71717A]">
                    <th className="pb-2.5 pr-3">Pipeline</th>
                    <th className="pb-2.5 px-3">Status</th>
                    <th className="pb-2.5 px-3">Triggered by</th>
                    <th className="pb-2.5 px-3">Duration</th>
                    <th className="pb-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#27272A]/70 text-xs">
                  {pipelines.map((p) => {
                    const lastRun = p.buildRuns[0] ?? null;
                    const status = lastRun?.status ?? 'IDLE';
                    const isRunning = runningPipelineId === p.id;
                    const isHealthy = status === 'PASSING' || status === 'PASSED';

                    return (
                      <tr key={p.id} className="hover:bg-[#18181B]/60 transition">
                        <td className="py-3 pr-3">
                          <div className="font-medium text-[#FAFAFA]">{p.name}</div>
                          <div className="text-[11px] font-mono text-[#71717A]">
                            {lastRun ? lastRun.runCode || `run #${lastRun.id}` : 'no runs'}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
                              isHealthy
                                ? 'bg-[#052E16] text-[#4ADE80]'
                                : status === 'FAILED'
                                ? 'bg-[#2A1215] text-[#FCA5A5]'
                                : 'bg-[#18181B] text-[#A1A1AA]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isHealthy
                                  ? 'bg-[#4ADE80]'
                                  : status === 'FAILED'
                                  ? 'bg-[#F87171]'
                                  : 'bg-[#71717A]'
                              }`}
                            />
                            {status.toLowerCase()}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-[#A1A1AA] font-mono text-[11px]">
                          {lastRun?.triggeredBy ?? '—'}
                        </td>

                        <td className="py-3 px-3 text-[#D4D4D8] font-mono tabular-nums text-[11px]">
                          {lastRun ? `${lastRun.durationSeconds.toFixed(2)}s` : '—'}
                        </td>

                        <td className="py-3 pl-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => handleRunPipeline(p)}
                            className="px-2.5 py-1 rounded bg-[#FAFAFA] hover:bg-[#E4E4E7] disabled:opacity-50 text-[11px] font-semibold text-[#09090B] transition"
                          >
                            {isRunning ? 'Running...' : 'Run'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              selectPipeline(p);
                              setInspectedRun(lastRun);
                              setActiveTab('pipelines');
                            }}
                            className="px-2.5 py-1 rounded bg-[#18181B] border border-[#27272A] hover:border-[#3F3F46] text-[11px] font-medium text-[#D4D4D8] transition"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Latency Chart */}
        <section className="lg:col-span-5 bg-[#111113] border border-[#27272A] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">Latency (recent runs)</h2>
              <span className="text-[11px] font-mono text-[#71717A]">seconds</span>
            </div>

            <div className="flex flex-wrap gap-3 mb-4">
              {chartSeries.map((s) => (
                <div key={s.id} className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1AA]">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.name}</span>
                </div>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 460 190" className="w-full h-44 overflow-visible">
            {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
              const y = 168 - t * 156;
              const label = (t * maxYLabel).toFixed(1);
              return (
                <g key={i}>
                  <line
                    x1="44"
                    y1={y}
                    x2="442"
                    y2={y}
                    stroke="#27272A"
                    strokeDasharray={t === 0 ? undefined : '2 3'}
                    strokeWidth="1"
                  />
                  <text
                    x="36"
                    y={y + 3}
                    textAnchor="end"
                    className="fill-[#71717A] text-[10px] font-mono"
                  >
                    {label}s
                  </text>
                </g>
              );
            })}

            {chartSeries.map((s) => {
              if (s.points.length === 0) return null;
              const path = s.points
                .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                .join(' ');
              return (
                <g key={s.id}>
                  {s.points.length > 1 && (
                    <path d={path} fill="none" stroke={s.color} strokeWidth="2" />
                  )}
                  {s.points.map((pt, idx) => (
                    <circle key={idx} cx={pt.x} cy={pt.y} r="3.5" fill={s.color} />
                  ))}
                </g>
              );
            })}
          </svg>
        </section>
      </div>

      {/* Bottom Row: Issues & PRs + Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-[#111113] border border-[#27272A] rounded-xl p-5">
          <h2 className="text-sm font-semibold text-[#FAFAFA] mb-4">Issues & pull requests</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <svg viewBox="0 0 80 80" className="w-16 h-16 -rotate-90 shrink-0">
                  <circle
                    cx="40"
                    cy="40"
                    r="30"
                    fill="none"
                    stroke="#27272A"
                    strokeWidth="7"
                  />
                  {openRatio > 0 && (
                    <circle
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="7"
                      strokeDasharray={`${openRatio * circumference} ${circumference}`}
                    />
                  )}
                </svg>
                <div>
                  <div className="text-xl font-semibold font-mono tabular-nums text-[#FAFAFA]">
                    {openIssues.length}
                  </div>
                  <div className="text-[11px] text-[#71717A]">Open issues</div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs border-t border-[#27272A] pt-3">
                <div className="flex items-center justify-between text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
                    Open
                  </span>
                  <span className="font-mono tabular-nums text-[#FAFAFA]">{openIssues.length}</span>
                </div>
                <div className="flex items-center justify-between text-[#A1A1AA]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#52525B]" />
                    Resolved
                  </span>
                  <span className="font-mono tabular-nums text-[#FAFAFA]">{closedIssuesCount}</span>
                </div>
                <div className="flex items-center justify-between text-[#A1A1AA] pt-1">
                  <span>Failure rate</span>
                  <span className="font-mono tabular-nums text-[#FAFAFA]">{errorRate}</span>
                </div>
              </div>
            </div>

            <div className="sm:border-l sm:border-[#27272A] sm:pl-5 space-y-2">
              <div className="text-xs font-medium text-[#A1A1AA]">Pending pull requests</div>
              {pendingPrs.length === 0 ? (
                <p className="text-xs text-[#71717A] py-2">No open pull requests.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {pendingPrs.slice(0, 4).map((pr) => (
                    <li
                      key={pr.id}
                      className="py-1.5 border-b border-[#27272A]/60 last:border-none text-[#D4D4D8]"
                    >
                      <div className="font-medium truncate">{pr.title}</div>
                      <div className="text-[11px] font-mono text-[#71717A]">
                        #{pr.id} • {pr.status}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="lg:col-span-7 bg-[#111113] border border-[#27272A] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#FAFAFA]">Run diagnostics</h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
                  registry?.ollamaConnected
                    ? 'bg-[#052E16] text-[#4ADE80]'
                    : 'bg-[#2A1215] text-[#FCA5A5]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    registry?.ollamaConnected ? 'bg-[#4ADE80]' : 'bg-[#F87171]'
                  }`}
                />
                {registry?.ollamaConnected ? `runtime online (${registry.latencyMs}ms)` : 'runtime offline'}
              </span>
            </div>

            {latestInsight?.aiInsight ? (
              <div className="space-y-2.5 text-xs">
                <div className="font-mono text-[11px] text-[#71717A]">
                  {latestInsight.runCode || `Run #${latestInsight.id}`} •{' '}
                  {latestInsight.aiInsight.diagnosticModel} •{' '}
                  {new Date(latestInsight.createdAt).toLocaleString()}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[#D4D4D8] leading-relaxed">
                    <span className="font-semibold text-[#FAFAFA]">Root cause: </span>
                    {latestInsight.aiInsight.rootCause}
                  </p>
                  <p className="text-[#A1A1AA] leading-relaxed">
                    <span className="font-semibold text-[#D4D4D8]">Recommendation: </span>
                    {latestInsight.aiInsight.recommendation}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#71717A] leading-relaxed">
                No failed runs recorded. Run a pipeline to inspect output validation, latency
                thresholds, and automated failure notes.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
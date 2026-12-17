import { useState } from 'react';
import type { BuildRun, Issue, Pipeline, PullRequest, RegistryResponse } from '../types';
import type { Tab } from '../App';

interface ChartSeriesItem {
  id: number;
  name: string;
  color: string;
  points: { x: number; y: number; val: number }[];
}

interface HoveredPoint {
  seriesId: number;
  seriesName: string;
  color: string;
  pointIndex: number;
  totalPoints: number;
  x: number;
  y: number;
  val: number;
}

interface DashboardTabProps {
  pipelines: Pipeline[];
  runningPipelineId: number | null;
  liveElapsedSeconds?: number;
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
  liveElapsedSeconds = 0,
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
  const [hoveredPoint, setHoveredPoint] = useState<HoveredPoint | null>(null);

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
                    const isRunning = runningPipelineId === p.id;
                    const status = isRunning ? 'RUNNING' : (lastRun?.status ?? 'IDLE');
                    const isHealthy = status === 'PASSING' || status === 'PASSED';

                    return (
                      <tr key={p.id} className="hover:bg-[#18181B]/60 transition">
                        <td className="py-3 pr-3">
                          <div className="font-medium text-[#FAFAFA]">{p.name}</div>
                          <div className="text-[11px] font-mono text-[#71717A]">
                            {isRunning
                              ? 'executing...'
                              : lastRun
                              ? lastRun.runCode || `run #${lastRun.id}`
                              : 'no runs'}
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-mono ${
                              isRunning
                                ? 'bg-[#172554] text-[#60A5FA]'
                                : isHealthy
                                ? 'bg-[#052E16] text-[#4ADE80]'
                                : status === 'FAILED'
                                ? 'bg-[#2A1215] text-[#FCA5A5]'
                                : 'bg-[#18181B] text-[#A1A1AA]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isRunning
                                  ? 'bg-[#60A5FA]'
                                  : isHealthy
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
                          {isRunning && liveElapsedSeconds > 0
                            ? `${liveElapsedSeconds.toFixed(1)}s`
                            : lastRun
                            ? `${lastRun.durationSeconds.toFixed(2)}s`
                            : '—'}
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
                <div
                  key={s.id}
                  className={`inline-flex items-center gap-1.5 text-[11px] transition ${
                    hoveredPoint && hoveredPoint.seriesId !== s.id
                      ? 'text-[#52525B]'
                      : 'text-[#A1A1AA]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span>{s.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <svg
              viewBox="0 0 460 190"
              className="w-full h-44 overflow-visible"
              onMouseLeave={() => setHoveredPoint(null)}
            >
              {/* Horizontal reference lines & Y-axis labels */}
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
                      className="fill-[#71717A] text-[10px] font-mono transition-all duration-300"
                    >
                      {label}s
                    </text>
                  </g>
                );
              })}

              {/* Crosshair on hover */}
              {hoveredPoint && (
                <g className="pointer-events-none">
                  <line
                    x1={hoveredPoint.x}
                    y1={12}
                    x2={hoveredPoint.x}
                    y2={168}
                    stroke="#52525B"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <line
                    x1={44}
                    y1={hoveredPoint.y}
                    x2={hoveredPoint.x}
                    y2={hoveredPoint.y}
                    stroke={hoveredPoint.color}
                    strokeDasharray="3 3"
                    strokeWidth="1"
                    opacity="0.75"
                  />
                  <rect
                    x={2}
                    y={hoveredPoint.y - 8}
                    width={38}
                    height={16}
                    rx={4}
                    fill="#18181B"
                    stroke={hoveredPoint.color}
                    strokeWidth="1"
                  />
                  <text
                    x={21}
                    y={hoveredPoint.y + 3.5}
                    textAnchor="middle"
                    className="fill-[#FAFAFA] text-[9.5px] font-mono font-semibold"
                  >
                    {hoveredPoint.val.toFixed(1)}s
                  </text>
                </g>
              )}

              {/* Lines and points for each pipeline */}
              {chartSeries.map((s) => {
                if (s.points.length === 0) return null;
                const isDimmed = hoveredPoint !== null && hoveredPoint.seriesId !== s.id;
                const path = s.points
                  .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
                  .join(' ');

                return (
                  <g
                    key={s.id}
                    style={{ opacity: isDimmed ? 0.25 : 1 }}
                    className="transition-opacity duration-150"
                  >
                    {s.points.length > 1 && (
                      <path
                        d={path}
                        fill="none"
                        stroke={s.color}
                        strokeWidth={hoveredPoint?.seriesId === s.id ? '2.5' : '2'}
                        className="transition-all duration-300 ease-out"
                      />
                    )}
                    {s.points.map((pt, idx) => {
                      const isThisHovered =
                        hoveredPoint?.seriesId === s.id && hoveredPoint?.pointIndex === idx;

                      return (
                        <g key={idx}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isThisHovered ? '5.5' : '3.5'}
                            fill={s.color}
                            stroke={isThisHovered ? '#FAFAFA' : 'none'}
                            strokeWidth={isThisHovered ? '1.5' : '0'}
                            className="transition-all duration-150 ease-out pointer-events-none"
                          />

                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="12"
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() =>
                              setHoveredPoint({
                                seriesId: s.id,
                                seriesName: s.name,
                                color: s.color,
                                pointIndex: idx,
                                totalPoints: s.points.length,
                                x: pt.x,
                                y: pt.y,
                                val: pt.val,
                              })
                            }
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              })}
            </svg>

            {/* Floating tooltip */}
            {hoveredPoint && (
              <div
                style={{
                  left: `${(hoveredPoint.x / 460) * 100}%`,
                  top: `${(hoveredPoint.y / 190) * 100}%`,
                  transform:
                    hoveredPoint.x > 310
                      ? 'translate(-108%, -115%)'
                      : 'translate(8%, -115%)',
                }}
                className="pointer-events-none absolute z-20 min-w-36 rounded-lg bg-[#09090B]/95 border border-[#3F3F46] px-2.5 py-2 shadow-xl backdrop-blur-xs"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#FAFAFA]">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: hoveredPoint.color }}
                  />
                  <span className="truncate">{hoveredPoint.seriesName}</span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-3 font-mono text-[11px]">
                  <span className="text-[#71717A]">
                    Run {hoveredPoint.pointIndex + 1}/{hoveredPoint.totalPoints}
                  </span>
                  <span className="font-semibold text-[#FAFAFA]">
                    {hoveredPoint.val.toFixed(2)}s
                  </span>
                </div>
              </div>
            )}
          </div>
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
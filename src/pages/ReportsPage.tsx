import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileBarChart2,
  Lightbulb,
  Trash2,
} from 'lucide-react';
import { CHAOS_SCENARIOS, NODE_TYPE_META } from '../data/templates';
import { useSimulationStore } from '../store/useSimulationStore';

export function ReportsPage() {
  const reports = useSimulationStore((s) => s.reports);
  const activeReportId = useSimulationStore((s) => s.activeReportId);
  const setActiveReportId = useSimulationStore((s) => s.setActiveReportId);
  const captureReport = useSimulationStore((s) => s.captureReport);
  const deleteReport = useSimulationStore((s) => s.deleteReport);

  const selectedReport =
    reports.find((r) => r.id === activeReportId) ?? reports[0] ?? null;

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden bg-[#090C10]">
      {/* Left Report History Rail */}
      <aside className="flex h-full w-[264px] shrink-0 flex-col border-r border-slate-800/90 bg-[#0D1219]">
        <div className="border-b border-slate-800/90 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-100">
              Analysis Reports
            </h2>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {reports.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => captureReport(false)}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <FileBarChart2 className="h-3.5 w-3.5" />
            <span>Generate Report Now</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5">
          {reports.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-slate-500">
              Pause any simulation run or click Generate Report Now to capture a full incident analysis.
            </div>
          ) : (
            <div className="space-y-1.5">
              {reports.map((rpt) => {
                const active = selectedReport?.id === rpt.id;
                return (
                  <div
                    key={rpt.id}
                    className={`group flex items-start justify-between gap-2 rounded-md border p-2.5 transition-colors ${
                      active
                        ? 'border-cyan-500/60 bg-[#121B28]'
                        : 'border-slate-800/80 bg-[#0A0E14] hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveReportId(rpt.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-medium text-slate-100">
                        {rpt.projectName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-500 tabular-nums">
                        <span>{rpt.createdAt}</span>
                        <span>·</span>
                        <span>{rpt.durationTicks}s</span>
                        <span>·</span>
                        <span
                          className={
                            rpt.peakImpactMetrics.availabilityPct < 95
                              ? 'text-red-400'
                              : 'text-emerald-400'
                          }
                        >
                          min {rpt.peakImpactMetrics.availabilityPct.toFixed(0)}%
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReport(rpt.id)}
                      aria-label="Delete report"
                      className="rounded p-1 text-slate-600 opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Main Report Viewer */}
      <main className="min-w-0 flex-1 overflow-y-auto px-6 py-6">
        {!selectedReport ? (
          <div className="mx-auto flex max-w-lg flex-col items-center justify-center py-24 text-center">
            <FileBarChart2 className="mb-3 h-10 w-10 text-slate-600" />
            <h1 className="text-lg font-semibold text-slate-200">
              No Simulation Reports Captured Yet
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Run a simulation in the Simulation Lab and pause it—or click Generate Report Now—to produce a before-and-after metrics breakdown, bottleneck analysis, and architectural improvement plan.
            </p>
            <button
              type="button"
              onClick={() => captureReport(false)}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <FileBarChart2 className="h-3.5 w-3.5" />
              <span>Capture Current Simulation Snapshot</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl space-y-6">
            {/* Report Header */}
            <header className="border-b border-slate-800/80 pb-5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Post-Simulation Resilience Report</span>
                <span aria-hidden="true">·</span>
                <span>{selectedReport.architectureName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {selectedReport.durationTicks}s simulated window
                </span>
                <span aria-hidden="true">·</span>
                <span>Simulated telemetry</span>
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-100">
                {selectedReport.projectName}
              </h1>
              {selectedReport.activeScenarios.length > 0 && (
                <div className="mt-2 text-xs text-amber-300">
                  Injected Scenarios:{' '}
                  {selectedReport.activeScenarios
                    .map(
                      (id) =>
                        CHAOS_SCENARIOS.find((s) => s.id === id)?.name ?? id
                    )
                    .join(' · ')}
                </div>
              )}
            </header>

            {/* 1. What Happened */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-5">
              <h2 className="text-sm font-semibold text-slate-100">
                1. Executive Summary — What Happened
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {selectedReport.summary}
              </p>
            </section>

            {/* 2. Before vs Peak Chaos vs Final Metrics Comparison */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0F141B]">
              <div className="border-b border-slate-800/80 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-100">
                  2. Before-and-After Simulated Metrics Comparison
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-500">
                      <th className="px-5 py-2.5">Metric (Simulated)</th>
                      <th className="px-5 py-2.5 text-right">Baseline (Before)</th>
                      <th className="px-5 py-2.5 text-right">Peak Impact</th>
                      <th className="px-5 py-2.5 text-right">Final (After)</th>
                      <th className="px-5 py-2.5 text-right">Peak Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        Requests / sec
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-300">
                        {selectedReport.baselineMetrics.rps} rps
                      </td>
                      <td className="px-5 py-2.5 text-right text-cyan-300">
                        {selectedReport.peakImpactMetrics.rps} rps
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.rps} rps
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-400">
                        {selectedReport.peakImpactMetrics.rps -
                          selectedReport.baselineMetrics.rps >=
                        0
                          ? '+'
                          : ''}
                        {selectedReport.peakImpactMetrics.rps -
                          selectedReport.baselineMetrics.rps}{' '}
                        rps
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        Average Latency
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-300">
                        {selectedReport.baselineMetrics.avgLatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-amber-300">
                        {selectedReport.peakImpactMetrics.avgLatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.avgLatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-amber-400">
                        +
                        {Math.max(
                          0,
                          selectedReport.peakImpactMetrics.avgLatencyMs -
                            selectedReport.baselineMetrics.avgLatencyMs
                        )}{' '}
                        ms
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        P95 Latency
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-300">
                        {selectedReport.baselineMetrics.p95LatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-orange-400">
                        {selectedReport.peakImpactMetrics.p95LatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.p95LatencyMs} ms
                      </td>
                      <td className="px-5 py-2.5 text-right text-orange-400">
                        +
                        {Math.max(
                          0,
                          selectedReport.peakImpactMetrics.p95LatencyMs -
                            selectedReport.baselineMetrics.p95LatencyMs
                        )}{' '}
                        ms
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        Error Rate
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-300">
                        {selectedReport.baselineMetrics.errorRatePct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-right text-red-400">
                        {selectedReport.peakImpactMetrics.errorRatePct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.errorRatePct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-right text-red-400">
                        +
                        {Math.max(
                          0,
                          selectedReport.peakImpactMetrics.errorRatePct -
                            selectedReport.baselineMetrics.errorRatePct
                        ).toFixed(1)}
                        %
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        System Availability
                      </td>
                      <td className="px-5 py-2.5 text-right text-emerald-400">
                        {selectedReport.baselineMetrics.availabilityPct.toFixed(1)}%
                      </td>
                      <td
                        className={`px-5 py-2.5 text-right ${
                          selectedReport.peakImpactMetrics.availabilityPct < 95
                            ? 'text-red-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {selectedReport.peakImpactMetrics.availabilityPct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.availabilityPct.toFixed(1)}%
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-400">
                        {(
                          selectedReport.peakImpactMetrics.availabilityPct -
                          selectedReport.baselineMetrics.availabilityPct
                        ).toFixed(1)}
                        %
                      </td>
                    </tr>
                    <tr>
                      <td className="px-5 py-2.5 font-sans text-slate-200">
                        Queue Depth
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-300">
                        {selectedReport.baselineMetrics.queueDepth}
                      </td>
                      <td className="px-5 py-2.5 text-right text-amber-300">
                        {selectedReport.peakImpactMetrics.queueDepth}
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-200">
                        {selectedReport.finalMetrics.queueDepth}
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-400">
                        +
                        {Math.max(
                          0,
                          selectedReport.peakImpactMetrics.queueDepth -
                            selectedReport.baselineMetrics.queueDepth
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* 3. Affected Components */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0F141B]">
              <div className="border-b border-slate-800/80 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-100">
                  3. Affected Components ({selectedReport.affectedComponents.length})
                </h2>
              </div>
              {selectedReport.affectedComponents.length === 0 ? (
                <div className="px-5 py-4 text-xs text-slate-400">
                  All components stayed healthy with zero dropped requests during this run.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-500">
                        <th className="px-5 py-2.5">Component</th>
                        <th className="px-5 py-2.5">Type</th>
                        <th className="px-5 py-2.5">Worst State</th>
                        <th className="px-5 py-2.5 text-right">Peak CPU</th>
                        <th className="px-5 py-2.5 text-right">Peak Queue</th>
                        <th className="px-5 py-2.5 text-right">Peak Latency</th>
                        <th className="px-5 py-2.5 text-right">Total Dropped</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {selectedReport.affectedComponents.map((comp) => (
                        <tr key={comp.nodeId}>
                          <td className="px-5 py-2.5 font-medium text-slate-100">
                            {comp.nodeName}
                          </td>
                          <td className="px-5 py-2.5 text-slate-400">
                            {NODE_TYPE_META[comp.nodeType].shortLabel}
                          </td>
                          <td className="px-5 py-2.5 capitalize">
                            <span
                              className={
                                comp.worstStatus === 'failed'
                                  ? 'text-red-400 font-medium'
                                  : comp.worstStatus === 'overloaded'
                                  ? 'text-orange-400 font-medium'
                                  : 'text-amber-400 font-medium'
                              }
                            >
                              {comp.worstStatus}
                            </span>
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                            {comp.peakCpuPct}%
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                            {comp.peakQueueDepth}
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                            {comp.peakLatencyMs} ms
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono text-red-400 tabular-nums">
                            {comp.totalDropped.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* 4. Bottlenecks, Failure Propagation, and Recovery */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span>4. Bottleneck Identification</span>
                </h2>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300">
                  {selectedReport.bottlenecks.map((b, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>5. Recovery Behavior</span>
                </h2>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {selectedReport.recoveryBehavior}
                </p>
              </section>
            </div>

            {/* 6. Failure Propagation Chain */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-5">
              <h2 className="text-sm font-semibold text-slate-100">
                6. Failure Propagation Trace
              </h2>
              {selectedReport.failurePropagation.length === 0 ? (
                <p className="mt-2 text-xs text-slate-400">
                  No upstream cascading propagation occurred during this run. Faults remained localized to the originating nodes.
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {selectedReport.failurePropagation.map((step, idx) => (
                    <div
                      key={`${step.tick}-${idx}`}
                      className="flex flex-wrap items-center gap-2 rounded-md border border-slate-800 bg-[#0A0E14] px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {step.simTime}
                      </span>
                      <span className="font-medium text-red-300">
                        {step.sourceNodeName}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                      <span className="font-medium text-amber-300">
                        {step.targetNodeName}
                      </span>
                      <span className="text-slate-400">— {step.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 7. Suggested Architectural Improvements */}
            <section className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Lightbulb className="h-4 w-4 text-cyan-400" />
                <span>7. Suggested Architectural Improvements</span>
              </h2>
              <div className="mt-3 divide-y divide-slate-800/80">
                {selectedReport.recommendations.map((rec) => (
                  <div key={rec.id} className="py-3 first:pt-1 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-100">
                        {rec.title}
                      </h3>
                      <span
                        className={`font-mono text-[11px] uppercase ${
                          rec.priority === 'high'
                            ? 'text-red-400'
                            : rec.priority === 'medium'
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                        }`}
                      >
                        {rec.priority} priority
                        {rec.targetComponent ? ` · ${rec.targetComponent}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {rec.rationale}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

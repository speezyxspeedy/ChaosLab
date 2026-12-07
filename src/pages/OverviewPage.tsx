import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Layers,
  Network,
  Play,
} from 'lucide-react';
import { ARCHITECTURE_TEMPLATES, CHAOS_SCENARIOS } from '../data/templates';
import { useSimulationStore } from '../store/useSimulationStore';

export function OverviewPage() {
  const architectureName = useSimulationStore((s) => s.architectureName);
  const activeTemplateId = useSimulationStore((s) => s.activeTemplateId);
  const nodes = useSimulationStore((s) => s.nodes);
  const edges = useSimulationStore((s) => s.edges);
  const currentMetrics = useSimulationStore((s) => s.currentMetrics);
  const runState = useSimulationStore((s) => s.runState);
  const setActivePage = useSimulationStore((s) => s.setActivePage);
  const loadTemplate = useSimulationStore((s) => s.loadTemplate);
  const launchScenarioFromOverview = useSimulationStore(
    (s) => s.launchScenarioFromOverview
  );

  const healthyCount = nodes.filter(
    (n) => n.data.runtime.status === 'healthy'
  ).length;
  const degradedCount = nodes.filter(
    (n) =>
      n.data.runtime.status === 'degraded' ||
      n.data.runtime.status === 'overloaded'
  ).length;
  const failedCount = nodes.filter(
    (n) => n.data.runtime.status === 'failed'
  ).length;

  return (
    <div className="h-full overflow-y-auto bg-[#090C10] px-6 py-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Hero / Active Lab Summary */}
        <section className="flex flex-col justify-between gap-6 border-b border-slate-800/80 pb-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Distributed Systems Engineering Laboratory</span>
              <span aria-hidden="true">·</span>
              <span>Simulated Environment</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
              {architectureName}
            </h1>
            <p className="text-sm leading-relaxed text-slate-400">
              Design interactive topologies, inject controlled faults, inspect simulated queue dynamics, and generate before-and-after resilience analyses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActivePage('simulation')}
              className="inline-flex items-center gap-2 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Open Simulation Lab</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('designer')}
              className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#111722] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-[#17202E] whitespace-nowrap"
            >
              <Network className="h-3.5 w-3.5 text-cyan-400" />
              <span>Edit Topology</span>
            </button>
          </div>
        </section>

        {/* Live Simulated Telemetry Strip */}
        <section aria-label="Current simulated metrics summary">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Live Topology Snapshot
            </h2>
            <span className="text-xs text-slate-500">
              Simulated metrics · {runState === 'running' ? 'Updating live' : runState}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">Throughput</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                {currentMetrics.rps}
                <span className="ml-1 text-xs font-normal text-slate-500">rps</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">Avg Latency</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                {currentMetrics.avgLatencyMs}
                <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">P95 Latency</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-amber-300 tabular-nums">
                {currentMetrics.p95LatencyMs}
                <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">Availability</div>
              <div
                className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                  currentMetrics.availabilityPct < 95
                    ? 'text-red-400'
                    : currentMetrics.availabilityPct < 99
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {currentMetrics.availabilityPct.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">Queue Depth</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-slate-100 tabular-nums">
                {currentMetrics.queueDepth}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
              <div className="text-xs text-slate-400">Node Health</div>
              <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums">
                <span className="text-emerald-400">{healthyCount} ok</span>
                <span className="mx-1 text-slate-600">/</span>
                <span className="text-amber-400">{degradedCount} warn</span>
                <span className="mx-1 text-slate-600">/</span>
                <span className="text-red-400">{failedCount} fail</span>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {nodes.length} nodes · {edges.length} links
              </div>
            </div>
          </div>
        </section>

        {/* Chaos Experiment Scenarios Launcher */}
        <section aria-label="Chaos engineering fault scenarios">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Run Fault Simulation Scenario
            </h2>
            <span className="text-xs text-slate-500">
              Select a scenario to launch immediately in Simulation Lab
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {CHAOS_SCENARIOS.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-col justify-between rounded-lg border border-slate-800/90 bg-[#0F141B] p-4 transition-colors hover:border-slate-700"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {sc.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {sc.shortDesc}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-slate-500">
                    {sc.mechanism}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-800/70">
                  <button
                    type="button"
                    onClick={() => launchScenarioFromOverview(sc.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 transition-colors hover:text-cyan-300"
                  >
                    <Play className="h-3 w-3" />
                    <span>Launch Scenario</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Prebuilt Architecture Blueprints */}
        <section aria-label="Prebuilt architecture templates">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Prebuilt Architecture Templates
            </h2>
            <span className="text-xs text-slate-500">
              Switch topologies with one click
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {ARCHITECTURE_TEMPLATES.map((tpl) => {
              const isCurrent = activeTemplateId === tpl.id;
              return (
                <div
                  key={tpl.id}
                  className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                    isCurrent
                      ? 'border-cyan-500/60 bg-[#101A26]'
                      : 'border-slate-800/90 bg-[#0F141B] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-100">
                        {tpl.name}
                      </h3>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      {tpl.category} · {tpl.nodes.length} nodes · {tpl.edges.length} links
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-3 border-t border-slate-800/70 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        loadTemplate(tpl.id, true);
                        setActivePage('simulation');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>{isCurrent ? 'Open in Lab' : 'Load & Simulate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        loadTemplate(tpl.id, false);
                        setActivePage('designer');
                      }}
                      className="text-xs font-medium text-slate-400 hover:text-slate-200"
                    >
                      Customize
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

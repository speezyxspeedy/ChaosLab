import {
  Activity,
  Database,
  Flame,
  Gauge,
  GitBranch,
  RotateCcw,
  ServerOff,
  WifiOff,
} from 'lucide-react';
import { CHAOS_SCENARIOS } from '../../data/templates';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { ChaosScenarioId } from '../../types/simulation';

const SCENARIO_ICONS: Record<ChaosScenarioId, typeof Flame> = {
  traffic_spike: Gauge,
  server_failure: ServerOff,
  network_latency: Activity,
  packet_loss: WifiOff,
  db_bottleneck: Database,
  cascading_failure: GitBranch,
};

export function ChaosControlsPanel() {
  const chaos = useSimulationStore((s) => s.chaos);
  const setChaosParam = useSimulationStore((s) => s.setChaosParam);
  const toggleScenario = useSimulationStore((s) => s.toggleScenario);
  const clearScenarios = useSimulationStore((s) => s.clearScenarios);

  const hasActiveFaults =
    chaos.activeScenarios.length > 0 ||
    chaos.trafficIntensity !== 1 ||
    chaos.globalLatencyMs > 0 ||
    chaos.packetLossPct > 0 ||
    chaos.failureProbabilityPct > 0 ||
    chaos.dbDelayMultiplier > 1 ||
    chaos.cascadingEnabled;

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-r border-slate-800/90 bg-[#0D1219]">
      <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-amber-400" />
          <h2 className="text-xs font-semibold text-slate-100">
            Chaos Fault Injection
          </h2>
        </div>
        {hasActiveFaults && (
          <button
            type="button"
            onClick={clearScenarios}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      <div className="space-y-5 p-4">
        {/* Scenario Presets (Combinable) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-medium text-slate-300">Scenarios</span>
            <span>Combinable</span>
          </div>
          <div className="space-y-1.5">
            {CHAOS_SCENARIOS.map((sc) => {
              const active = chaos.activeScenarios.includes(sc.id);
              const Icon = SCENARIO_ICONS[sc.id];
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => toggleScenario(sc.id)}
                  className={`flex w-full items-start gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-amber-500/70 bg-amber-950/30 text-amber-100'
                      : 'border-slate-800/90 bg-[#0A0E14] text-slate-300 hover:border-slate-700 hover:bg-[#111823]'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium">
                        {sc.name}
                      </span>
                      <span
                        className={`font-mono text-[10px] ${
                          active ? 'text-amber-300' : 'text-slate-600'
                        }`}
                      >
                        {active ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                      {sc.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Parameter Sliders */}
        <div className="space-y-4 border-t border-slate-800/80 pt-4">
          <div className="text-[11px] font-semibold text-slate-300">
            Fault Parameters
          </div>

          {/* Traffic Intensity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="chaos-traffic" className="text-slate-400">
                Traffic Intensity
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {chaos.trafficIntensity.toFixed(1)}x
              </span>
            </div>
            <input
              id="chaos-traffic"
              type="range"
              min={0.2}
              max={4.5}
              step={0.1}
              value={chaos.trafficIntensity}
              onChange={(e) =>
                setChaosParam('trafficIntensity', Number(e.target.value))
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Global Network Latency */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="chaos-latency" className="text-slate-400">
                Injected Latency
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                +{chaos.globalLatencyMs} ms
              </span>
            </div>
            <input
              id="chaos-latency"
              type="range"
              min={0}
              max={600}
              step={10}
              value={chaos.globalLatencyMs}
              onChange={(e) =>
                setChaosParam('globalLatencyMs', Number(e.target.value))
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Global Packet Loss */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="chaos-loss" className="text-slate-400">
                Packet Loss
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {chaos.packetLossPct}%
              </span>
            </div>
            <input
              id="chaos-loss"
              type="range"
              min={0}
              max={45}
              step={1}
              value={chaos.packetLossPct}
              onChange={(e) =>
                setChaosParam('packetLossPct', Number(e.target.value))
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Failure Probability */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="chaos-failprob" className="text-slate-400">
                Failure Probability
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {chaos.failureProbabilityPct}%
              </span>
            </div>
            <input
              id="chaos-failprob"
              type="range"
              min={0}
              max={35}
              step={1}
              value={chaos.failureProbabilityPct}
              onChange={(e) =>
                setChaosParam('failureProbabilityPct', Number(e.target.value))
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Database Bottleneck Delay */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="chaos-dbdelay" className="text-slate-400">
                DB Processing Delay
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {chaos.dbDelayMultiplier.toFixed(1)}x
              </span>
            </div>
            <input
              id="chaos-dbdelay"
              type="range"
              min={1.0}
              max={10.0}
              step={0.5}
              value={chaos.dbDelayMultiplier}
              onChange={(e) =>
                setChaosParam('dbDelayMultiplier', Number(e.target.value))
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Cascading toggle */}
          <label className="flex cursor-pointer items-center justify-between rounded-md border border-slate-800 bg-[#0A0E14] px-3 py-2 text-xs">
            <span className="text-slate-300">Allow Cascading Spread</span>
            <input
              type="checkbox"
              checked={chaos.cascadingEnabled}
              onChange={(e) =>
                setChaosParam('cascadingEnabled', e.target.checked)
              }
              className="h-3.5 w-3.5 accent-amber-400"
            />
          </label>
        </div>
      </div>
    </aside>
  );
}

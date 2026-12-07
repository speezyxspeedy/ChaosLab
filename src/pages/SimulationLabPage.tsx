import { useState } from 'react';
import { Flame, Sliders } from 'lucide-react';
import { ChaosControlsPanel } from '../components/chaos/ChaosControlsPanel';
import { InspectorPanel } from '../components/inspector/InspectorPanel';
import { BottomTelemetryDock } from '../components/metrics/BottomTelemetryDock';
import { TopologyCanvas } from '../components/topology/TopologyCanvas';

export function SimulationLabPage() {
  const [showChaosDrawer, setShowChaosDrawer] = useState(true);
  const [showInspector, setShowInspector] = useState(true);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      {/* Main Three-Column Simulation Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Chaos Scenario Controls */}
        {showChaosDrawer && (
          <div className="h-full w-[264px] shrink-0">
            <ChaosControlsPanel />
          </div>
        )}

        {/* Center Interactive Topology Canvas */}
        <div className="relative min-w-0 flex-1">
          <TopologyCanvas />

          {/* Compact floating panel toggles on bottom-center for narrow viewports or canvas maximization */}
          <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-md border border-slate-800/90 bg-[#0D1219]/95 p-1">
            <button
              type="button"
              onClick={() => setShowChaosDrawer((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                showChaosDrawer
                  ? 'bg-[#182332] text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Flame className="h-3 w-3" />
              <span>Chaos Deck</span>
            </button>
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                showInspector
                  ? 'bg-[#182332] text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="h-3 w-3" />
              <span>Inspector</span>
            </button>
          </div>
        </div>

        {/* Right Node/Edge Inspector */}
        {showInspector && (
          <div className="absolute top-0 right-0 z-20 h-full w-[288px] shrink-0 lg:static">
            <InspectorPanel />
          </div>
        )}
      </div>

      {/* Bottom Docked Metrics + Live Event Timeline */}
      <BottomTelemetryDock />
    </div>
  );
}

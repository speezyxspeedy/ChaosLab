import { type DragEvent } from 'react';
import { Plus } from 'lucide-react';
import { InspectorPanel } from '../components/inspector/InspectorPanel';
import { NODE_TYPE_ICONS } from '../components/topology/nodeIcons';
import { TopologyCanvas } from '../components/topology/TopologyCanvas';
import { NODE_TYPE_META } from '../data/templates';
import { useSimulationStore } from '../store/useSimulationStore';
import type { NodeType } from '../types/simulation';

const COMPONENT_TYPES: NodeType[] = [
  'client',
  'api_gateway',
  'load_balancer',
  'app_server',
  'cache',
  'database',
  'message_queue',
  'external_service',
];

export function SystemDesignerPage() {
  const addNode = useSimulationStore((s) => s.addNode);
  const nodesCount = useSimulationStore((s) => s.nodes.length);
  const edgesCount = useSimulationStore((s) => s.edges.length);

  const onDragStart = (event: DragEvent<HTMLDivElement>, nodeType: NodeType) => {
    event.dataTransfer.setData('application/chaoslab-node-type', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Left Infrastructure Component Palette */}
      <aside className="flex h-full w-[248px] shrink-0 flex-col overflow-y-auto border-r border-slate-800/90 bg-[#0D1219]">
        <div className="border-b border-slate-800/90 px-4 py-3">
          <h2 className="text-xs font-semibold text-slate-100">
            Component Palette
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Drag onto canvas or click + to add
          </p>
        </div>

        <div className="flex-1 space-y-2 p-3">
          {COMPONENT_TYPES.map((type) => {
            const meta = NODE_TYPE_META[type];
            const Icon = NODE_TYPE_ICONS[type];
            return (
              <div
                key={type}
                draggable
                onDragStart={(e) => onDragStart(e, type)}
                className="group flex cursor-grab items-start justify-between gap-2 rounded-md border border-slate-800/90 bg-[#0A0E14] p-2.5 transition-colors hover:border-cyan-500/50 hover:bg-[#101722] active:cursor-grabbing"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-800 bg-slate-900 text-cyan-400">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100">
                      {meta.label}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {meta.description}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => addNode(type)}
                  title={`Add ${meta.label}`}
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-800 bg-slate-900 text-slate-400 transition-colors hover:border-cyan-500/60 hover:text-cyan-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-800/80 px-4 py-3 text-[11px] text-slate-500">
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Topology size</span>
            <span className="text-slate-300">
              {nodesCount} nodes · {edgesCount} links
            </span>
          </div>
          <p className="mt-1.5 leading-snug">
            Connect nodes by dragging from a right output handle to a left input handle. Press Delete to remove selected items.
          </p>
        </div>
      </aside>

      {/* Center Interactive Topology Canvas */}
      <main className="relative min-w-0 flex-1">
        <TopologyCanvas />
      </main>

      {/* Right Node/Edge Property Inspector */}
      <div className="hidden h-full w-[296px] shrink-0 md:block">
        <InspectorPanel />
      </div>
    </div>
  );
}

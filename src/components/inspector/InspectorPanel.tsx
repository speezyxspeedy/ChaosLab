import {
  Activity,
  Link2,
  Power,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { NODE_TYPE_META } from '../../data/templates';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { EdgeProtocol } from '../../types/simulation';
import { NODE_TYPE_ICONS } from '../topology/nodeIcons';

const PROTOCOLS: EdgeProtocol[] = ['HTTPS', 'gRPC', 'TCP', 'AMQP'];

export function InspectorPanel() {
  const nodes = useSimulationStore((s) => s.nodes);
  const edges = useSimulationStore((s) => s.edges);
  const selectedNodeId = useSimulationStore((s) => s.selectedNodeId);
  const selectedEdgeId = useSimulationStore((s) => s.selectedEdgeId);

  const updateNodeLabel = useSimulationStore((s) => s.updateNodeLabel);
  const updateNodeRegion = useSimulationStore((s) => s.updateNodeRegion);
  const updateNodeConfig = useSimulationStore((s) => s.updateNodeConfig);
  const toggleNodeOffline = useSimulationStore((s) => s.toggleNodeOffline);
  const deleteNode = useSimulationStore((s) => s.deleteNode);
  const updateEdgeData = useSimulationStore((s) => s.updateEdgeData);
  const deleteEdge = useSimulationStore((s) => s.deleteEdge);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);

  if (!selectedNode && !selectedEdge) {
    return (
      <aside className="flex h-full w-full flex-col border-l border-slate-800/90 bg-[#0D1219] p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <Sliders className="h-3.5 w-3.5 text-cyan-400" />
          <span>Inspector</span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 px-4 text-center">
          <Activity className="mb-2.5 h-6 w-6 text-slate-600" />
          <p className="text-xs font-medium text-slate-300">
            No component selected
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Click any node or network link on the canvas to inspect simulated telemetry, adjust capacity, or inject targeted faults.
          </p>
        </div>
      </aside>
    );
  }

  if (selectedEdge) {
    const sourceNode = nodes.find((n) => n.id === selectedEdge.source);
    const targetNode = nodes.find((n) => n.id === selectedEdge.target);
    const data = selectedEdge.data;

    return (
      <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-slate-800/90 bg-[#0D1219]">
        <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-xs font-semibold text-slate-100">
              Network Link
            </h2>
          </div>
          <button
            type="button"
            onClick={() => deleteEdge(selectedEdge.id)}
            className="inline-flex items-center gap-1 rounded border border-red-500/40 bg-red-950/30 px-2 py-1 text-[11px] font-medium text-red-300 transition-colors hover:bg-red-950/70"
          >
            <Trash2 className="h-3 w-3" />
            <span>Disconnect</span>
          </button>
        </div>

        <div className="space-y-5 p-4">
          <div className="space-y-1 text-xs">
            <div className="text-[11px] text-slate-500">Route</div>
            <div className="font-medium text-slate-200">
              {sourceNode?.data.label ?? selectedEdge.source}{' '}
              <span className="text-cyan-400">-&gt;</span>{' '}
              {targetNode?.data.label ?? selectedEdge.target}
            </div>
          </div>

          {/* Live Simulated Link Telemetry */}
          <div className="grid grid-cols-2 gap-3 border-y border-slate-800/80 py-3 font-mono text-xs tabular-nums">
            <div>
              <div className="font-sans text-[11px] text-slate-500">Active Flow</div>
              <div className="mt-0.5 text-slate-100">{data?.activeRps ?? 0} rps</div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500">Effective Delay</div>
              <div className="mt-0.5 text-slate-100">
                {data?.effectiveLatencyMs ?? 0} ms
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500">Dropped Flow</div>
              <div
                className={`mt-0.5 ${
                  (data?.droppedRps ?? 0) > 0 ? 'text-red-400' : 'text-slate-300'
                }`}
              >
                {data?.droppedRps ?? 0} rps
              </div>
            </div>
            <div>
              <div className="font-sans text-[11px] text-slate-500">Link State</div>
              <div className="mt-0.5 capitalize text-slate-200">
                {data?.status ?? 'idle'}
              </div>
            </div>
          </div>

          {/* Protocol */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-400">
              Protocol
            </label>
            <div className="grid grid-cols-4 gap-1 rounded-md bg-slate-900 p-1">
              {PROTOCOLS.map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() =>
                    updateEdgeData(selectedEdge.id, { protocol: proto })
                  }
                  className={`rounded py-1 font-mono text-[11px] transition-colors ${
                    data?.protocol === proto
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {proto}
                </button>
              ))}
            </div>
          </div>

          {/* Link Latency */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="edge-latency" className="text-slate-400">
                Base Link Latency
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {data?.latencyMs ?? 8} ms
              </span>
            </div>
            <input
              id="edge-latency"
              type="range"
              min={1}
              max={500}
              step={1}
              value={data?.latencyMs ?? 8}
              onChange={(e) =>
                updateEdgeData(selectedEdge.id, {
                  latencyMs: Number(e.target.value),
                })
              }
              className="chaos-slider w-full"
            />
          </div>

          {/* Link Packet Loss */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="edge-loss" className="text-slate-400">
                Link Packet Loss
              </label>
              <span className="font-mono text-slate-200 tabular-nums">
                {data?.packetLossPct ?? 0}%
              </span>
            </div>
            <input
              id="edge-loss"
              type="range"
              min={0}
              max={50}
              step={1}
              value={data?.packetLossPct ?? 0}
              onChange={(e) =>
                updateEdgeData(selectedEdge.id, {
                  packetLossPct: Number(e.target.value),
                })
              }
              className="chaos-slider w-full"
            />
          </div>
        </div>
      </aside>
    );
  }

  // Node Inspector
  const node = selectedNode!;
  const { label, nodeType, region, config, runtime } = node.data;
  const TypeIcon = NODE_TYPE_ICONS[nodeType];
  const meta = NODE_TYPE_META[nodeType];

  return (
    <aside className="flex h-full w-full flex-col overflow-y-auto border-l border-slate-800/90 bg-[#0D1219]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/90 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <TypeIcon className="h-4 w-4 shrink-0 text-cyan-400" />
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold text-slate-100">
              {meta.label}
            </h2>
            <div className="text-[11px] text-slate-500">Simulated Node</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => deleteNode(node.id)}
          title="Remove node from topology"
          className="rounded p-1.5 text-slate-500 transition-colors hover:bg-red-950/50 hover:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-5 p-4">
        {/* Power / Availability Action */}
        {nodeType !== 'client' && (
          <button
            type="button"
            onClick={() => toggleNodeOffline(node.id)}
            className={`flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
              config.manualOffline
                ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                : 'border-red-500/50 bg-red-950/35 text-red-300 hover:bg-red-950/65'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            <span>
              {config.manualOffline ? 'Restore Node Online' : 'Disable Node (Simulate Failure)'}
            </span>
          </button>
        )}

        {/* Live Telemetry Snapshot */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-y border-slate-800/80 py-3 font-mono text-xs tabular-nums">
          <div>
            <div className="font-sans text-[11px] text-slate-500">Status</div>
            <div
              className={`mt-0.5 capitalize font-sans font-medium ${
                runtime.status === 'failed'
                  ? 'text-red-400'
                  : runtime.status === 'overloaded'
                  ? 'text-orange-400'
                  : runtime.status === 'degraded'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {runtime.status}
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Incoming</div>
            <div className="mt-0.5 text-slate-100">{runtime.incomingRps} rps</div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">CPU / Mem</div>
            <div className="mt-0.5 text-slate-100">
              {runtime.cpuUtil}% / {runtime.memoryUtil}%
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Node Latency</div>
            <div className="mt-0.5 text-slate-100">{runtime.avgLatencyMs} ms</div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Queue Depth</div>
            <div
              className={`mt-0.5 ${
                runtime.queueDepth > 20 ? 'text-amber-300' : 'text-slate-100'
              }`}
            >
              {runtime.queueDepth} req
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500">Dropped</div>
            <div
              className={`mt-0.5 ${
                runtime.droppedRps > 0 ? 'text-red-400' : 'text-slate-300'
              }`}
            >
              {runtime.droppedRps} rps
            </div>
          </div>
        </div>

        {/* Identity Fields */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="node-label"
              className="text-[11px] font-medium text-slate-400"
            >
              Node Name
            </label>
            <input
              id="node-label"
              type="text"
              value={label}
              onChange={(e) => updateNodeLabel(node.id, e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-[#090C10] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-500"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="node-region"
              className="text-[11px] font-medium text-slate-400"
            >
              Zone / Region
            </label>
            <input
              id="node-region"
              type="text"
              value={region ?? 'us-east-1a'}
              onChange={(e) => updateNodeRegion(node.id, e.target.value)}
              className="w-full rounded-md border border-slate-800 bg-[#090C10] px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Performance Configuration */}
        <div className="space-y-4 border-t border-slate-800/80 pt-4">
          <div className="text-[11px] font-semibold text-slate-300">
            Simulation Parameters
          </div>

          {nodeType === 'client' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="cfg-base-rps" className="text-slate-400">
                  Base Traffic Rate
                </label>
                <span className="font-mono text-slate-200 tabular-nums">
                  {config.baseRps ?? 180} req/s
                </span>
              </div>
              <input
                id="cfg-base-rps"
                type="range"
                min={20}
                max={800}
                step={10}
                value={config.baseRps ?? 180}
                onChange={(e) =>
                  updateNodeConfig(node.id, { baseRps: Number(e.target.value) })
                }
                className="chaos-slider w-full"
              />
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="cfg-cap" className="text-slate-400">
                    Throughput Capacity
                  </label>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {config.capacityRps} req/s
                  </span>
                </div>
                <input
                  id="cfg-cap"
                  type="range"
                  min={30}
                  max={2000}
                  step={10}
                  value={config.capacityRps}
                  onChange={(e) =>
                    updateNodeConfig(node.id, {
                      capacityRps: Number(e.target.value),
                    })
                  }
                  className="chaos-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="cfg-lat" className="text-slate-400">
                    Base Processing Latency
                  </label>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {config.baseLatencyMs} ms
                  </span>
                </div>
                <input
                  id="cfg-lat"
                  type="range"
                  min={1}
                  max={250}
                  step={1}
                  value={config.baseLatencyMs}
                  onChange={(e) =>
                    updateNodeConfig(node.id, {
                      baseLatencyMs: Number(e.target.value),
                    })
                  }
                  className="chaos-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="cfg-queue" className="text-slate-400">
                    Max Queue Capacity
                  </label>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {config.maxQueue} req
                  </span>
                </div>
                <input
                  id="cfg-queue"
                  type="range"
                  min={10}
                  max={1500}
                  step={10}
                  value={config.maxQueue}
                  onChange={(e) =>
                    updateNodeConfig(node.id, {
                      maxQueue: Number(e.target.value),
                    })
                  }
                  className="chaos-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="cfg-timeout" className="text-slate-400">
                    Request Timeout
                  </label>
                  <span className="font-mono text-slate-200 tabular-nums">
                    {config.timeoutMs} ms
                  </span>
                </div>
                <input
                  id="cfg-timeout"
                  type="range"
                  min={200}
                  max={3000}
                  step={50}
                  value={config.timeoutMs}
                  onChange={(e) =>
                    updateNodeConfig(node.id, {
                      timeoutMs: Number(e.target.value),
                    })
                  }
                  className="chaos-slider w-full"
                />
              </div>

              {nodeType === 'cache' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="cfg-hitrate" className="text-slate-400">
                      Cache Hit Rate
                    </label>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {Math.round((config.cacheHitRate ?? 0.72) * 100)}%
                    </span>
                  </div>
                  <input
                    id="cfg-hitrate"
                    type="range"
                    min={10}
                    max={95}
                    step={1}
                    value={Math.round((config.cacheHitRate ?? 0.72) * 100)}
                    onChange={(e) =>
                      updateNodeConfig(node.id, {
                        cacheHitRate: Number(e.target.value) / 100,
                      })
                    }
                    className="chaos-slider w-full"
                  />
                </div>
              )}

              {(nodeType === 'app_server' ||
                nodeType === 'api_gateway' ||
                nodeType === 'load_balancer') && (
                <label className="flex cursor-pointer items-center justify-between rounded-md border border-slate-800 bg-[#090C10] px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-300">
                    <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Circuit Breaker</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.circuitBreaker)}
                    onChange={(e) =>
                      updateNodeConfig(node.id, {
                        circuitBreaker: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 accent-cyan-400"
                  />
                </label>
              )}
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

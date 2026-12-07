import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  AlertTriangle,
  CheckCircle2,
  Power,
  XCircle,
} from 'lucide-react';
import { NODE_TYPE_META } from '../../data/templates';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { SystemNode as SystemNodeType } from '../../types/simulation';
import { NODE_TYPE_ICONS } from './nodeIcons';

const STATUS_STYLE = {
  healthy: {
    border: 'border-emerald-500/40',
    headerText: 'text-emerald-400',
    bar: 'bg-emerald-500',
    label: 'Healthy',
    Icon: CheckCircle2,
  },
  degraded: {
    border: 'border-amber-500/60',
    headerText: 'text-amber-400',
    bar: 'bg-amber-500',
    label: 'Degraded',
    Icon: AlertTriangle,
  },
  overloaded: {
    border: 'border-orange-500/80',
    headerText: 'text-orange-400',
    bar: 'bg-orange-500',
    label: 'Overloaded',
    Icon: AlertTriangle,
  },
  failed: {
    border: 'border-red-500',
    headerText: 'text-red-400',
    bar: 'bg-red-500',
    label: 'Failed',
    Icon: XCircle,
  },
} as const;

export const SystemNodeComponent = memo(function SystemNodeComponent({
  id,
  data,
  selected,
}: NodeProps<SystemNodeType>) {
  const toggleNodeOffline = useSimulationStore((s) => s.toggleNodeOffline);
  const runState = useSimulationStore((s) => s.runState);

  const { label, nodeType, config, runtime } = data;
  const TypeIcon = NODE_TYPE_ICONS[nodeType];
  const meta = NODE_TYPE_META[nodeType];
  const st = STATUS_STYLE[runtime.status];
  const StatusIcon = st.Icon;

  const isFailed = runtime.status === 'failed';
  const showQueue =
    nodeType === 'database' ||
    nodeType === 'message_queue' ||
    runtime.queueDepth > 0;

  return (
    <div
      className={`group relative w-[216px] rounded-lg border bg-[#0F141B] text-slate-100 transition-colors duration-150 ${
        selected
          ? 'border-cyan-400 ring-1 ring-cyan-400/50'
          : isFailed
          ? 'border-red-500/90 bg-[#181014]'
          : st.border
      }`}
    >
      {/* Left incoming handle (not needed for root client nodes, but allow connecting if user wants) */}
      {nodeType !== 'client' && (
        <Handle
          type="target"
          position={Position.Left}
          className="!-left-[5px]"
        />
      )}

      {/* Top Row: Icon, Name, Quick Power Toggle */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-800/90 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
              isFailed
                ? 'border-red-500/40 bg-red-950/50 text-red-400'
                : 'border-slate-700/80 bg-slate-900 text-cyan-400'
            }`}
          >
            <TypeIcon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-100">
              {label}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span>{meta.shortLabel}</span>
              {config.circuitBreaker && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-400">CB</span>
                </>
              )}
            </div>
          </div>
        </div>

        {nodeType !== 'client' && (
          <button
            type="button"
            title={config.manualOffline ? 'Restore node online' : 'Disable node'}
            onClick={(e) => {
              e.stopPropagation();
              toggleNodeOffline(id);
            }}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors ${
              config.manualOffline
                ? 'border-red-500/60 bg-red-950/70 text-red-300 hover:bg-red-900/80'
                : 'border-slate-700/70 bg-slate-900/80 text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-slate-500 hover:text-slate-100'
            }`}
          >
            <Power className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Status + Telemetry Body */}
      <div className="space-y-2 px-3 py-2">
        {/* Explicit accessible status row */}
        <div className="flex items-center justify-between text-[11px]">
          <span className={`inline-flex items-center gap-1 font-medium ${st.headerText}`}>
            <StatusIcon className="h-3 w-3 shrink-0" />
            <span>
              {config.manualOffline
                ? 'Offline'
                : runtime.chaosFailed
                ? `Failed (${runtime.recoveryTicksRemaining}s)`
                : st.label}
            </span>
          </span>
          <span className="font-mono text-[11px] text-slate-300 tabular-nums">
            {runState === 'idle' && runtime.incomingRps === 0
              ? '0 rps'
              : `${runtime.incomingRps} rps`}
          </span>
        </div>

        {/* Client traffic vs Service resource telemetry */}
        {nodeType === 'client' ? (
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Base Rate</span>
            <span className="font-mono text-slate-200 tabular-nums">
              {config.baseRps ?? 180} req/s
            </span>
          </div>
        ) : (
          <>
            {/* CPU Utilization Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">CPU / Mem</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {runtime.cpuUtil}% · {runtime.memoryUtil}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full transition-all duration-200 ${st.bar}`}
                  style={{ width: `${Math.min(100, runtime.cpuUtil)}%` }}
                />
              </div>
            </div>

            {/* Latency & Queue / Dropped footer */}
            <div className="flex items-center justify-between border-t border-slate-800/70 pt-1.5 font-mono text-[11px] tabular-nums">
              <span className="text-slate-400">
                Lat{' '}
                <strong
                  className={
                    runtime.avgLatencyMs > config.baseLatencyMs * 2.5
                      ? 'text-amber-300 font-medium'
                      : 'text-slate-200 font-medium'
                  }
                >
                  {isFailed ? '--' : `${runtime.avgLatencyMs}ms`}
                </strong>
              </span>
              {showQueue ? (
                <span className="text-slate-400">
                  Q{' '}
                  <strong
                    className={
                      runtime.queueDepth > config.maxQueue * 0.4
                        ? 'text-orange-400 font-medium'
                        : 'text-slate-200 font-medium'
                    }
                  >
                    {runtime.queueDepth}
                  </strong>
                </span>
              ) : runtime.droppedRps > 0 ? (
                <span className="text-red-400">-{runtime.droppedRps} drop</span>
              ) : (
                <span className="text-slate-500">Cap {config.capacityRps}</span>
              )}
            </div>
          </>
        )}

        {runtime.cascadeAffected && !isFailed && (
          <div className="text-[10px] font-medium text-amber-400">
            Cascade pressure from downstream fault
          </div>
        )}
      </div>

      {/* Right outgoing handle */}
      <Handle
        type="source"
        position={Position.Right}
        className="!-right-[5px]"
      />
    </div>
  );
});

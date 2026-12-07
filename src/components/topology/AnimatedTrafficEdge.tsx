import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
} from '@xyflow/react';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { SystemEdge } from '../../types/simulation';

const EDGE_COLORS = {
  idle: '#334155',
  healthy: '#06B6D4',
  slow: '#F59E0B',
  congested: '#F97316',
  failed: '#EF4444',
} as const;

export const AnimatedTrafficEdge = memo(function AnimatedTrafficEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}: EdgeProps<SystemEdge>) {
  const runState = useSimulationStore((s) => s.runState);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.25,
  });

  const status = data?.status ?? 'idle';
  const activeRps = data?.activeRps ?? 0;
  const droppedRps = data?.droppedRps ?? 0;
  const effectiveLatencyMs = data?.effectiveLatencyMs ?? (data?.latencyMs ?? 8);

  const strokeColor = selected ? '#38BDF8' : EDGE_COLORS[status];
  const isFlowing = runState === 'running' && activeRps > 0 && status !== 'failed';

  // Packet animation speed slows realistically as latency increases
  const durationSec = Math.max(
    0.75,
    Math.min(3.4, 0.75 + (effectiveLatencyMs / 160))
  );

  // Packet density scales cleanly with traffic volume
  const packetCount = !isFlowing
    ? 0
    : activeRps > 240
    ? 4
    : activeRps > 120
    ? 3
    : activeRps > 40
    ? 2
    : 1;

  const showLabel =
    selected ||
    status === 'failed' ||
    status === 'congested' ||
    status === 'slow' ||
    (isFlowing && activeRps >= 20);

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.5 : isFlowing ? 2 : 1.5,
          strokeDasharray: status === 'failed' ? '5 4' : undefined,
          transition: 'stroke 200ms ease, stroke-width 150ms ease',
        }}
      />

      {/* Animated data packets flowing along edge path */}
      {isFlowing &&
        Array.from({ length: packetCount }).map((_, idx) => {
          const delay = -((durationSec / packetCount) * idx);
          return (
            <circle
              key={`${id}-pkt-${idx}`}
              r={status === 'congested' ? 3.5 : 3}
              fill={
                status === 'healthy'
                  ? '#67E8F9'
                  : status === 'slow'
                  ? '#FCD34D'
                  : '#FB923C'
              }
            >
              <animateMotion
                dur={`${durationSec.toFixed(2)}s`}
                begin={`${delay.toFixed(2)}s`}
                repeatCount="indefinite"
                path={edgePath}
              />
            </circle>
          );
        })}

      {/* Dropped packet marker when packet loss is active */}
      {isFlowing && droppedRps > 0 && (
        <circle r={3} fill="#EF4444" opacity={0.9}>
          <animateMotion
            dur={`${(durationSec * 1.15).toFixed(2)}s`}
            repeatCount="indefinite"
            path={edgePath}
            keyPoints="0;0.55"
            keyTimes="0;1"
          />
        </circle>
      )}

      {/* Compact inline edge telemetry label */}
      {showLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums transition-colors ${
              selected
                ? 'border-cyan-400 bg-[#0B1220] text-cyan-200'
                : status === 'failed'
                ? 'border-red-500/70 bg-[#1B0E12] text-red-300'
                : status === 'congested' || status === 'slow'
                ? 'border-amber-500/60 bg-[#1B150B] text-amber-200'
                : 'border-slate-800 bg-[#0C1118]/95 text-slate-300'
            }`}
          >
            {status === 'failed' ? (
              <span>Link down</span>
            ) : (
              <span>
                {activeRps} rps · {effectiveLatencyMs}ms
                {droppedRps > 0 ? ` · -${droppedRps}` : ''}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

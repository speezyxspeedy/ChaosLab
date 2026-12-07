import { useMemo, useState } from 'react';
import { Power, Search } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NODE_TYPE_META } from '../data/templates';
import { useSimulationStore } from '../store/useSimulationStore';
import type { EventSeverity } from '../types/simulation';

const SEVERITY_TEXT: Record<EventSeverity, string> = {
  info: 'text-cyan-400',
  warning: 'text-amber-400',
  error: 'text-red-400',
  success: 'text-emerald-400',
};

export function ObservabilityPage() {
  const currentMetrics = useSimulationStore((s) => s.currentMetrics);
  const metricsHistory = useSimulationStore((s) => s.metricsHistory);
  const nodes = useSimulationStore((s) => s.nodes);
  const events = useSimulationStore((s) => s.events);
  const toggleNodeOffline = useSimulationStore((s) => s.toggleNodeOffline);

  const [severityFilter, setSeverityFilter] = useState<'all' | EventSeverity>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((e) => {
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        e.message.toLowerCase().includes(q) ||
        (e.nodeName?.toLowerCase().includes(q) ?? false) ||
        e.type.toLowerCase().includes(q)
      );
    });
  }, [events, severityFilter, searchQuery]);

  return (
    <div className="h-full overflow-y-auto bg-[#090C10] px-6 py-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-100">
              Observability & Live Telemetry
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Real-time simulated throughput, latency percentiles, node utilization, and structured event logs.
            </p>
          </div>
          <div className="font-mono text-xs text-slate-400 tabular-nums">
            Simulated Metrics · Window: {metricsHistory.length}s
          </div>
        </div>

        {/* 9-Metric Summary Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-3.5">
            <div className="text-[11px] text-slate-400">Requests / sec</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {currentMetrics.rps}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {currentMetrics.successfulRps} ok · {currentMetrics.failedRps} err
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-3.5">
            <div className="text-[11px] text-slate-400">Avg / P95 Latency</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {currentMetrics.avgLatencyMs}
              <span className="mx-1 text-slate-600">/</span>
              <span className="text-amber-300">{currentMetrics.p95LatencyMs} ms</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">End-to-end simulated</div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-3.5">
            <div className="text-[11px] text-slate-400">Availability & Error Rate</div>
            <div
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                currentMetrics.availabilityPct < 95
                  ? 'text-red-400'
                  : currentMetrics.availabilityPct < 99
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {currentMetrics.availabilityPct.toFixed(2)}%
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              Error rate: {currentMetrics.errorRatePct.toFixed(2)}%
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-3.5">
            <div className="text-[11px] text-slate-400">Cumulative Requests</div>
            <div className="mt-1 font-mono text-lg font-semibold text-emerald-400 tabular-nums">
              {currentMetrics.totalSuccessful.toLocaleString()}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-red-400 tabular-nums">
              Failed: {currentMetrics.totalFailed.toLocaleString()}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-3.5">
            <div className="text-[11px] text-slate-400">Active Nodes & Queue</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-100 tabular-nums">
              {currentMetrics.activeNodes}/{currentMetrics.totalNodes}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
              Queue depth: {currentMetrics.queueDepth} req
            </div>
          </div>
        </div>

        {/* Time-Series Graphs */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Throughput & Failures */}
          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">
                Throughput vs Failed Requests
              </h2>
              <span className="font-mono text-[11px] text-slate-500">req/s</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metricsHistory}>
                  <CartesianGrid stroke="#1A2433" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="simTimeLabel"
                    tick={{ fill: '#64748B', fontSize: 10 }}
                    minTickGap={24}
                  />
                  <YAxis width={36} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C1118',
                      borderColor: '#1F2937',
                      fontSize: '11px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="successfulRps"
                    name="Successful RPS"
                    stroke="#06B6D4"
                    fill="#06B6D4"
                    fillOpacity={0.15}
                    strokeWidth={1.75}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="failedRps"
                    name="Failed RPS"
                    stroke="#EF4444"
                    fill="#EF4444"
                    fillOpacity={0.22}
                    strokeWidth={1.75}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Latency Percentiles */}
          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">
                Response Latency (Avg & P95)
              </h2>
              <span className="font-mono text-[11px] text-slate-500">ms</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={metricsHistory}>
                  <CartesianGrid stroke="#1A2433" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="simTimeLabel"
                    tick={{ fill: '#64748B', fontSize: 10 }}
                    minTickGap={24}
                  />
                  <YAxis width={40} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C1118',
                      borderColor: '#1F2937',
                      fontSize: '11px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="p95LatencyMs"
                    name="P95 Latency"
                    stroke="#F59E0B"
                    dot={false}
                    strokeWidth={1.75}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgLatencyMs"
                    name="Avg Latency"
                    stroke="#3B82F6"
                    dot={false}
                    strokeWidth={1.75}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Queue Depth & Error Rate */}
          <div className="rounded-lg border border-slate-800/90 bg-[#0F141B] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-200">
                Queue Depth & Error Rate
              </h2>
              <span className="font-mono text-[11px] text-slate-500">req / %</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metricsHistory}>
                  <CartesianGrid stroke="#1A2433" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="simTimeLabel"
                    tick={{ fill: '#64748B', fontSize: 10 }}
                    minTickGap={24}
                  />
                  <YAxis width={36} tick={{ fill: '#64748B', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C1118',
                      borderColor: '#1F2937',
                      fontSize: '11px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="queueDepth"
                    name="Queue Depth"
                    stroke="#F97316"
                    fill="#F97316"
                    fillOpacity={0.18}
                    strokeWidth={1.75}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="errorRatePct"
                    name="Error Rate %"
                    stroke="#EF4444"
                    fill="#EF4444"
                    fillOpacity={0.14}
                    strokeWidth={1.5}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Node Resource Utilization Matrix */}
        <div className="rounded-lg border border-slate-800/90 bg-[#0F141B]">
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
            <h2 className="text-xs font-semibold text-slate-200">
              Component Telemetry Matrix
            </h2>
            <span className="text-[11px] text-slate-500">
              Click Power to test live server failure & failover
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-[11px] font-medium text-slate-500">
                  <th className="px-4 py-2.5">Component</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Incoming</th>
                  <th className="px-4 py-2.5 text-right">CPU</th>
                  <th className="px-4 py-2.5 text-right">Memory</th>
                  <th className="px-4 py-2.5 text-right">Queue</th>
                  <th className="px-4 py-2.5 text-right">Latency</th>
                  <th className="px-4 py-2.5 text-right">Dropped</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {nodes.map((node) => {
                  const { label, nodeType, config, runtime } = node.data;
                  return (
                    <tr
                      key={node.id}
                      className="transition-colors hover:bg-[#131A24]"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-100">
                        {label}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">
                        {NODE_TYPE_META[nodeType].shortLabel}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`capitalize font-medium ${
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
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {runtime.incomingRps} rps
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {runtime.cpuUtil}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {runtime.memoryUtil}%
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {runtime.queueDepth}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-slate-200 tabular-nums">
                        {runtime.avgLatencyMs} ms
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                          runtime.droppedRps > 0 ? 'text-red-400' : 'text-slate-500'
                        }`}
                      >
                        {runtime.droppedRps}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {nodeType !== 'client' ? (
                          <button
                            type="button"
                            onClick={() => toggleNodeOffline(node.id)}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                              config.manualOffline
                                ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/50'
                                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-red-500/50 hover:text-red-300'
                            }`}
                          >
                            <Power className="h-3 w-3" />
                            <span>{config.manualOffline ? 'Restore' : 'Disable'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-600">Source</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Full Searchable Event Timeline */}
        <div className="rounded-lg border border-slate-800/90 bg-[#0F141B]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
            <h2 className="text-xs font-semibold text-slate-200">
              Event Timeline ({filteredEvents.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-md bg-[#090C10] p-0.5">
                {(['all', 'info', 'warning', 'error', 'success'] as const).map(
                  (sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                        severityFilter === sev
                          ? 'bg-[#172230] text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sev}
                    </button>
                  )
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events..."
                  className="w-56 rounded-md border border-slate-800 bg-[#090C10] py-1 pr-3 pl-8 text-xs text-slate-200 outline-none focus:border-cyan-500"
                />
              </div>
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto px-4 py-2 font-mono text-[11px]">
            {filteredEvents.length === 0 ? (
              <div className="py-8 text-center font-sans text-xs text-slate-500">
                No events match your current search or severity filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/50">
                {filteredEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-baseline gap-3 py-2"
                  >
                    <span className="w-16 shrink-0 text-slate-500 tabular-nums">
                      {evt.simTime}
                    </span>
                    <span className="w-16 shrink-0 text-slate-600 tabular-nums">
                      {evt.timestamp}
                    </span>
                    <span
                      className={`w-14 shrink-0 uppercase ${
                        SEVERITY_TEXT[evt.severity]
                      }`}
                    >
                      {evt.severity}
                    </span>
                    <span className="w-36 shrink-0 truncate text-slate-400">
                      {evt.nodeName ?? 'System'}
                    </span>
                    <span className="min-w-0 flex-1 font-sans text-xs text-slate-200">
                      {evt.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

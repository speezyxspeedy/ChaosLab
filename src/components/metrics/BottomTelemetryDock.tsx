import { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Search,
  Terminal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { EventSeverity } from '../../types/simulation';

type DockTab = 'metrics' | 'events';

const SEVERITY_STYLES: Record<EventSeverity, string> = {
  info: 'text-cyan-400',
  warning: 'text-amber-400',
  error: 'text-red-400',
  success: 'text-emerald-400',
};

export function BottomTelemetryDock() {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('metrics');
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | EventSeverity>('all');

  const currentMetrics = useSimulationStore((s) => s.currentMetrics);
  const metricsHistory = useSimulationStore((s) => s.metricsHistory);
  const events = useSimulationStore((s) => s.events);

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
  }, [events, searchQuery, severityFilter]);

  const chartData = useMemo(() => metricsHistory.slice(-45), [metricsHistory]);

  return (
    <section
      aria-label="Live simulated telemetry and event timeline"
      className={`flex shrink-0 flex-col border-t border-slate-800/90 bg-[#0D1219] transition-all duration-200 ${
        collapsed ? 'h-10' : 'h-[232px]'
      }`}
    >
      {/* Dock Header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-800/80 px-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('metrics');
              setCollapsed(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'metrics' && !collapsed
                ? 'bg-[#16202E] text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Live Metrics</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('events');
              setCollapsed(false);
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'events' && !collapsed
                ? 'bg-[#16202E] text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Event Timeline</span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {events.length}
            </span>
          </button>
        </div>

        {/* Inline compact summary even when collapsed */}
        <div className="hidden items-center gap-4 font-mono text-[11px] text-slate-400 tabular-nums md:flex">
          <span>
            RPS <strong className="text-slate-100">{currentMetrics.rps}</strong>
          </span>
          <span>
            Avg <strong className="text-slate-100">{currentMetrics.avgLatencyMs}ms</strong>
          </span>
          <span>
            P95 <strong className="text-slate-100">{currentMetrics.p95LatencyMs}ms</strong>
          </span>
          <span>
            Err{' '}
            <strong
              className={
                currentMetrics.errorRatePct > 5
                  ? 'text-red-400'
                  : currentMetrics.errorRatePct > 1
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }
            >
              {currentMetrics.errorRatePct.toFixed(1)}%
            </strong>
          </span>
          <span>
            Avail{' '}
            <strong className="text-slate-100">
              {currentMetrics.availabilityPct.toFixed(1)}%
            </strong>
          </span>
          <span className="font-sans text-[11px] text-slate-500">
            Simulated metrics
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand telemetry dock' : 'Collapse telemetry dock'}
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          {collapsed ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Body */}
      {!collapsed && activeTab === 'metrics' && (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto px-4 py-3 lg:grid-cols-12">
          {/* 9 Core Simulated Metrics Grid */}
          <div className="grid grid-cols-3 gap-x-4 gap-y-2.5 lg:col-span-5">
            <div>
              <div className="text-[11px] text-slate-500">Requests / sec</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {currentMetrics.rps}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Avg Latency</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {currentMetrics.avgLatencyMs} ms
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">P95 Latency</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums ${
                  currentMetrics.p95LatencyMs > 450
                    ? 'text-amber-400'
                    : 'text-slate-100'
                }`}
              >
                {currentMetrics.p95LatencyMs} ms
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Error Rate</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums ${
                  currentMetrics.errorRatePct > 5
                    ? 'text-red-400'
                    : currentMetrics.errorRatePct > 1
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {currentMetrics.errorRatePct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Successful</div>
              <div className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                {currentMetrics.totalSuccessful.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Failed</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums ${
                  currentMetrics.totalFailed > 0
                    ? 'text-red-400'
                    : 'text-slate-300'
                }`}
              >
                {currentMetrics.totalFailed.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Availability</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {currentMetrics.availabilityPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Active Nodes</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {currentMetrics.activeNodes}/{currentMetrics.totalNodes}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Queue Depth</div>
              <div
                className={`font-mono text-sm font-semibold tabular-nums ${
                  currentMetrics.queueDepth > 25
                    ? 'text-orange-400'
                    : 'text-slate-100'
                }`}
              >
                {currentMetrics.queueDepth}
              </div>
            </div>
          </div>

          {/* Live Charts */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col rounded-md border border-slate-800/80 bg-[#0A0E14] px-3 py-2">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-300">
                  Throughput (RPS) vs Failed
                </span>
                <span className="font-mono text-slate-500">Simulated</span>
              </div>
              <div className="h-[118px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <XAxis dataKey="simTimeLabel" hide />
                    <YAxis width={32} tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F141B',
                        borderColor: '#1E293B',
                        fontSize: '11px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="successfulRps"
                      name="Success RPS"
                      stroke="#06B6D4"
                      fill="#06B6D4"
                      fillOpacity={0.14}
                      strokeWidth={1.5}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="failedRps"
                      name="Failed RPS"
                      stroke="#EF4444"
                      fill="#EF4444"
                      fillOpacity={0.2}
                      strokeWidth={1.5}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col rounded-md border border-slate-800/80 bg-[#0A0E14] px-3 py-2">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-300">
                  Latency (Avg & P95 ms)
                </span>
                <span className="font-mono text-slate-500">Simulated</span>
              </div>
              <div className="h-[118px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <XAxis dataKey="simTimeLabel" hide />
                    <YAxis width={36} tick={{ fill: '#64748B', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0F141B',
                        borderColor: '#1E293B',
                        fontSize: '11px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="p95LatencyMs"
                      name="P95 ms"
                      stroke="#F59E0B"
                      fill="#F59E0B"
                      fillOpacity={0.12}
                      strokeWidth={1.5}
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="avgLatencyMs"
                      name="Avg ms"
                      stroke="#3B82F6"
                      fill="#3B82F6"
                      fillOpacity={0.16}
                      strokeWidth={1.5}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {!collapsed && activeTab === 'events' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 px-4 py-1.5">
            <div className="flex items-center gap-1">
              {(['all', 'info', 'warning', 'error', 'success'] as const).map(
                (sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                      severityFilter === sev
                        ? 'bg-[#182332] text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sev}
                  </button>
                )
              )}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter events or nodes..."
                className="w-52 rounded border border-slate-800 bg-[#090C10] py-1 pr-2 pl-6 text-[11px] text-slate-200 outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Event Stream Rows */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-1.5 font-mono text-[11px]">
            {filteredEvents.length === 0 ? (
              <div className="py-6 text-center font-sans text-xs text-slate-500">
                No simulation events match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/50">
                {filteredEvents.slice(0, 60).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-baseline gap-3 py-1.5 leading-snug"
                  >
                    <span className="w-16 shrink-0 text-slate-500 tabular-nums">
                      {evt.simTime}
                    </span>
                    <span
                      className={`w-14 shrink-0 uppercase ${
                        SEVERITY_STYLES[evt.severity]
                      }`}
                    >
                      {evt.severity}
                    </span>
                    <span className="w-32 shrink-0 truncate text-slate-400">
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
      )}
    </section>
  );
}

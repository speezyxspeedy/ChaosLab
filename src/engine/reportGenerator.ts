import { CHAOS_SCENARIOS } from '../data/templates';
import type {
  ArchitecturalRecommendation,
  ChaosConfig,
  MetricsSnapshot,
  NodeStatus,
  NodeType,
  PropagationStep,
  SimulationEvent,
  SimulationReport,
  SystemNode,
} from '../types/simulation';

export interface NodePeakRecord {
  nodeId: string;
  nodeName: string;
  nodeType: NodeType;
  peakCpuPct: number;
  peakQueueDepth: number;
  peakLatencyMs: number;
  worstStatus: NodeStatus;
  totalDropped: number;
}

const STATUS_RANK: Record<NodeStatus, number> = {
  healthy: 0,
  degraded: 1,
  overloaded: 2,
  failed: 3,
};

export function mergeNodePeak(
  prev: NodePeakRecord | undefined,
  node: SystemNode
): NodePeakRecord {
  const rt = node.data.runtime;
  const prevRank = prev ? STATUS_RANK[prev.worstStatus] : -1;
  const curRank = STATUS_RANK[rt.status];
  return {
    nodeId: node.id,
    nodeName: node.data.label,
    nodeType: node.data.nodeType,
    peakCpuPct: Math.max(prev?.peakCpuPct ?? 0, rt.cpuUtil),
    peakQueueDepth: Math.max(prev?.peakQueueDepth ?? 0, rt.queueDepth),
    peakLatencyMs: Math.max(prev?.peakLatencyMs ?? 0, rt.avgLatencyMs),
    worstStatus: curRank >= prevRank ? rt.status : prev!.worstStatus,
    totalDropped: (prev?.totalDropped ?? 0) + rt.droppedRps,
  };
}

export function generateSimulationReport(params: {
  projectName: string;
  architectureName: string;
  history: MetricsSnapshot[];
  baseline: MetricsSnapshot | null;
  nodes: SystemNode[];
  nodePeaks: Record<string, NodePeakRecord>;
  chaos: ChaosConfig;
  events: SimulationEvent[];
  propagationSteps: PropagationStep[];
}): SimulationReport {
  const {
    projectName,
    architectureName,
    history,
    baseline,
    nodes,
    nodePeaks,
    chaos,
    events,
    propagationSteps,
  } = params;

  const fallbackSnap: MetricsSnapshot = {
    tick: 0,
    simTimeLabel: 'T+00:00s',
    rps: 0,
    avgLatencyMs: 0,
    p95LatencyMs: 0,
    errorRatePct: 0,
    successfulRps: 0,
    failedRps: 0,
    totalSuccessful: 0,
    totalFailed: 0,
    availabilityPct: 100,
    activeNodes: nodes.length,
    totalNodes: nodes.length,
    queueDepth: 0,
    avgCpuPct: 0,
  };

  const base = baseline ?? history[0] ?? fallbackSnap;
  const finalSnap = history[history.length - 1] ?? fallbackSnap;

  // Compute peak degradation across the simulation run
  let peakRps = base.rps;
  let peakAvgLat = base.avgLatencyMs;
  let peakP95Lat = base.p95LatencyMs;
  let peakErrorRate = base.errorRatePct;
  let minAvailability = base.availabilityPct;
  let peakQueue = base.queueDepth;

  for (const snap of history) {
    if (snap.rps > peakRps) peakRps = snap.rps;
    if (snap.avgLatencyMs > peakAvgLat) peakAvgLat = snap.avgLatencyMs;
    if (snap.p95LatencyMs > peakP95Lat) peakP95Lat = snap.p95LatencyMs;
    if (snap.errorRatePct > peakErrorRate) peakErrorRate = snap.errorRatePct;
    if (snap.availabilityPct < minAvailability) minAvailability = snap.availabilityPct;
    if (snap.queueDepth > peakQueue) peakQueue = snap.queueDepth;
  }

  const allPeaks = Object.values(nodePeaks).sort((a, b) => {
    const rankDiff = STATUS_RANK[b.worstStatus] - STATUS_RANK[a.worstStatus];
    if (rankDiff !== 0) return rankDiff;
    return b.peakCpuPct - a.peakCpuPct;
  });

  const affectedComponents = allPeaks.filter(
    (p) => p.worstStatus !== 'healthy' || p.totalDropped > 0 || p.peakQueueDepth > 0
  );

  // Identify bottlenecks from real telemetry
  const bottlenecks: string[] = [];
  for (const comp of allPeaks) {
    if (comp.nodeType === 'client') continue;
    if (comp.worstStatus === 'failed') {
      bottlenecks.push(
        `${comp.nodeName} experienced downtime (${comp.totalDropped.toLocaleString()} simulated dropped requests).`
      );
    } else if (comp.peakQueueDepth >= 20) {
      bottlenecks.push(
        `${comp.nodeName} accumulated a queue backlog of ${comp.peakQueueDepth} requests (peak latency ${comp.peakLatencyMs}ms).`
      );
    } else if (comp.peakCpuPct >= 85) {
      bottlenecks.push(
        `${comp.nodeName} reached ${comp.peakCpuPct}% simulated CPU saturation at peak throughput.`
      );
    }
  }
  if (bottlenecks.length === 0) {
    bottlenecks.push(
      'No critical resource bottlenecks observed under current traffic and fault settings.'
    );
  }

  // Synthesize recovery behavior from real event timeline & final state
  const recoveryEvents = events.filter(
    (e) => e.type === 'node_recovered' || e.type === 'system_stabilized'
  );
  const currentOfflineNodes = nodes.filter(
    (n) => n.data.runtime.status === 'failed'
  );

  let recoveryBehavior = '';
  if (currentOfflineNodes.length > 0) {
    recoveryBehavior = `${currentOfflineNodes
      .map((n) => n.data.label)
      .join(', ')} remained offline at report capture. System availability ended at ${finalSnap.availabilityPct.toFixed(
      1
    )}%. Re-enabling offline nodes allows load redistribution and queue draining.`;
  } else if (recoveryEvents.length > 0 && finalSnap.availabilityPct >= 97) {
    recoveryBehavior = `Observed ${recoveryEvents.length} recovery/stabilization event(s). The system successfully drained backlogs and restored availability to ${finalSnap.availabilityPct.toFixed(
      1
    )}% with ${finalSnap.avgLatencyMs}ms average latency.`;
  } else if (finalSnap.errorRatePct > 5 || finalSnap.queueDepth > 15) {
    recoveryBehavior = `System remained under active stress at report capture (${finalSnap.errorRatePct.toFixed(
      1
    )}% error rate, ${finalSnap.queueDepth} queued requests). Reducing fault load or scaling bottleneck tiers is required for full recovery.`;
  } else {
    recoveryBehavior = `System maintained steady operation throughout the ${history.length}s simulated window with ${finalSnap.availabilityPct.toFixed(
      1
    )}% final availability.`;
  }

  // Synthesize "What Happened" narrative
  const scenarioLabels = chaos.activeScenarios.map(
    (id) => CHAOS_SCENARIOS.find((s) => s.id === id)?.name ?? id
  );
  const faultDesc =
    scenarioLabels.length > 0
      ? `active fault scenario(s): ${scenarioLabels.join(', ')}`
      : chaos.globalLatencyMs > 0 ||
        chaos.packetLossPct > 0 ||
        chaos.failureProbabilityPct > 0 ||
        chaos.dbDelayMultiplier > 1.2 ||
        chaos.trafficIntensity > 1.3
      ? 'custom chaos parameters'
      : 'baseline nominal traffic conditions';

  const latDelta = Math.max(0, peakAvgLat - base.avgLatencyMs);
  const summary = `Simulated ${history.length}s against ${architectureName} under ${faultDesc}. Traffic peaked at ${peakRps} req/s with average latency rising from ${base.avgLatencyMs}ms to ${peakAvgLat}ms (+${latDelta}ms) and P95 reaching ${peakP95Lat}ms. Minimum availability dropped to ${minAvailability.toFixed(
    1
  )}% (peak error rate ${peakErrorRate.toFixed(1)}%), affecting ${
    affectedComponents.length
  } of ${nodes.length} infrastructure components.`;

  // Build targeted architectural recommendations grounded in observed issues
  const recommendations: ArchitecturalRecommendation[] = [];

  const dbIssues = affectedComponents.filter((c) => c.nodeType === 'database');
  const appIssues = affectedComponents.filter((c) => c.nodeType === 'app_server');
  const hasCache = nodes.some((n) => n.data.nodeType === 'cache');
  const hasQueue = nodes.some((n) => n.data.nodeType === 'message_queue');
  const hasCircuitBreakers = nodes.some(
    (n) => n.data.nodeType === 'app_server' && n.data.config.circuitBreaker
  );

  if (propagationSteps.length > 0 || !hasCircuitBreakers) {
    if (propagationSteps.length > 0 || chaos.activeScenarios.includes('cascading_failure')) {
      recommendations.push({
        id: 'rec-cb',
        priority: 'high',
        title: 'Enable Circuit Breakers on Upstream Services',
        rationale:
          'Downstream failures saturated upstream server pools and propagated errors. Enabling circuit breakers isolates failing dependencies and fails fast without exhausting threads.',
        targetComponent: appIssues[0]?.nodeName ?? 'App Servers',
      });
    }
  }

  if (dbIssues.length > 0) {
    recommendations.push({
      id: 'rec-db',
      priority: 'high',
      title: hasCache
        ? 'Add Database Read Replicas & Tune Connection Pooling'
        : 'Introduce an In-Memory Cache Tier Ahead of the Database',
      rationale: `${dbIssues[0].nodeName} experienced peak latency of ${dbIssues[0].peakLatencyMs}ms and queue depth of ${dbIssues[0].peakQueueDepth}. Offloading read queries prevents query queue starvation.`,
      targetComponent: dbIssues[0].nodeName,
    });
  }

  if (appIssues.some((a) => a.peakCpuPct >= 85 || a.worstStatus === 'overloaded')) {
    recommendations.push({
      id: 'rec-autoscale',
      priority: 'high',
      title: 'Horizontally Scale Application Servers Behind Load Balancer',
      rationale: `Compute nodes reached ${Math.max(
        ...appIssues.map((a) => a.peakCpuPct)
      )}% simulated CPU utilization. Adding app server replicas increases headroom for traffic spikes and single-node failover.`,
      targetComponent: 'Application Tier',
    });
  }

  if (!hasQueue && (peakQueue > 30 || chaos.activeScenarios.includes('traffic_spike'))) {
    recommendations.push({
      id: 'rec-mq',
      priority: 'medium',
      title: 'Buffer Burst Workloads with an Asynchronous Message Queue',
      rationale: `System queue depth peaked at ${peakQueue} requests. Decoupling synchronous writes via a durable queue absorbs spikes without immediate HTTP 503 drops.`,
      targetComponent: 'Ingestion Path',
    });
  }

  if (chaos.packetLossPct >= 4 || chaos.globalLatencyMs >= 100) {
    recommendations.push({
      id: 'rec-retry',
      priority: 'medium',
      title: 'Configure Bounded Retries with Exponential Backoff & Strict Timeouts',
      rationale: `Injected network disruption (${chaos.globalLatencyMs}ms latency, ${chaos.packetLossPct}% packet loss) degraded request success. Bounded retries with jitter recover transient drops without causing retry storms.`,
      targetComponent: 'API Gateway & Service Links',
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: 'rec-chaos-test',
      priority: 'low',
      title: 'Run Combined Fault Injection Drills',
      rationale:
        'Current topology handled the simulated workload cleanly. Combine Server Failure with a 2.5x Traffic Spike to verify N+1 failover capacity under peak load.',
      targetComponent: architectureName,
    });
  }

  return {
    id: `rpt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    createdAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    projectName,
    architectureName,
    durationTicks: history.length,
    activeScenarios: [...chaos.activeScenarios],
    summary,
    baselineMetrics: {
      rps: base.rps,
      avgLatencyMs: base.avgLatencyMs,
      p95LatencyMs: base.p95LatencyMs,
      errorRatePct: base.errorRatePct,
      availabilityPct: base.availabilityPct,
      queueDepth: base.queueDepth,
    },
    peakImpactMetrics: {
      rps: peakRps,
      avgLatencyMs: peakAvgLat,
      p95LatencyMs: peakP95Lat,
      errorRatePct: peakErrorRate,
      availabilityPct: minAvailability,
      queueDepth: peakQueue,
    },
    finalMetrics: {
      rps: finalSnap.rps,
      avgLatencyMs: finalSnap.avgLatencyMs,
      p95LatencyMs: finalSnap.p95LatencyMs,
      errorRatePct: finalSnap.errorRatePct,
      availabilityPct: finalSnap.availabilityPct,
      queueDepth: finalSnap.queueDepth,
      totalSuccessful: finalSnap.totalSuccessful,
      totalFailed: finalSnap.totalFailed,
    },
    affectedComponents,
    bottlenecks,
    failurePropagation: [...propagationSteps],
    recoveryBehavior,
    recommendations,
  };
}

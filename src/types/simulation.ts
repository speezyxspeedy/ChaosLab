import type { Edge, Node } from '@xyflow/react';

export type NodeType =
  | 'client'
  | 'api_gateway'
  | 'load_balancer'
  | 'app_server'
  | 'cache'
  | 'database'
  | 'message_queue'
  | 'external_service';

export type NodeStatus = 'healthy' | 'degraded' | 'overloaded' | 'failed';
export type EdgeStatus = 'idle' | 'healthy' | 'slow' | 'congested' | 'failed';
export type EdgeProtocol = 'HTTPS' | 'gRPC' | 'TCP' | 'AMQP';

export type ChaosScenarioId =
  | 'traffic_spike'
  | 'server_failure'
  | 'network_latency'
  | 'packet_loss'
  | 'db_bottleneck'
  | 'cascading_failure';

export type SimulationRunState = 'idle' | 'running' | 'paused';

export type NavPage =
  | 'overview'
  | 'designer'
  | 'simulation'
  | 'observability'
  | 'reports'
  | 'experiments';

export interface NodeConfig {
  /** Max requests/sec node can process comfortably before queueing/overloading */
  capacityRps: number;
  /** Base processing latency in milliseconds under zero load */
  baseLatencyMs: number;
  /** Maximum queue size before requests are dropped (503 / timeout) */
  maxQueue: number;
  /** Cache hit ratio (0 to 0.95) — applicable to cache nodes */
  cacheHitRate?: number;
  /** Whether node has circuit breaker protection against downstream failures */
  circuitBreaker?: boolean;
  /** Request timeout threshold in ms */
  timeoutMs: number;
  /** Base traffic generated per second — applicable to client nodes */
  baseRps?: number;
  /** Whether user manually disabled this node */
  manualOffline: boolean;
}

export interface NodeRuntime {
  status: NodeStatus;
  incomingRps: number;
  processedRps: number;
  droppedRps: number;
  errorRps: number;
  cpuUtil: number;
  memoryUtil: number;
  queueDepth: number;
  avgLatencyMs: number;
  downstreamErrorRate: number;
  chaosFailed: boolean;
  cascadeAffected: boolean;
  recoveryTicksRemaining: number;
  consecutiveOverloadTicks: number;
}

export interface SystemNodeData extends Record<string, unknown> {
  label: string;
  nodeType: NodeType;
  region?: string;
  config: NodeConfig;
  runtime: NodeRuntime;
}

export type SystemNode = Node<SystemNodeData, 'systemNode'>;

export interface SystemEdgeData extends Record<string, unknown> {
  protocol: EdgeProtocol;
  latencyMs: number;
  packetLossPct: number;
  bandwidthRps: number;
  /** Runtime simulated telemetry */
  activeRps: number;
  droppedRps: number;
  effectiveLatencyMs: number;
  status: EdgeStatus;
}

export type SystemEdge = Edge<SystemEdgeData, 'animatedTraffic'>;

export interface ChaosConfig {
  /** Multiplier on incoming client RPS (0.2x to 5.0x) */
  trafficIntensity: number;
  /** Additional global network latency injected onto all edges (0 to 800ms) */
  globalLatencyMs: number;
  /** Global packet loss percentage injected onto all edges (0 to 50%) */
  packetLossPct: number;
  /** Random transient failure probability per tick (0 to 40%) */
  failureProbabilityPct: number;
  /** Multiplier on database query latency (1.0x to 12.0x) */
  dbDelayMultiplier: number;
  /** Whether downstream failures can propagate upstream into cascading failures */
  cascadingEnabled: boolean;
  /** Active scenario presets (multiple can be combined) */
  activeScenarios: ChaosScenarioId[];
  /** Deterministic PRNG seed */
  seed: number;
}

export interface MetricsSnapshot {
  tick: number;
  simTimeLabel: string;
  rps: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  errorRatePct: number;
  successfulRps: number;
  failedRps: number;
  totalSuccessful: number;
  totalFailed: number;
  availabilityPct: number;
  activeNodes: number;
  totalNodes: number;
  queueDepth: number;
  avgCpuPct: number;
}

export type EventSeverity = 'info' | 'warning' | 'error' | 'success';

export type EventType =
  | 'node_started'
  | 'request_received'
  | 'request_routed'
  | 'latency_increased'
  | 'server_overloaded'
  | 'connection_failed'
  | 'request_timed_out'
  | 'node_recovered'
  | 'system_stabilized'
  | 'cascading_failure'
  | 'scenario_triggered';

export interface SimulationEvent {
  id: string;
  tick: number;
  timestamp: string;
  simTime: string;
  severity: EventSeverity;
  type: EventType;
  nodeId?: string;
  nodeName?: string;
  message: string;
  details?: string;
}

export interface PropagationStep {
  tick: number;
  simTime: string;
  sourceNodeName: string;
  targetNodeName: string;
  reason: string;
}

export interface ArchitecturalRecommendation {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  rationale: string;
  targetComponent?: string;
}

export interface SimulationReport {
  id: string;
  createdAt: string;
  projectName: string;
  architectureName: string;
  durationTicks: number;
  activeScenarios: ChaosScenarioId[];
  summary: string;
  baselineMetrics: {
    rps: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    errorRatePct: number;
    availabilityPct: number;
    queueDepth: number;
  };
  peakImpactMetrics: {
    rps: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    errorRatePct: number;
    availabilityPct: number;
    queueDepth: number;
  };
  finalMetrics: {
    rps: number;
    avgLatencyMs: number;
    p95LatencyMs: number;
    errorRatePct: number;
    availabilityPct: number;
    queueDepth: number;
    totalSuccessful: number;
    totalFailed: number;
  };
  affectedComponents: Array<{
    nodeId: string;
    nodeName: string;
    nodeType: NodeType;
    peakCpuPct: number;
    peakQueueDepth: number;
    peakLatencyMs: number;
    worstStatus: NodeStatus;
    totalDropped: number;
  }>;
  bottlenecks: string[];
  failurePropagation: PropagationStep[];
  recoveryBehavior: string;
  recommendations: ArchitecturalRecommendation[];
}

export interface SavedExperiment {
  id: string;
  name: string;
  description: string;
  savedAt: string;
  architectureId: string;
  architectureName: string;
  nodes: SystemNode[];
  edges: SystemEdge[];
  chaosConfig: ChaosConfig;
  lastReport?: SimulationReport;
}

export interface ArchitectureTemplate {
  id: string;
  name: string;
  shortName: string;
  description: string;
  category: string;
  nodes: SystemNode[];
  edges: SystemEdge[];
}

export interface TopologyValidationIssue {
  id: string;
  severity: 'warning' | 'error';
  message: string;
  nodeId?: string;
}

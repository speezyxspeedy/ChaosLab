import type {
  ChaosConfig,
  EdgeStatus,
  MetricsSnapshot,
  NodeStatus,
  PropagationStep,
  SimulationEvent,
  SystemEdge,
  SystemNode,
  TopologyValidationIssue,
} from '../types/simulation';

/** Deterministic Mulberry32 PRNG */
export function nextRandom(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function formatSimTime(tick: number): string {
  const mins = Math.floor(tick / 60);
  const secs = tick % 60;
  return `T+${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}s`;
}

export function formatWallTimestamp(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

export function validateTopology(
  nodes: SystemNode[],
  edges: SystemEdge[]
): TopologyValidationIssue[] {
  const issues: TopologyValidationIssue[] = [];
  if (nodes.length === 0) {
    issues.push({
      id: 'empty-topology',
      severity: 'error',
      message: 'Workspace has no nodes. Add a Client Traffic node and downstream services.',
    });
    return issues;
  }

  const clients = nodes.filter((n) => n.data.nodeType === 'client');
  if (clients.length === 0) {
    issues.push({
      id: 'missing-client',
      severity: 'error',
      message: 'No Client Traffic source found. Add a Client node to generate simulated requests.',
    });
  }

  const connectedNodeIds = new Set<string>();
  for (const edge of edges) {
    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);
    if (edge.source === edge.target) {
      issues.push({
        id: `self-loop-${edge.id}`,
        severity: 'warning',
        message: 'Self-referencing network connection detected; traffic loops are ignored.',
        nodeId: edge.source,
      });
    }
  }

  for (const node of nodes) {
    if (nodes.length > 1 && !connectedNodeIds.has(node.id)) {
      issues.push({
        id: `orphan-${node.id}`,
        severity: 'warning',
        message: `${node.data.label} is disconnected from the network topology.`,
        nodeId: node.id,
      });
    }
    if (node.data.nodeType === 'load_balancer') {
      const outs = edges.filter((e) => e.source === node.id);
      if (outs.length === 0) {
        issues.push({
          id: `lb-no-target-${node.id}`,
          severity: 'warning',
          message: `${node.data.label} has no downstream server targets connected.`,
          nodeId: node.id,
        });
      }
    }
  }

  return issues;
}

export interface StepInput {
  nodes: SystemNode[];
  edges: SystemEdge[];
  chaos: ChaosConfig;
  tick: number;
  rngState: number;
  totalSuccessful: number;
  totalFailed: number;
  previousStabilized: boolean;
}

export interface StepOutput {
  nodes: SystemNode[];
  edges: SystemEdge[];
  metrics: MetricsSnapshot;
  events: SimulationEvent[];
  propagationSteps: PropagationStep[];
  rngState: number;
  stabilized: boolean;
}

export function stepSimulation(input: StepInput): StepOutput {
  const { nodes, edges, chaos, tick } = input;
  let rngState = input.rngState;
  const rand = (): number => {
    const res = nextRandom(rngState);
    rngState = res.nextState;
    return res.value;
  };

  const simTime = formatSimTime(tick);
  const wallTime = formatWallTimestamp();
  const events: SimulationEvent[] = [];
  const propagationSteps: PropagationStep[] = [];
  let evtCounter = 0;

  const emitEvent = (
    severity: SimulationEvent['severity'],
    type: SimulationEvent['type'],
    message: string,
    nodeId?: string,
    nodeName?: string,
    details?: string
  ) => {
    evtCounter += 1;
    events.push({
      id: `evt-${tick}-${evtCounter}-${Math.floor(rand() * 10000)}`,
      tick,
      timestamp: wallTime,
      simTime,
      severity,
      type,
      nodeId,
      nodeName,
      message,
      details,
    });
  };

  // Clone node data safely for immutable update
  const nodeMap = new Map<string, SystemNode>();
  const prevStatusMap = new Map<string, NodeStatus>();

  for (const n of nodes) {
    prevStatusMap.set(n.id, n.data.runtime.status);
    nodeMap.set(n.id, {
      ...n,
      data: {
        ...n.data,
        config: { ...n.data.config },
        runtime: { ...n.data.runtime },
      },
    });
  }

  const outEdgesMap = new Map<string, SystemEdge[]>();
  const inEdgesMap = new Map<string, SystemEdge[]>();
  for (const e of edges) {
    if (e.source === e.target) continue;
    if (!outEdgesMap.has(e.source)) outEdgesMap.set(e.source, []);
    outEdgesMap.get(e.source)!.push(e);
    if (!inEdgesMap.has(e.target)) inEdgesMap.set(e.target, []);
    inEdgesMap.get(e.target)!.push(e);
  }

  // Dynamic traffic spike ramp if Traffic Spike scenario is active
  let effectiveTrafficMultiplier = chaos.trafficIntensity;
  if (chaos.activeScenarios.includes('traffic_spike')) {
    const rampProgress = Math.min(1, (tick % 45) / 14);
    const spikeBoost = 1 + rampProgress * 2.1;
    effectiveTrafficMultiplier = Math.max(chaos.trafficIntensity, spikeBoost);
  }

  // Step 1: Update fault / recovery states on nodes
  for (const node of nodeMap.values()) {
    const { config, runtime, nodeType, label } = node.data;

    if (config.manualOffline) {
      if (prevStatusMap.get(node.id) !== 'failed') {
        emitEvent(
          'error',
          'connection_failed',
          `${label} disabled manually; incoming connections refused.`,
          node.id,
          label
        );
      }
      runtime.chaosFailed = false;
      runtime.cascadeAffected = false;
      runtime.status = 'failed';
      continue;
    }

    // Handle recovery countdown for transient chaos failures
    if (runtime.chaosFailed) {
      runtime.recoveryTicksRemaining -= 1;
      if (runtime.recoveryTicksRemaining <= 0) {
        runtime.chaosFailed = false;
        runtime.cascadeAffected = false;
        runtime.queueDepth = Math.floor(runtime.queueDepth * 0.25);
        emitEvent(
          'success',
          'node_recovered',
          `${label} recovered and rejoined active service pool.`,
          node.id,
          label
        );
      }
    } else if (
      nodeType !== 'client' &&
      chaos.failureProbabilityPct > 0 &&
      tick > 1
    ) {
      // Scale probability gently per tick so 10% feels meaningful without instantly killing everything
      const perTickProb = (chaos.failureProbabilityPct / 100) * 0.08;
      if (rand() < perTickProb) {
        runtime.chaosFailed = true;
        runtime.recoveryTicksRemaining = 5 + Math.floor(rand() * 6);
        emitEvent(
          'error',
          'connection_failed',
          `${label} suffered a simulated fault (${runtime.recoveryTicksRemaining}s estimated recovery).`,
          node.id,
          label
        );
      }
    }

    // Cascading failure trigger: if cascading scenario active and no node failed yet around tick 3, stress deepest external/db service
    if (
      chaos.activeScenarios.includes('cascading_failure') &&
      tick === 3 &&
      (nodeType === 'external_service' || nodeType === 'database')
    ) {
      const hasExternal = Array.from(nodeMap.values()).some(
        (n) => n.data.nodeType === 'external_service'
      );
      if (
        (hasExternal && nodeType === 'external_service') ||
        (!hasExternal && nodeType === 'database')
      ) {
        runtime.chaosFailed = true;
        runtime.recoveryTicksRemaining = 14;
        emitEvent(
          'error',
          'cascading_failure',
          `Downstream fault injected on ${label}; error wave beginning to propagate upstream.`,
          node.id,
          label
        );
      }
    }
  }

  // Step 2: Topological ordering (Kahn's algorithm with fallback for cycles)
  const inDegree = new Map<string, number>();
  for (const id of nodeMap.keys()) inDegree.set(id, 0);
  for (const e of edges) {
    if (e.source !== e.target && inDegree.has(e.target)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const topoOrder: string[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    topoOrder.push(id);
    for (const edge of outEdgesMap.get(id) ?? []) {
      const nextDeg = (inDegree.get(edge.target) ?? 1) - 1;
      inDegree.set(edge.target, nextDeg);
      if (nextDeg <= 0 && !visited.has(edge.target)) {
        queue.push(edge.target);
      }
    }
  }
  // Append any remaining nodes in cycles
  for (const id of nodeMap.keys()) {
    if (!visited.has(id)) topoOrder.push(id);
  }

  // Tracking maps per tick
  const incomingRpsMap = new Map<string, number>();
  const edgeRuntimeMap = new Map<
    string,
    {
      activeRps: number;
      droppedRps: number;
      effectiveLatencyMs: number;
      status: EdgeStatus;
    }
  >();

  for (const e of edges) {
    edgeRuntimeMap.set(e.id, {
      activeRps: 0,
      droppedRps: 0,
      effectiveLatencyMs: e.data?.latencyMs ?? 8,
      status: 'idle',
    });
  }

  // Initialize Client Traffic sources
  let totalRootIncomingRps = 0;
  for (const node of nodeMap.values()) {
    if (node.data.nodeType === 'client' && !node.data.config.manualOffline) {
      const base = node.data.config.baseRps ?? 180;
      const jitter = 0.94 + rand() * 0.12;
      const generated = Math.round(base * effectiveTrafficMultiplier * jitter);
      incomingRpsMap.set(node.id, generated);
      totalRootIncomingRps += generated;
      if (tick === 1) {
        emitEvent(
          'info',
          'node_started',
          `${node.data.label} started generating ~${generated} req/s simulated traffic.`,
          node.id,
          node.data.label
        );
      } else if (tick % 6 === 0) {
        emitEvent(
          'info',
          'request_received',
          `${node.data.label} dispatched ${generated} req/s into entry tier.`,
          node.id,
          node.data.label
        );
      }
    }
  }

  // Step 3: Forward traffic pass (compute load, queueing, capacity drops, and edge routing)
  const nodeSelfDroppedMap = new Map<string, number>();
  const nodeSelfLatencyMap = new Map<string, number>();

  for (const nodeId of topoOrder) {
    const node = nodeMap.get(nodeId)!;
    const { config, runtime, nodeType, label } = node.data;
    const incoming = Math.round(incomingRpsMap.get(nodeId) ?? 0);
    runtime.incomingRps = incoming;

    const isOffline = config.manualOffline || runtime.chaosFailed;
    if (isOffline) {
      runtime.processedRps = 0;
      runtime.droppedRps = incoming;
      runtime.errorRps = incoming;
      runtime.cpuUtil = 0;
      runtime.memoryUtil = 0;
      runtime.queueDepth = 0;
      runtime.avgLatencyMs = 0;
      runtime.status = 'failed';
      nodeSelfDroppedMap.set(nodeId, incoming);
      nodeSelfLatencyMap.set(nodeId, config.timeoutMs);
      continue;
    }

    // Effective capacity (DB bottleneck shrinks effective throughput and multiplies latency)
    let effectiveCapacity = Math.max(10, config.capacityRps);
    let effectiveBaseLatency = config.baseLatencyMs;
    if (nodeType === 'database') {
      const dbMult = Math.max(1, chaos.dbDelayMultiplier);
      effectiveBaseLatency = config.baseLatencyMs * dbMult;
      effectiveCapacity = Math.max(
        18,
        Math.round(config.capacityRps / (1 + (dbMult - 1) * 0.36))
      );
    }

    // Cascading failure penalty from previous tick's downstream errors
    if (
      (chaos.cascadingEnabled || chaos.activeScenarios.includes('cascading_failure')) &&
      runtime.downstreamErrorRate > 0.32 &&
      !config.circuitBreaker &&
      nodeType !== 'client'
    ) {
      // Exhausted thread pool / connection retries slash effective capacity
      const stressFactor = Math.min(0.75, runtime.downstreamErrorRate * 0.85);
      effectiveCapacity = Math.max(12, Math.round(effectiveCapacity * (1 - stressFactor)));
      runtime.cascadeAffected = true;
    } else {
      runtime.cascadeAffected = false;
    }

    // Queue dynamics: total demand = incoming + carried-over queue
    const totalDemand = incoming + runtime.queueDepth;
    let processed = 0;
    let newQueue = 0;
    let dropped = 0;

    if (totalDemand <= effectiveCapacity) {
      processed = totalDemand;
      newQueue = 0;
    } else {
      processed = effectiveCapacity;
      const excess = totalDemand - effectiveCapacity;
      if (excess <= config.maxQueue) {
        newQueue = excess;
      } else {
        newQueue = config.maxQueue;
        dropped = excess - config.maxQueue;
      }
    }

    const utilization = effectiveCapacity > 0 ? incoming / effectiveCapacity : 0;
    const queuePressure = config.maxQueue > 0 ? newQueue / config.maxQueue : 0;

    // CPU & Memory calculations grounded in utilization and queue memory
    const cpu =
      nodeType === 'client'
        ? Math.min(45, 10 + Math.round(incoming / 35))
        : Math.min(
            100,
            Math.round(
              10 + utilization * 72 + queuePressure * 24 + (rand() * 4 - 2)
            )
          );
    const mem =
      nodeType === 'client'
        ? 18
        : Math.min(
            99,
            Math.round(
              22 + utilization * 38 + queuePressure * 36 + (rand() * 3 - 1.5)
            )
          );

    // M/M/1-inspired queueing latency curve
    const queueingDelay =
      newQueue > 0
        ? Math.round((newQueue / Math.max(15, effectiveCapacity)) * 380)
        : utilization > 0.75
        ? Math.round((utilization - 0.75) * 140)
        : 0;
    const selfLatency = Math.round(
      effectiveBaseLatency + queueingDelay + (rand() * 4)
    );

    // Timeout drops if latency exceeds node timeout
    let timeoutDrops = 0;
    if (selfLatency > config.timeoutMs && processed > 0) {
      const timeoutRatio = Math.min(0.65, (selfLatency - config.timeoutMs) / config.timeoutMs);
      timeoutDrops = Math.round(processed * timeoutRatio);
      processed -= timeoutDrops;
      dropped += timeoutDrops;
    }

    runtime.processedRps = processed;
    runtime.queueDepth = newQueue;
    runtime.droppedRps = dropped;
    runtime.cpuUtil = Math.max(0, cpu);
    runtime.memoryUtil = Math.max(0, mem);
    nodeSelfDroppedMap.set(nodeId, dropped);
    nodeSelfLatencyMap.set(nodeId, selfLatency);

    // Route processed traffic to outgoing edges
    const outEdges = outEdgesMap.get(nodeId) ?? [];
    if (outEdges.length === 0 || processed <= 0) continue;

    // Determine routing strategy based on node type
    if (nodeType === 'load_balancer' || nodeType === 'api_gateway' || nodeType === 'message_queue') {
      // Split load across healthy targets (Load Balancer & Gateway failover!)
      const healthyEdges = outEdges.filter((e) => {
        const target = nodeMap.get(e.target);
        return target && !target.data.config.manualOffline && !target.data.runtime.chaosFailed;
      });
      const activeTargetEdges = healthyEdges.length > 0 ? healthyEdges : outEdges;
      const share = processed / activeTargetEdges.length;

      for (const edge of outEdges) {
        const isTargeted = activeTargetEdges.includes(edge);
        const targetNode = nodeMap.get(edge.target);
        const targetOffline =
          !targetNode ||
          targetNode.data.config.manualOffline ||
          targetNode.data.runtime.chaosFailed;

        const sentRps = isTargeted ? share : 0;
        const linkLossPct = Math.min(
          95,
          (edge.data?.packetLossPct ?? 0) + chaos.packetLossPct
        );
        const effectiveLatency = Math.round(
          (edge.data?.latencyMs ?? 8) + chaos.globalLatencyMs
        );
        const packetDrops = Math.round(sentRps * (linkLossPct / 100));
        const delivered = Math.max(0, sentRps - packetDrops);

        let edgeStatus: EdgeStatus = 'idle';
        if (targetOffline && sentRps > 0) {
          edgeStatus = 'failed';
        } else if (sentRps > 0) {
          if (linkLossPct >= 8 || effectiveLatency >= 220) edgeStatus = 'congested';
          else if (effectiveLatency >= 65 || linkLossPct >= 3) edgeStatus = 'slow';
          else edgeStatus = 'healthy';
        } else if (targetOffline) {
          edgeStatus = 'failed';
        }

        edgeRuntimeMap.set(edge.id, {
          activeRps: Math.round(sentRps),
          droppedRps: targetOffline ? Math.round(sentRps) : packetDrops,
          effectiveLatencyMs: effectiveLatency,
          status: edgeStatus,
        });

        if (delivered > 0) {
          incomingRpsMap.set(
            edge.target,
            (incomingRpsMap.get(edge.target) ?? 0) + delivered
          );
        }
      }

      if (
        nodeType === 'load_balancer' &&
        healthyEdges.length > 0 &&
        healthyEdges.length < outEdges.length &&
        tick % 5 === 1
      ) {
        emitEvent(
          'info',
          'request_routed',
          `${label} redistributed ${Math.round(processed)} req/s across ${healthyEdges.length}/${outEdges.length} healthy servers.`,
          nodeId,
          label
        );
      }
    } else if (nodeType === 'app_server') {
      // App servers fan out to Cache, Database, Message Queue, External Services
      // If a healthy Cache is connected, DB gets only (1 - hitRate) cache-miss reads + writes!
      const cacheEdges = outEdges.filter(
        (e) => nodeMap.get(e.target)?.data.nodeType === 'cache'
      );
      let effectiveCacheHitRate = 0;
      for (const ce of cacheEdges) {
        const cNode = nodeMap.get(ce.target);
        if (cNode && !cNode.data.config.manualOffline && !cNode.data.runtime.chaosFailed) {
          effectiveCacheHitRate = Math.max(
            effectiveCacheHitRate,
            cNode.data.config.cacheHitRate ?? 0.7
          );
        }
      }

      for (const edge of outEdges) {
        const targetNode = nodeMap.get(edge.target);
        const targetType = targetNode?.data.nodeType;
        const targetOffline =
          !targetNode ||
          targetNode.data.config.manualOffline ||
          targetNode.data.runtime.chaosFailed;

        // Calculate realistic fan-out multiplier
        let callRatio = 1.0;
        if (targetType === 'cache') {
          callRatio = 0.95; // nearly every request checks cache
        } else if (targetType === 'database') {
          // Cache absorbs reads; if cache is offline, 100% cache miss hits DB!
          callRatio = cacheEdges.length > 0 ? Math.max(0.28, 1 - effectiveCacheHitRate + 0.15) : 0.85;
        } else if (targetType === 'external_service') {
          callRatio = 0.45; // checkout/payment subset of requests
        } else if (targetType === 'message_queue') {
          callRatio = 0.9;
        }

        const sentRps = processed * callRatio;
        const linkLossPct = Math.min(
          95,
          (edge.data?.packetLossPct ?? 0) + chaos.packetLossPct
        );
        const effectiveLatency = Math.round(
          (edge.data?.latencyMs ?? 8) + chaos.globalLatencyMs
        );
        const packetDrops = Math.round(sentRps * (linkLossPct / 100));
        const delivered = Math.max(0, sentRps - packetDrops);

        let edgeStatus: EdgeStatus = 'idle';
        if (targetOffline) edgeStatus = 'failed';
        else if (sentRps > 0) {
          if (linkLossPct >= 8 || effectiveLatency >= 220) edgeStatus = 'congested';
          else if (effectiveLatency >= 65 || linkLossPct >= 3) edgeStatus = 'slow';
          else edgeStatus = 'healthy';
        }

        edgeRuntimeMap.set(edge.id, {
          activeRps: Math.round(sentRps),
          droppedRps: targetOffline ? Math.round(sentRps) : packetDrops,
          effectiveLatencyMs: effectiveLatency,
          status: edgeStatus,
        });

        if (delivered > 0) {
          incomingRpsMap.set(
            edge.target,
            (incomingRpsMap.get(edge.target) ?? 0) + delivered
          );
        }
      }
    } else {
      // Client, Database (replication to read replicas), etc.
      const isPrimaryToReplicas =
        nodeType === 'database' &&
        outEdges.every((e) => nodeMap.get(e.target)?.data.nodeType === 'database');
      const factor = isPrimaryToReplicas ? 0.55 : 1 / outEdges.length;

      for (const edge of outEdges) {
        const targetNode = nodeMap.get(edge.target);
        const targetOffline =
          !targetNode ||
          targetNode.data.config.manualOffline ||
          targetNode.data.runtime.chaosFailed;

        const sentRps = processed * factor;
        const linkLossPct = Math.min(
          95,
          (edge.data?.packetLossPct ?? 0) + chaos.packetLossPct
        );
        const effectiveLatency = Math.round(
          (edge.data?.latencyMs ?? 8) + chaos.globalLatencyMs
        );
        const packetDrops = Math.round(sentRps * (linkLossPct / 100));
        const delivered = Math.max(0, sentRps - packetDrops);

        let edgeStatus: EdgeStatus = 'idle';
        if (targetOffline) edgeStatus = 'failed';
        else if (sentRps > 0) {
          if (linkLossPct >= 8 || effectiveLatency >= 220) edgeStatus = 'congested';
          else if (effectiveLatency >= 65 || linkLossPct >= 3) edgeStatus = 'slow';
          else edgeStatus = 'healthy';
        }

        edgeRuntimeMap.set(edge.id, {
          activeRps: Math.round(sentRps),
          droppedRps: targetOffline ? Math.round(sentRps) : packetDrops,
          effectiveLatencyMs: effectiveLatency,
          status: edgeStatus,
        });

        if (delivered > 0) {
          incomingRpsMap.set(
            edge.target,
            (incomingRpsMap.get(edge.target) ?? 0) + delivered
          );
        }
      }
    }
  }

  // Step 4: Reverse pass (aggregate end-to-end latencies & downstream error propagation)
  const nodeEndToEndLatency = new Map<string, number>();
  const nodeEffectiveErrorRate = new Map<string, number>();

  for (let i = topoOrder.length - 1; i >= 0; i--) {
    const nodeId = topoOrder[i];
    const node = nodeMap.get(nodeId)!;
    const { config, runtime, nodeType, label } = node.data;

    if (config.manualOffline || runtime.chaosFailed) {
      nodeEndToEndLatency.set(nodeId, config.timeoutMs);
      nodeEffectiveErrorRate.set(nodeId, 1.0);
      runtime.downstreamErrorRate = 1.0;
      continue;
    }

    const selfLat = nodeSelfLatencyMap.get(nodeId) ?? config.baseLatencyMs;
    const selfDropped = nodeSelfDroppedMap.get(nodeId) ?? 0;
    const selfErrRate =
      runtime.incomingRps > 0 ? Math.min(1, selfDropped / runtime.incomingRps) : 0;

    const outEdges = outEdgesMap.get(nodeId) ?? [];
    let downstreamLat = 0;
    let downstreamErr = 0;

    if (outEdges.length > 0) {
      let totalActiveEdgeRps = 0;
      let weightedLat = 0;
      let weightedErr = 0;
      let criticalDependencyFailed = false;

      for (const edge of outEdges) {
        const er = edgeRuntimeMap.get(edge.id);
        const targetNode = nodeMap.get(edge.target);
        if (!er || !targetNode) continue;

        const rps = er.activeRps;
        if (rps <= 0 && targetNode.data.nodeType !== 'database') continue;

        const weight = Math.max(1, rps);
        const edgeLossRatio = rps > 0 ? Math.min(1, er.droppedRps / rps) : 0;
        const targetErr = nodeEffectiveErrorRate.get(edge.target) ?? 0;
        const targetLat = nodeEndToEndLatency.get(edge.target) ?? 0;

        // If cache fails, app server still falls back to DB (so cache failure adds latency/DB pressure rather than 100% hard error)
        const isCacheFallback =
          nodeType === 'app_server' && targetNode.data.nodeType === 'cache';
        const effectiveTargetErr = isCacheFallback ? targetErr * 0.12 : targetErr;

        const combinedHopErr = 1 - (1 - edgeLossRatio) * (1 - effectiveTargetErr);
        weightedErr += combinedHopErr * weight;
        weightedLat += (er.effectiveLatencyMs + targetLat) * weight;
        totalActiveEdgeRps += weight;

        if (
          !isCacheFallback &&
          targetErr > 0.65 &&
          (targetNode.data.nodeType === 'database' ||
            targetNode.data.nodeType === 'external_service' ||
            targetNode.data.nodeType === 'app_server')
        ) {
          criticalDependencyFailed = true;
        }
      }

      if (totalActiveEdgeRps > 0) {
        downstreamLat = Math.round(weightedLat / totalActiveEdgeRps);
        downstreamErr = Math.min(1, weightedErr / totalActiveEdgeRps);
      }

      // Propagate cascading failure record
      if (
        (chaos.cascadingEnabled || chaos.activeScenarios.includes('cascading_failure')) &&
        criticalDependencyFailed &&
        downstreamErr > 0.35 &&
        !config.circuitBreaker &&
        nodeType !== 'client'
      ) {
        // Trigger cascade failure on upstream node if sustained
        runtime.cascadeAffected = true;
        const failingEdge = outEdges.find(
          (e) => (nodeEffectiveErrorRate.get(e.target) ?? 0) > 0.55
        );
        if (failingEdge) {
          const depNode = nodeMap.get(failingEdge.target);
          if (depNode && prevStatusMap.get(nodeId) === 'healthy') {
            propagationSteps.push({
              tick,
              simTime,
              sourceNodeName: depNode.data.label,
              targetNodeName: label,
              reason: `Downstream error rate (${Math.round(downstreamErr * 100)}%) saturated ${label} thread pool.`,
            });
            emitEvent(
              'error',
              'cascading_failure',
              `Failure propagated from ${depNode.data.label} -> ${label} (no circuit breaker).`,
              nodeId,
              label
            );
          }
        }
      }
    }

    const totalLat = selfLat + downstreamLat;
    const totalErrRate = Math.min(1, 1 - (1 - selfErrRate) * (1 - downstreamErr));

    // Check upstream timeout
    let finalErrRate = totalErrRate;
    if (totalLat > config.timeoutMs && nodeType !== 'client') {
      const timeoutPenalty = Math.min(0.5, (totalLat - config.timeoutMs) / (config.timeoutMs * 1.4));
      finalErrRate = Math.min(1, finalErrRate + timeoutPenalty);
      if (tick % 4 === 0) {
        emitEvent(
          'warning',
          'request_timed_out',
          `${label} response exceeded ${config.timeoutMs}ms timeout (${totalLat}ms).`,
          nodeId,
          label
        );
      }
    }

    nodeEndToEndLatency.set(nodeId, totalLat);
    nodeEffectiveErrorRate.set(nodeId, finalErrRate);

    runtime.downstreamErrorRate = downstreamErr;
    runtime.avgLatencyMs = selfLat;
    runtime.errorRps = Math.round(runtime.incomingRps * finalErrRate);

    // Determine health status
    const prevStatus = prevStatusMap.get(nodeId) ?? 'healthy';
    let nextStatus: NodeStatus = 'healthy';

    if (
      runtime.cascadeAffected &&
      finalErrRate > 0.6 &&
      runtime.cpuUtil >= 85 &&
      !config.circuitBreaker
    ) {
      // Node collapses under cascade
      nextStatus = 'overloaded';
      runtime.consecutiveOverloadTicks += 1;
      if (runtime.consecutiveOverloadTicks >= 3 && nodeType === 'app_server') {
        runtime.chaosFailed = true;
        runtime.recoveryTicksRemaining = 8;
        nextStatus = 'failed';
        emitEvent(
          'error',
          'cascading_failure',
          `${label} crashed after sustained cascading overload.`,
          nodeId,
          label
        );
      }
    } else if (
      runtime.cpuUtil >= 88 ||
      runtime.queueDepth > config.maxQueue * 0.55 ||
      selfDropped > 5
    ) {
      nextStatus = 'overloaded';
      runtime.consecutiveOverloadTicks += 1;
      if (prevStatus !== 'overloaded' && prevStatus !== 'failed') {
        emitEvent(
          'warning',
          'server_overloaded',
          `${label} overloaded (CPU ${runtime.cpuUtil}%, queue depth ${runtime.queueDepth}).`,
          nodeId,
          label
        );
      }
    } else if (
      runtime.cpuUtil >= 72 ||
      finalErrRate >= 0.08 ||
      selfLat > config.baseLatencyMs * 2.6 ||
      runtime.cascadeAffected
    ) {
      nextStatus = 'degraded';
      runtime.consecutiveOverloadTicks = 0;
      if (prevStatus === 'healthy' && selfLat > config.baseLatencyMs * 2.6) {
        emitEvent(
          'warning',
          'latency_increased',
          `${label} latency elevated to ${selfLat}ms (baseline ${config.baseLatencyMs}ms).`,
          nodeId,
          label
        );
      }
    } else {
      nextStatus = 'healthy';
      runtime.consecutiveOverloadTicks = 0;
      if (prevStatus === 'overloaded' || prevStatus === 'failed') {
        emitEvent(
          'success',
          'node_recovered',
          `${label} stabilized and returned to nominal health.`,
          nodeId,
          label
        );
      }
    }

    runtime.status = nextStatus;
  }

  // Step 5: Compute global end-to-end metrics directly from Client nodes
  const clientNodes = Array.from(nodeMap.values()).filter(
    (n) => n.data.nodeType === 'client' && !n.data.config.manualOffline
  );

  let tickRps = 0;
  let tickFailedRps = 0;
  let weightedLatencySum = 0;
  let maxPathLatency = 0;

  for (const cn of clientNodes) {
    const rps = cn.data.runtime.incomingRps;
    const errRate = nodeEffectiveErrorRate.get(cn.id) ?? 0;
    const lat = nodeEndToEndLatency.get(cn.id) ?? 0;
    const failed = Math.round(rps * errRate);

    tickRps += rps;
    tickFailedRps += failed;
    weightedLatencySum += lat * rps;
    maxPathLatency = Math.max(maxPathLatency, lat);
  }

  const tickSuccessfulRps = Math.max(0, tickRps - tickFailedRps);
  const avgLatencyMs =
    tickRps > 0 ? Math.round(weightedLatencySum / tickRps) : 0;

  // Compute P95 latency from queueing & tail variance across active nodes
  const allNodes = Array.from(nodeMap.values());
  const nonClientNodes = allNodes.filter((n) => n.data.nodeType !== 'client');
  const totalQueueDepth = nonClientNodes.reduce(
    (acc, n) => acc + n.data.runtime.queueDepth,
    0
  );
  const avgCpuPct =
    nonClientNodes.length > 0
      ? Math.round(
          nonClientNodes.reduce((acc, n) => acc + n.data.runtime.cpuUtil, 0) /
            nonClientNodes.length
        )
      : 0;

  const tailMultiplier =
    1.28 +
    Math.min(0.95, totalQueueDepth / 320) +
    (chaos.packetLossPct > 0 ? 0.18 : 0) +
    (chaos.globalLatencyMs > 100 ? 0.15 : 0);
  const p95LatencyMs =
    tickRps > 0
      ? Math.round(Math.max(avgLatencyMs * tailMultiplier, maxPathLatency * 1.12))
      : 0;

  const errorRatePct =
    tickRps > 0 ? Number(((tickFailedRps / tickRps) * 100).toFixed(2)) : 0;

  const totalSuccessful = input.totalSuccessful + tickSuccessfulRps;
  const totalFailed = input.totalFailed + tickFailedRps;
  const cumulativeTotal = totalSuccessful + totalFailed;
  const availabilityPct =
    tickRps > 0
      ? Number(((tickSuccessfulRps / tickRps) * 100).toFixed(2))
      : cumulativeTotal > 0
      ? Number(((totalSuccessful / cumulativeTotal) * 100).toFixed(2))
      : 100;

  const activeNodes = allNodes.filter(
    (n) => n.data.runtime.status !== 'failed'
  ).length;

  // Check system stabilization transition
  const allHealthy = allNodes.every((n) => n.data.runtime.status === 'healthy');
  const stabilized = allHealthy && errorRatePct < 1.5 && totalQueueDepth < 5;
  if (stabilized && !input.previousStabilized && tick > 3) {
    emitEvent(
      'success',
      'system_stabilized',
      `System stabilized at ${availabilityPct.toFixed(1)}% availability (${avgLatencyMs}ms avg latency).`
    );
  }

  // Finalize updated nodes and edges arrays
  const updatedNodes = nodes.map((n) => nodeMap.get(n.id)!);
  const updatedEdges: SystemEdge[] = edges.map((e) => {
    const rt = edgeRuntimeMap.get(e.id);
    return {
      ...e,
      data: {
        protocol: e.data?.protocol ?? 'HTTPS',
        latencyMs: e.data?.latencyMs ?? 8,
        packetLossPct: e.data?.packetLossPct ?? 0,
        bandwidthRps: e.data?.bandwidthRps ?? 1200,
        activeRps: rt?.activeRps ?? 0,
        droppedRps: rt?.droppedRps ?? 0,
        effectiveLatencyMs: rt?.effectiveLatencyMs ?? (e.data?.latencyMs ?? 8),
        status: rt?.status ?? 'idle',
      },
    };
  });

  const metrics: MetricsSnapshot = {
    tick,
    simTimeLabel: simTime,
    rps: totalRootIncomingRps,
    avgLatencyMs,
    p95LatencyMs,
    errorRatePct,
    successfulRps: tickSuccessfulRps,
    failedRps: tickFailedRps,
    totalSuccessful,
    totalFailed,
    availabilityPct,
    activeNodes,
    totalNodes: allNodes.length,
    queueDepth: totalQueueDepth,
    avgCpuPct,
  };

  return {
    nodes: updatedNodes,
    edges: updatedEdges,
    metrics,
    events,
    propagationSteps,
    rngState,
    stabilized,
  };
}

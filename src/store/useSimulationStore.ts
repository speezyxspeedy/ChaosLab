import {
  addEdge,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from '@xyflow/react';
import { create } from 'zustand';
import {
  ARCHITECTURE_TEMPLATES,
  CHAOS_SCENARIOS,
  NODE_TYPE_META,
  createInitialRuntime,
} from '../data/templates';
import {
  generateSimulationReport,
  mergeNodePeak,
  type NodePeakRecord,
} from '../engine/reportGenerator';
import {
  formatSimTime,
  formatWallTimestamp,
  stepSimulation,
  validateTopology,
} from '../engine/simulator';
import type {
  ChaosConfig,
  ChaosScenarioId,
  MetricsSnapshot,
  NavPage,
  NodeConfig,
  NodeType,
  PropagationStep,
  SavedExperiment,
  SimulationEvent,
  SimulationReport,
  SimulationRunState,
  SystemEdge,
  SystemEdgeData,
  SystemNode,
  TopologyValidationIssue,
} from '../types/simulation';

const STORAGE_EXPERIMENTS_KEY = 'chaoslab_saved_experiments_v1';
const STORAGE_REPORTS_KEY = 'chaoslab_reports_v1';

const DEFAULT_CHAOS_CONFIG: ChaosConfig = {
  trafficIntensity: 1.0,
  globalLatencyMs: 0,
  packetLossPct: 0,
  failureProbabilityPct: 0,
  dbDelayMultiplier: 1.0,
  cascadingEnabled: false,
  activeScenarios: [],
  seed: 42026,
};

const cloneNodes = (nodes: SystemNode[]): SystemNode[] =>
  nodes.map((n) => ({
    ...n,
    position: { ...n.position },
    data: {
      ...n.data,
      config: { ...n.data.config },
      runtime: createInitialRuntime(n.data.config.manualOffline),
    },
  }));

const cloneEdges = (edges: SystemEdge[]): SystemEdge[] =>
  edges.map((e) => ({
    ...e,
    data: {
      protocol: e.data?.protocol ?? 'HTTPS',
      latencyMs: e.data?.latencyMs ?? 8,
      packetLossPct: e.data?.packetLossPct ?? 0,
      bandwidthRps: e.data?.bandwidthRps ?? 1200,
      activeRps: 0,
      droppedRps: 0,
      effectiveLatencyMs: e.data?.latencyMs ?? 8,
      status: 'idle',
    },
  }));

const loadFromStorage = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const saveToStorage = <T,>(key: string, value: T) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
};

const initialTemplate = ARCHITECTURE_TEMPLATES[0];

const createEmptyMetrics = (totalNodes: number): MetricsSnapshot => ({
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
  activeNodes: totalNodes,
  totalNodes,
  queueDepth: 0,
  avgCpuPct: 0,
});

interface SimulationStore {
  // Navigation & Project
  activePage: NavPage;
  projectName: string;
  activeTemplateId: string;
  architectureName: string;

  // Topology State
  nodes: SystemNode[];
  edges: SystemEdge[];
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  validationIssues: TopologyValidationIssue[];

  // Simulation Engine State
  runState: SimulationRunState;
  tick: number;
  rngState: number;
  stabilized: boolean;
  chaos: ChaosConfig;
  currentMetrics: MetricsSnapshot;
  baselineMetrics: MetricsSnapshot | null;
  metricsHistory: MetricsSnapshot[];
  nodePeaks: Record<string, NodePeakRecord>;
  events: SimulationEvent[];
  propagationSteps: PropagationStep[];

  // Reports & Persistence
  reports: SimulationReport[];
  activeReportId: string | null;
  savedExperiments: SavedExperiment[];
  toastMessage: string | null;

  // Navigation Actions
  setActivePage: (page: NavPage) => void;
  setProjectName: (name: string) => void;
  clearToast: () => void;
  showToast: (msg: string) => void;

  // Topology Actions
  loadTemplate: (templateId: string, autoStart?: boolean) => void;
  onNodesChange: (changes: NodeChangeset<SystemNode>) => void;
  onEdgesChange: (changes: EdgeChangeset<SystemEdge>) => void;
  onConnect: (connection: Connection) => void;
  selectNode: (nodeId: string | null) => void;
  selectEdge: (edgeId: string | null) => void;
  addNode: (nodeType: NodeType, position?: { x: number; y: number }) => void;
  deleteNode: (nodeId: string) => void;
  deleteEdge: (edgeId: string) => void;
  updateNodeLabel: (nodeId: string, label: string) => void;
  updateNodeRegion: (nodeId: string, region: string) => void;
  updateNodeConfig: (nodeId: string, patch: Partial<NodeConfig>) => void;
  toggleNodeOffline: (nodeId: string) => void;
  updateEdgeData: (edgeId: string, patch: Partial<SystemEdgeData>) => void;

  // Simulation Controls
  startSimulation: () => void;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  resetSimulation: () => void;
  stepTick: () => void;

  // Chaos Controls
  setChaosParam: <K extends keyof ChaosConfig>(key: K, value: ChaosConfig[K]) => void;
  toggleScenario: (scenarioId: ChaosScenarioId) => void;
  clearScenarios: () => void;
  launchScenarioFromOverview: (scenarioId: ChaosScenarioId) => void;

  // Reports & Saved Experiments
  captureReport: (navigateToReports?: boolean) => SimulationReport;
  setActiveReportId: (id: string | null) => void;
  deleteReport: (id: string) => void;
  saveExperiment: (name: string, description: string) => void;
  loadExperiment: (experimentId: string) => void;
  duplicateExperiment: (experimentId: string) => void;
  deleteExperiment: (experimentId: string) => void;
  importExperimentJson: (rawJson: string) => { ok: boolean; error?: string };
}

export const useSimulationStore = create<SimulationStore>((set, get) => ({
  activePage: 'simulation',
  projectName: 'E-Commerce Production Topology',
  activeTemplateId: initialTemplate.id,
  architectureName: initialTemplate.name,

  nodes: cloneNodes(initialTemplate.nodes),
  edges: cloneEdges(initialTemplate.edges),
  selectedNodeId: 'app-1',
  selectedEdgeId: null,
  validationIssues: validateTopology(initialTemplate.nodes, initialTemplate.edges),

  runState: 'running', // Auto-run sample e-commerce topology with realistic simulated traffic on first launch
  tick: 0,
  rngState: DEFAULT_CHAOS_CONFIG.seed,
  stabilized: true,
  chaos: { ...DEFAULT_CHAOS_CONFIG },
  currentMetrics: createEmptyMetrics(initialTemplate.nodes.length),
  baselineMetrics: null,
  metricsHistory: [],
  nodePeaks: {},
  events: [
    {
      id: 'init-0',
      tick: 0,
      timestamp: formatWallTimestamp(),
      simTime: 'T+00:00s',
      severity: 'info',
      type: 'node_started',
      message: `Loaded ${initialTemplate.name} (${initialTemplate.nodes.length} nodes, ${initialTemplate.edges.length} links).`,
      details: 'Simulated distributed infrastructure session initialized.',
    },
  ],
  propagationSteps: [],

  reports: loadFromStorage<SimulationReport[]>(STORAGE_REPORTS_KEY, []),
  activeReportId: null,
  savedExperiments: loadFromStorage<SavedExperiment[]>(STORAGE_EXPERIMENTS_KEY, []),
  toastMessage: null,

  setActivePage: (page) => set({ activePage: page }),
  setProjectName: (name) => set({ projectName: name }),
  clearToast: () => set({ toastMessage: null }),
  showToast: (msg) => set({ toastMessage: msg }),

  loadTemplate: (templateId, autoStart = true) => {
    const tpl = ARCHITECTURE_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const freshNodes = cloneNodes(tpl.nodes);
    const freshEdges = cloneEdges(tpl.edges);
    const firstNonClient =
      freshNodes.find((n) => n.data.nodeType === 'app_server')?.id ??
      freshNodes[0]?.id ??
      null;

    set({
      activeTemplateId: tpl.id,
      architectureName: tpl.name,
      projectName: tpl.name,
      nodes: freshNodes,
      edges: freshEdges,
      selectedNodeId: firstNonClient,
      selectedEdgeId: null,
      validationIssues: validateTopology(freshNodes, freshEdges),
      runState: autoStart ? 'running' : 'idle',
      tick: 0,
      rngState: DEFAULT_CHAOS_CONFIG.seed,
      stabilized: true,
      chaos: { ...DEFAULT_CHAOS_CONFIG },
      currentMetrics: createEmptyMetrics(freshNodes.length),
      baselineMetrics: null,
      metricsHistory: [],
      nodePeaks: {},
      propagationSteps: [],
      events: [
        {
          id: `tpl-${Date.now()}`,
          tick: 0,
          timestamp: formatWallTimestamp(),
          simTime: 'T+00:00s',
          severity: 'info',
          type: 'node_started',
          message: `Switched architecture to ${tpl.name} (${freshNodes.length} nodes, ${freshEdges.length} links).`,
        },
      ],
      toastMessage: `Loaded ${tpl.name}`,
    });
  },

  onNodesChange: (changes) => {
    set((state) => {
      const nextNodes = changes.applyTo(state.nodes);
      return {
        nodes: nextNodes,
        validationIssues: validateTopology(nextNodes, state.edges),
      };
    });
  },

  onEdgesChange: (changes) => {
    set((state) => {
      const nextEdges = changes.applyTo(state.edges);
      return {
        edges: nextEdges,
        validationIssues: validateTopology(state.nodes, nextEdges),
      };
    });
  },

  onConnect: (connection) => {
    if (!connection.source || !connection.target) return;
    if (connection.source === connection.target) {
      set({ toastMessage: 'Cannot connect a node to itself.' });
      return;
    }
    set((state) => {
      const exists = state.edges.some(
        (e) => e.source === connection.source && e.target === connection.target
      );
      if (exists) {
        return { toastMessage: 'Connection between these nodes already exists.' };
      }
      const sourceNode = state.nodes.find((n) => n.id === connection.source);
      const protocol = sourceNode
        ? NODE_TYPE_META[sourceNode.data.nodeType].defaultProtocol
        : 'HTTPS';
      const newEdge: SystemEdge = {
        id: `edge-${connection.source}-${connection.target}-${Date.now()}`,
        source: connection.source!,
        target: connection.target!,
        sourceHandle: connection.sourceHandle ?? undefined,
        targetHandle: connection.targetHandle ?? undefined,
        type: 'animatedTraffic',
        data: {
          protocol,
          latencyMs: 8,
          packetLossPct: 0,
          bandwidthRps: 1200,
          activeRps: 0,
          droppedRps: 0,
          effectiveLatencyMs: 8,
          status: 'idle',
        },
      };
      const nextEdges = addEdge(newEdge, state.edges);
      return {
        edges: nextEdges,
        selectedEdgeId: newEdge.id,
        selectedNodeId: null,
        validationIssues: validateTopology(state.nodes, nextEdges),
      };
    });
  },

  selectNode: (nodeId) => set({ selectedNodeId: nodeId, selectedEdgeId: null }),
  selectEdge: (edgeId) => set({ selectedEdgeId: edgeId, selectedNodeId: null }),

  addNode: (nodeType, position) => {
    set((state) => {
      const meta = NODE_TYPE_META[nodeType];
      const count =
        state.nodes.filter((n) => n.data.nodeType === nodeType).length + 1;
      const id = `${nodeType}-${Date.now().toString(36)}`;
      const fallbackPos = {
        x: 240 + ((state.nodes.length * 48) % 520),
        y: 120 + ((state.nodes.length * 42) % 280),
      };
      const newNode: SystemNode = {
        id,
        type: 'systemNode',
        position: position ?? fallbackPos,
        data: {
          label: `${meta.label} ${String(count).padStart(2, '0')}`,
          nodeType,
          region: nodeType === 'external_service' ? 'external' : 'us-east-1a',
          config: { ...meta.defaultConfig },
          runtime: createInitialRuntime(false),
        },
      };
      const nextNodes = [...state.nodes, newNode];
      const evt: SimulationEvent = {
        id: `add-${Date.now()}`,
        tick: state.tick,
        timestamp: formatWallTimestamp(),
        simTime: formatSimTime(state.tick),
        severity: 'info',
        type: 'node_started',
        nodeId: id,
        nodeName: newNode.data.label,
        message: `Added ${newNode.data.label} to topology.`,
      };
      return {
        nodes: nextNodes,
        selectedNodeId: id,
        selectedEdgeId: null,
        validationIssues: validateTopology(nextNodes, state.edges),
        events: [evt, ...state.events].slice(0, 300),
      };
    });
  },

  deleteNode: (nodeId) => {
    set((state) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      const nextNodes = state.nodes.filter((n) => n.id !== nodeId);
      const nextEdges = state.edges.filter(
        (e) => e.source !== nodeId && e.target !== nodeId
      );
      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeId:
          state.selectedNodeId === nodeId ? null : state.selectedNodeId,
        validationIssues: validateTopology(nextNodes, nextEdges),
        toastMessage: target ? `Removed ${target.data.label}` : null,
      };
    });
  },

  deleteEdge: (edgeId) => {
    set((state) => {
      const nextEdges = state.edges.filter((e) => e.id !== edgeId);
      return {
        edges: nextEdges,
        selectedEdgeId:
          state.selectedEdgeId === edgeId ? null : state.selectedEdgeId,
        validationIssues: validateTopology(state.nodes, nextEdges),
      };
    });
  },

  updateNodeLabel: (nodeId, label) => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, label } } : n
      ),
    }));
  },

  updateNodeRegion: (nodeId, region) => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, region } } : n
      ),
    }));
  },

  updateNodeConfig: (nodeId, patch) => {
    set((state) => ({
      nodes: state.nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              data: {
                ...n.data,
                config: { ...n.data.config, ...patch },
              },
            }
          : n
      ),
    }));
  },

  toggleNodeOffline: (nodeId) => {
    set((state) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return state;
      const nextOffline = !target.data.config.manualOffline;
      const evt: SimulationEvent = {
        id: `toggle-${Date.now()}`,
        tick: state.tick,
        timestamp: formatWallTimestamp(),
        simTime: formatSimTime(state.tick),
        severity: nextOffline ? 'error' : 'success',
        type: nextOffline ? 'connection_failed' : 'node_recovered',
        nodeId,
        nodeName: target.data.label,
        message: nextOffline
          ? `${target.data.label} manually taken offline.`
          : `${target.data.label} brought back online.`,
      };
      return {
        nodes: state.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                data: {
                  ...n.data,
                  config: { ...n.data.config, manualOffline: nextOffline },
                  runtime: {
                    ...n.data.runtime,
                    status: nextOffline ? 'failed' : 'healthy',
                    chaosFailed: false,
                    cpuUtil: nextOffline ? 0 : 12,
                    memoryUtil: nextOffline ? 0 : 20,
                    queueDepth: nextOffline ? 0 : n.data.runtime.queueDepth,
                  },
                },
              }
            : n
        ),
        events: [evt, ...state.events].slice(0, 300),
      };
    });
  },

  updateEdgeData: (edgeId, patch) => {
    set((state) => ({
      edges: state.edges.map((e) =>
        e.id === edgeId
          ? {
              ...e,
              data: {
                protocol: e.data?.protocol ?? 'HTTPS',
                latencyMs: e.data?.latencyMs ?? 8,
                packetLossPct: e.data?.packetLossPct ?? 0,
                bandwidthRps: e.data?.bandwidthRps ?? 1200,
                activeRps: e.data?.activeRps ?? 0,
                droppedRps: e.data?.droppedRps ?? 0,
                effectiveLatencyMs: e.data?.effectiveLatencyMs ?? 8,
                status: e.data?.status ?? 'idle',
                ...patch,
              },
            }
          : e
      ),
    }));
  },

  startSimulation: () => {
    const state = get();
    const errors = state.validationIssues.filter((i) => i.severity === 'error');
    if (errors.length > 0) {
      set({ toastMessage: errors[0].message });
      return;
    }
    const evt: SimulationEvent = {
      id: `start-${Date.now()}`,
      tick: state.tick,
      timestamp: formatWallTimestamp(),
      simTime: formatSimTime(state.tick),
      severity: 'info',
      type: 'node_started',
      message: 'Simulation engine started.',
    };
    set({
      runState: 'running',
      events: [evt, ...state.events].slice(0, 300),
    });
  },

  pauseSimulation: () => {
    const state = get();
    if (state.runState !== 'running') return;
    // Automatically generate an updated post-simulation report when pausing after >= 5 ticks
    if (state.metricsHistory.length >= 5) {
      const report = generateSimulationReport({
        projectName: state.projectName,
        architectureName: state.architectureName,
        history: state.metricsHistory,
        baseline: state.baselineMetrics,
        nodes: state.nodes,
        nodePeaks: state.nodePeaks,
        chaos: state.chaos,
        events: state.events,
        propagationSteps: state.propagationSteps,
      });
      const nextReports = [report, ...state.reports].slice(0, 20);
      saveToStorage(STORAGE_REPORTS_KEY, nextReports);
      set({
        runState: 'paused',
        reports: nextReports,
        activeReportId: report.id,
        toastMessage: 'Simulation paused — report generated in Reports.',
      });
      return;
    }
    set({ runState: 'paused' });
  },

  resumeSimulation: () => {
    set({ runState: 'running' });
  },

  resetSimulation: () => {
    set((state) => {
      const cleanNodes = state.nodes.map((n) => ({
        ...n,
        data: {
          ...n.data,
          config: { ...n.data.config, manualOffline: false },
          runtime: createInitialRuntime(false),
        },
      }));
      const cleanEdges = state.edges.map((e) => ({
        ...e,
        data: {
          protocol: e.data?.protocol ?? 'HTTPS',
          latencyMs: e.data?.latencyMs ?? 8,
          packetLossPct: e.data?.packetLossPct ?? 0,
          bandwidthRps: e.data?.bandwidthRps ?? 1200,
          activeRps: 0,
          droppedRps: 0,
          effectiveLatencyMs: e.data?.latencyMs ?? 8,
          status: 'idle' as const,
        },
      }));
      return {
        runState: 'idle',
        tick: 0,
        rngState: state.chaos.seed,
        stabilized: true,
        chaos: { ...DEFAULT_CHAOS_CONFIG, seed: state.chaos.seed },
        nodes: cleanNodes,
        edges: cleanEdges,
        currentMetrics: createEmptyMetrics(cleanNodes.length),
        baselineMetrics: null,
        metricsHistory: [],
        nodePeaks: {},
        propagationSteps: [],
        events: [
          {
            id: `reset-${Date.now()}`,
            tick: 0,
            timestamp: formatWallTimestamp(),
            simTime: 'T+00:00s',
            severity: 'info',
            type: 'system_stabilized',
            message: 'Simulation reset to clean baseline state.',
          },
        ],
        toastMessage: 'Simulation reset to nominal baseline',
      };
    });
  },

  stepTick: () => {
    const state = get();
    if (state.runState !== 'running') return;

    const nextTick = state.tick + 1;
    const output = stepSimulation({
      nodes: state.nodes,
      edges: state.edges,
      chaos: state.chaos,
      tick: nextTick,
      rngState: state.rngState,
      totalSuccessful: state.currentMetrics.totalSuccessful,
      totalFailed: state.currentMetrics.totalFailed,
      previousStabilized: state.stabilized,
    });

    const nextPeaks: Record<string, NodePeakRecord> = { ...state.nodePeaks };
    for (const node of output.nodes) {
      nextPeaks[node.id] = mergeNodePeak(nextPeaks[node.id], node);
    }

    // Record clean baseline from first healthy tick (or tick 1)
    const nextBaseline =
      state.baselineMetrics ??
      (output.metrics.rps > 0 ? output.metrics : null);

    const nextHistory = [...state.metricsHistory, output.metrics].slice(-120);
    const nextEvents =
      output.events.length > 0
        ? [...output.events.reverse(), ...state.events].slice(0, 300)
        : state.events;
    const nextPropagation =
      output.propagationSteps.length > 0
        ? [...state.propagationSteps, ...output.propagationSteps].slice(-50)
        : state.propagationSteps;

    set({
      tick: nextTick,
      rngState: output.rngState,
      stabilized: output.stabilized,
      nodes: output.nodes,
      edges: output.edges,
      currentMetrics: output.metrics,
      baselineMetrics: nextBaseline,
      metricsHistory: nextHistory,
      nodePeaks: nextPeaks,
      events: nextEvents,
      propagationSteps: nextPropagation,
    });
  },

  setChaosParam: (key, value) => {
    set((state) => ({
      chaos: {
        ...state.chaos,
        [key]: value,
      },
    }));
  },

  toggleScenario: (scenarioId) => {
    set((state) => {
      const active = state.chaos.activeScenarios.includes(scenarioId);
      const nextScenarios = active
        ? state.chaos.activeScenarios.filter((s) => s !== scenarioId)
        : [...state.chaos.activeScenarios, scenarioId];

      const nextChaos: ChaosConfig = {
        ...state.chaos,
        activeScenarios: nextScenarios,
      };
      let nextNodes = state.nodes;

      // Apply or revert scenario-specific parameters cleanly while preserving combined faults
      if (scenarioId === 'traffic_spike') {
        nextChaos.trafficIntensity = active ? 1.0 : Math.max(2.4, state.chaos.trafficIntensity);
      } else if (scenarioId === 'network_latency') {
        nextChaos.globalLatencyMs = active ? 0 : Math.max(180, state.chaos.globalLatencyMs);
      } else if (scenarioId === 'packet_loss') {
        nextChaos.packetLossPct = active ? 0 : Math.max(14, state.chaos.packetLossPct);
      } else if (scenarioId === 'db_bottleneck') {
        nextChaos.dbDelayMultiplier = active ? 1.0 : Math.max(5.5, state.chaos.dbDelayMultiplier);
      } else if (scenarioId === 'cascading_failure') {
        nextChaos.cascadingEnabled = !active;
        if (!active) {
          nextChaos.failureProbabilityPct = Math.max(10, state.chaos.failureProbabilityPct);
          // Immediately trigger fault on deepest dependency so cascading is visible right away
          const targetDep =
            state.nodes.find((n) => n.data.nodeType === 'external_service') ??
            state.nodes.find((n) => n.data.nodeType === 'database');
          if (targetDep) {
            nextNodes = state.nodes.map((n) =>
              n.id === targetDep.id
                ? {
                    ...n,
                    data: {
                      ...n.data,
                      runtime: {
                        ...n.data.runtime,
                        chaosFailed: true,
                        recoveryTicksRemaining: 16,
                        status: 'failed',
                      },
                    },
                  }
                : n
            );
          }
        } else {
          nextChaos.failureProbabilityPct = 0;
        }
      } else if (scenarioId === 'server_failure') {
        const appServers = state.nodes.filter((n) => n.data.nodeType === 'app_server');
        if (appServers.length > 0) {
          const targetServer = appServers[0];
          nextNodes = state.nodes.map((n) =>
            n.id === targetServer.id
              ? {
                  ...n,
                  data: {
                    ...n.data,
                    config: { ...n.data.config, manualOffline: !active },
                    runtime: {
                      ...n.data.runtime,
                      status: !active ? 'failed' : 'healthy',
                    },
                  },
                }
              : n
          );
        }
      }

      const def = CHAOS_SCENARIOS.find((s) => s.id === scenarioId);
      const evt: SimulationEvent = {
        id: `scen-${Date.now()}`,
        tick: state.tick,
        timestamp: formatWallTimestamp(),
        simTime: formatSimTime(state.tick),
        severity: active ? 'info' : 'warning',
        type: 'scenario_triggered',
        message: active
          ? `Disabled scenario: ${def?.name ?? scenarioId}.`
          : `Activated scenario: ${def?.name ?? scenarioId} — ${def?.mechanism ?? ''}`,
      };

      return {
        chaos: nextChaos,
        nodes: nextNodes,
        runState: !active && state.runState === 'idle' ? 'running' : state.runState,
        events: [evt, ...state.events].slice(0, 300),
      };
    });
  },

  clearScenarios: () => {
    set((state) => {
      const clearEvt: SimulationEvent = {
        id: `clear-${Date.now()}`,
        tick: state.tick,
        timestamp: formatWallTimestamp(),
        simTime: formatSimTime(state.tick),
        severity: 'success',
        type: 'system_stabilized',
        message: 'Cleared all injected faults; returning infrastructure to nominal parameters.',
      };
      return {
        chaos: { ...DEFAULT_CHAOS_CONFIG, seed: state.chaos.seed },
        nodes: state.nodes.map((n) => ({
          ...n,
          data: {
            ...n.data,
            config: { ...n.data.config, manualOffline: false },
            runtime: {
              ...n.data.runtime,
              chaosFailed: false,
              cascadeAffected: false,
              recoveryTicksRemaining: 0,
            },
          },
        })),
        events: [clearEvt, ...state.events].slice(0, 300),
      };
    });
  },

  launchScenarioFromOverview: (scenarioId) => {
    const state = get();
    set({ activePage: 'simulation' });
    if (state.runState !== 'running') {
      get().startSimulation();
    }
    if (!get().chaos.activeScenarios.includes(scenarioId)) {
      get().toggleScenario(scenarioId);
    }
  },

  captureReport: (navigateToReports = false) => {
    const state = get();
    const report = generateSimulationReport({
      projectName: state.projectName,
      architectureName: state.architectureName,
      history: state.metricsHistory,
      baseline: state.baselineMetrics,
      nodes: state.nodes,
      nodePeaks: state.nodePeaks,
      chaos: state.chaos,
      events: state.events,
      propagationSteps: state.propagationSteps,
    });
    const nextReports = [report, ...state.reports].slice(0, 20);
    saveToStorage(STORAGE_REPORTS_KEY, nextReports);
    set({
      reports: nextReports,
      activeReportId: report.id,
      activePage: navigateToReports ? 'reports' : state.activePage,
      toastMessage: 'Simulation analysis report generated',
    });
    return report;
  },

  setActiveReportId: (id) => set({ activeReportId: id }),

  deleteReport: (id) => {
    set((state) => {
      const nextReports = state.reports.filter((r) => r.id !== id);
      saveToStorage(STORAGE_REPORTS_KEY, nextReports);
      return {
        reports: nextReports,
        activeReportId:
          state.activeReportId === id
            ? nextReports[0]?.id ?? null
            : state.activeReportId,
      };
    });
  },

  saveExperiment: (name, description) => {
    const state = get();
    const latestReport =
      state.metricsHistory.length > 0
        ? generateSimulationReport({
            projectName: name || state.projectName,
            architectureName: state.architectureName,
            history: state.metricsHistory,
            baseline: state.baselineMetrics,
            nodes: state.nodes,
            nodePeaks: state.nodePeaks,
            chaos: state.chaos,
            events: state.events,
            propagationSteps: state.propagationSteps,
          })
        : undefined;

    const exp: SavedExperiment = {
      id: `exp-${Date.now()}`,
      name: name.trim() || state.projectName,
      description:
        description.trim() ||
        `${state.architectureName} with ${state.nodes.length} nodes and ${state.chaos.activeScenarios.length} active chaos scenario(s).`,
      savedAt: new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      architectureId: state.activeTemplateId,
      architectureName: state.architectureName,
      nodes: cloneNodes(state.nodes),
      edges: cloneEdges(state.edges),
      chaosConfig: {
        ...state.chaos,
        activeScenarios: [...state.chaos.activeScenarios],
      },
      lastReport: latestReport,
    };

    const nextExperiments = [exp, ...state.savedExperiments];
    saveToStorage(STORAGE_EXPERIMENTS_KEY, nextExperiments);
    set({
      savedExperiments: nextExperiments,
      toastMessage: `Saved experiment "${exp.name}"`,
    });
  },

  loadExperiment: (experimentId) => {
    const state = get();
    const exp = state.savedExperiments.find((e) => e.id === experimentId);
    if (!exp) return;
    const restoredNodes = cloneNodes(exp.nodes);
    const restoredEdges = cloneEdges(exp.edges);
    set({
      projectName: exp.name,
      activeTemplateId: exp.architectureId,
      architectureName: exp.architectureName,
      nodes: restoredNodes,
      edges: restoredEdges,
      chaos: {
        ...exp.chaosConfig,
        activeScenarios: [...exp.chaosConfig.activeScenarios],
      },
      selectedNodeId: restoredNodes[0]?.id ?? null,
      selectedEdgeId: null,
      validationIssues: validateTopology(restoredNodes, restoredEdges),
      runState: 'running',
      tick: 0,
      rngState: exp.chaosConfig.seed,
      stabilized: true,
      currentMetrics: createEmptyMetrics(restoredNodes.length),
      baselineMetrics: null,
      metricsHistory: [],
      nodePeaks: {},
      propagationSteps: [],
      activePage: 'simulation',
      events: [
        {
          id: `load-${Date.now()}`,
          tick: 0,
          timestamp: formatWallTimestamp(),
          simTime: 'T+00:00s',
          severity: 'info',
          type: 'node_started',
          message: `Restored saved experiment "${exp.name}".`,
        },
      ],
      toastMessage: `Restored "${exp.name}"`,
    });
  },

  duplicateExperiment: (experimentId) => {
    set((state) => {
      const exp = state.savedExperiments.find((e) => e.id === experimentId);
      if (!exp) return state;
      const copy: SavedExperiment = {
        ...exp,
        id: `exp-${Date.now()}`,
        name: `${exp.name} (Copy)`,
        savedAt: new Date().toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      const next = [copy, ...state.savedExperiments];
      saveToStorage(STORAGE_EXPERIMENTS_KEY, next);
      return { savedExperiments: next, toastMessage: `Duplicated "${exp.name}"` };
    });
  },

  deleteExperiment: (experimentId) => {
    set((state) => {
      const next = state.savedExperiments.filter((e) => e.id !== experimentId);
      saveToStorage(STORAGE_EXPERIMENTS_KEY, next);
      return { savedExperiments: next, toastMessage: 'Deleted saved experiment' };
    });
  },

  importExperimentJson: (rawJson) => {
    try {
      const parsed = JSON.parse(rawJson) as SavedExperiment;
      if (
        !parsed ||
        typeof parsed.name !== 'string' ||
        !Array.isArray(parsed.nodes) ||
        !Array.isArray(parsed.edges)
      ) {
        return { ok: false, error: 'Invalid ChaosLab experiment JSON format.' };
      }
      const imported: SavedExperiment = {
        ...parsed,
        id: `exp-${Date.now()}`,
        savedAt: new Date().toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        chaosConfig: {
          ...DEFAULT_CHAOS_CONFIG,
          ...(parsed.chaosConfig ?? {}),
        },
      };
      const next = [imported, ...get().savedExperiments];
      saveToStorage(STORAGE_EXPERIMENTS_KEY, next);
      set({
        savedExperiments: next,
        toastMessage: `Imported "${imported.name}"`,
      });
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON. Verify file syntax.' };
    }
  },
}));

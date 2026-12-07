import type {
  ArchitectureTemplate,
  ChaosScenarioId,
  EdgeProtocol,
  NodeConfig,
  NodeRuntime,
  NodeType,
  SystemEdge,
  SystemNode,
} from '../types/simulation';

export const createInitialRuntime = (offline = false): NodeRuntime => ({
  status: offline ? 'failed' : 'healthy',
  incomingRps: 0,
  processedRps: 0,
  droppedRps: 0,
  errorRps: 0,
  cpuUtil: offline ? 0 : 8,
  memoryUtil: offline ? 0 : 18,
  queueDepth: 0,
  avgLatencyMs: 0,
  downstreamErrorRate: 0,
  chaosFailed: false,
  cascadeAffected: false,
  recoveryTicksRemaining: 0,
  consecutiveOverloadTicks: 0,
});

export interface NodeTypeMeta {
  type: NodeType;
  label: string;
  shortLabel: string;
  description: string;
  defaultConfig: NodeConfig;
  defaultProtocol: EdgeProtocol;
}

export const NODE_TYPE_META: Record<NodeType, NodeTypeMeta> = {
  client: {
    type: 'client',
    label: 'Client Traffic',
    shortLabel: 'Client',
    description: 'Generates simulated incoming user and API traffic.',
    defaultProtocol: 'HTTPS',
    defaultConfig: {
      capacityRps: 5000,
      baseLatencyMs: 2,
      maxQueue: 500,
      timeoutMs: 1500,
      baseRps: 180,
      manualOffline: false,
    },
  },
  api_gateway: {
    type: 'api_gateway',
    label: 'API Gateway',
    shortLabel: 'Gateway',
    description: 'Entry point handling authentication, rate limiting, and routing.',
    defaultProtocol: 'HTTPS',
    defaultConfig: {
      capacityRps: 850,
      baseLatencyMs: 8,
      maxQueue: 220,
      timeoutMs: 1200,
      circuitBreaker: false,
      manualOffline: false,
    },
  },
  load_balancer: {
    type: 'load_balancer',
    label: 'Load Balancer',
    shortLabel: 'LB',
    description: 'Distributes requests evenly across healthy downstream servers.',
    defaultProtocol: 'gRPC',
    defaultConfig: {
      capacityRps: 1200,
      baseLatencyMs: 4,
      maxQueue: 250,
      timeoutMs: 1200,
      circuitBreaker: false,
      manualOffline: false,
    },
  },
  app_server: {
    type: 'app_server',
    label: 'App Server',
    shortLabel: 'App',
    description: 'Stateless compute instance executing core business logic.',
    defaultProtocol: 'gRPC',
    defaultConfig: {
      capacityRps: 110,
      baseLatencyMs: 24,
      maxQueue: 90,
      timeoutMs: 1000,
      circuitBreaker: false,
      manualOffline: false,
    },
  },
  cache: {
    type: 'cache',
    label: 'Cache Node',
    shortLabel: 'Cache',
    description: 'In-memory key-value store reducing load on downstream databases.',
    defaultProtocol: 'TCP',
    defaultConfig: {
      capacityRps: 1600,
      baseLatencyMs: 3,
      maxQueue: 300,
      cacheHitRate: 0.72,
      timeoutMs: 400,
      manualOffline: false,
    },
  },
  database: {
    type: 'database',
    label: 'Database Node',
    shortLabel: 'Database',
    description: 'Transactional data store with query pool and disk I/O constraints.',
    defaultProtocol: 'TCP',
    defaultConfig: {
      capacityRps: 140,
      baseLatencyMs: 28,
      maxQueue: 80,
      timeoutMs: 950,
      manualOffline: false,
    },
  },
  message_queue: {
    type: 'message_queue',
    label: 'Message Queue',
    shortLabel: 'Queue',
    description: 'Asynchronous broker buffering spikes and decoupling workers.',
    defaultProtocol: 'AMQP',
    defaultConfig: {
      capacityRps: 900,
      baseLatencyMs: 6,
      maxQueue: 1200,
      timeoutMs: 1400,
      manualOffline: false,
    },
  },
  external_service: {
    type: 'external_service',
    label: 'External Service',
    shortLabel: 'External',
    description: 'Third-party API dependency such as payments or notifications.',
    defaultProtocol: 'HTTPS',
    defaultConfig: {
      capacityRps: 190,
      baseLatencyMs: 65,
      maxQueue: 60,
      timeoutMs: 1100,
      manualOffline: false,
    },
  },
};

const makeNode = (
  id: string,
  nodeType: NodeType,
  label: string,
  x: number,
  y: number,
  configOverrides?: Partial<NodeConfig>,
  region = 'us-east-1'
): SystemNode => ({
  id,
  type: 'systemNode',
  position: { x, y },
  data: {
    label,
    nodeType,
    region,
    config: {
      ...NODE_TYPE_META[nodeType].defaultConfig,
      ...configOverrides,
    },
    runtime: createInitialRuntime(configOverrides?.manualOffline ?? false),
  },
});

const makeEdge = (
  id: string,
  source: string,
  target: string,
  protocol: EdgeProtocol = 'HTTPS',
  latencyMs = 8,
  packetLossPct = 0,
  bandwidthRps = 1200
): SystemEdge => ({
  id,
  source,
  target,
  type: 'animatedTraffic',
  data: {
    protocol,
    latencyMs,
    packetLossPct,
    bandwidthRps,
    activeRps: 0,
    droppedRps: 0,
    effectiveLatencyMs: latencyMs,
    status: 'idle',
  },
});

export const ARCHITECTURE_TEMPLATES: ArchitectureTemplate[] = [
  {
    id: 'ecommerce-sample',
    name: 'E-Commerce Microservices',
    shortName: 'E-Commerce Sample',
    category: 'Default Sample',
    description:
      'Client -> API Gateway -> Load Balancer -> 3 App Servers -> Cache, Orders Database, and Payment Service.',
    nodes: [
      makeNode('client-1', 'client', 'Storefront Clients', 20, 220, { baseRps: 180 }, 'global'),
      makeNode('gw-1', 'api_gateway', 'API Gateway', 270, 220, { capacityRps: 900, baseLatencyMs: 8 }, 'us-east-1a'),
      makeNode('lb-1', 'load_balancer', 'App Load Balancer', 520, 220, { capacityRps: 1200, baseLatencyMs: 4 }, 'us-east-1a'),
      makeNode('app-1', 'app_server', 'App Server 01', 790, 60, { capacityRps: 105, baseLatencyMs: 22 }, 'us-east-1a'),
      makeNode('app-2', 'app_server', 'App Server 02', 790, 220, { capacityRps: 105, baseLatencyMs: 22 }, 'us-east-1b'),
      makeNode('app-3', 'app_server', 'App Server 03', 790, 380, { capacityRps: 105, baseLatencyMs: 22 }, 'us-east-1c'),
      makeNode('cache-1', 'cache', 'Redis Cache', 1090, 60, { capacityRps: 1800, baseLatencyMs: 3, cacheHitRate: 0.72 }, 'us-east-1a'),
      makeNode('db-1', 'database', 'Orders Primary DB', 1090, 220, { capacityRps: 135, baseLatencyMs: 28, maxQueue: 85 }, 'us-east-1b'),
      makeNode('ext-1', 'external_service', 'Payment Service', 1090, 380, { capacityRps: 210, baseLatencyMs: 62, maxQueue: 70 }, 'external'),
    ],
    edges: [
      makeEdge('e-c-gw', 'client-1', 'gw-1', 'HTTPS', 14),
      makeEdge('e-gw-lb', 'gw-1', 'lb-1', 'gRPC', 5),
      makeEdge('e-lb-app1', 'lb-1', 'app-1', 'gRPC', 4),
      makeEdge('e-lb-app2', 'lb-1', 'app-2', 'gRPC', 4),
      makeEdge('e-lb-app3', 'lb-1', 'app-3', 'gRPC', 5),
      makeEdge('e-app1-cache', 'app-1', 'cache-1', 'TCP', 2),
      makeEdge('e-app2-cache', 'app-2', 'cache-1', 'TCP', 2),
      makeEdge('e-app3-cache', 'app-3', 'cache-1', 'TCP', 3),
      makeEdge('e-app1-db', 'app-1', 'db-1', 'TCP', 6),
      makeEdge('e-app2-db', 'app-2', 'db-1', 'TCP', 6),
      makeEdge('e-app3-db', 'app-3', 'db-1', 'TCP', 7),
      makeEdge('e-app1-pay', 'app-1', 'ext-1', 'HTTPS', 24),
      makeEdge('e-app2-pay', 'app-2', 'ext-1', 'HTTPS', 24),
      makeEdge('e-app3-pay', 'app-3', 'ext-1', 'HTTPS', 25),
    ],
  },
  {
    id: 'three-tier',
    name: 'Basic Three-Tier Architecture',
    shortName: 'Three-Tier',
    category: 'Foundational',
    description:
      'Classic web architecture with a load balancer distributing requests across two app servers backed by a single database.',
    nodes: [
      makeNode('t-client', 'client', 'Web Clients', 40, 185, { baseRps: 140 }, 'global'),
      makeNode('t-lb', 'load_balancer', 'Edge Load Balancer', 310, 185, { capacityRps: 900, baseLatencyMs: 5 }, 'us-west-2a'),
      makeNode('t-app1', 'app_server', 'Web Server A', 600, 95, { capacityRps: 115, baseLatencyMs: 25 }, 'us-west-2a'),
      makeNode('t-app2', 'app_server', 'Web Server B', 600, 275, { capacityRps: 115, baseLatencyMs: 25 }, 'us-west-2b'),
      makeNode('t-db', 'database', 'Primary PostgreSQL', 910, 185, { capacityRps: 150, baseLatencyMs: 30, maxQueue: 75 }, 'us-west-2a'),
    ],
    edges: [
      makeEdge('te-1', 't-client', 't-lb', 'HTTPS', 15),
      makeEdge('te-2', 't-lb', 't-app1', 'HTTPS', 4),
      makeEdge('te-3', 't-lb', 't-app2', 'HTTPS', 5),
      makeEdge('te-4', 't-app1', 't-db', 'TCP', 7),
      makeEdge('te-5', 't-app2', 't-db', 'TCP', 8),
    ],
  },
  {
    id: 'microservices',
    name: 'Microservices Architecture',
    shortName: 'Microservices',
    category: 'Service Mesh',
    description:
      'API Gateway routing across specialized Auth, Order, and Inventory microservices sharing cache, database, and payment dependencies.',
    nodes: [
      makeNode('m-client', 'client', 'Mobile & Web Apps', 20, 220, { baseRps: 210 }, 'global'),
      makeNode('m-gw', 'api_gateway', 'Edge API Gateway', 280, 220, { capacityRps: 950, baseLatencyMs: 9 }, 'eu-west-1a'),
      makeNode('m-auth', 'app_server', 'Auth Service', 570, 60, { capacityRps: 180, baseLatencyMs: 16 }, 'eu-west-1a'),
      makeNode('m-order', 'app_server', 'Order Service', 570, 220, { capacityRps: 120, baseLatencyMs: 28 }, 'eu-west-1b'),
      makeNode('m-inv', 'app_server', 'Inventory Service', 570, 380, { capacityRps: 130, baseLatencyMs: 24 }, 'eu-west-1c'),
      makeNode('m-cache', 'cache', 'Session & Catalog Cache', 890, 60, { capacityRps: 2000, baseLatencyMs: 3, cacheHitRate: 0.78 }, 'eu-west-1a'),
      makeNode('m-db', 'database', 'Core Ledger DB', 890, 220, { capacityRps: 150, baseLatencyMs: 32, maxQueue: 90 }, 'eu-west-1b'),
      makeNode('m-pay', 'external_service', 'Stripe Payment API', 890, 380, { capacityRps: 190, baseLatencyMs: 70 }, 'external'),
    ],
    edges: [
      makeEdge('me-1', 'm-client', 'm-gw', 'HTTPS', 12),
      makeEdge('me-2', 'm-gw', 'm-auth', 'gRPC', 5),
      makeEdge('me-3', 'm-gw', 'm-order', 'gRPC', 6),
      makeEdge('me-4', 'm-gw', 'm-inv', 'gRPC', 6),
      makeEdge('me-5', 'm-auth', 'm-cache', 'TCP', 2),
      makeEdge('me-6', 'm-order', 'm-db', 'TCP', 6),
      makeEdge('me-7', 'm-order', 'm-pay', 'HTTPS', 26),
      makeEdge('me-8', 'm-inv', 'm-cache', 'TCP', 3),
      makeEdge('me-9', 'm-inv', 'm-db', 'TCP', 7),
    ],
  },
  {
    id: 'event-driven',
    name: 'Event-Driven Architecture',
    shortName: 'Event-Driven',
    category: 'Async Streaming',
    description:
      'Asynchronous ingestion pipeline buffered by a durable message queue feeding parallel worker consumers.',
    nodes: [
      makeNode('ed-client', 'client', 'Event Producers', 20, 200, { baseRps: 240 }, 'global'),
      makeNode('ed-gw', 'api_gateway', 'Ingestion Gateway', 260, 200, { capacityRps: 1100, baseLatencyMs: 7 }, 'us-east-1a'),
      makeNode('ed-ingest', 'app_server', 'Ingest API', 500, 200, { capacityRps: 320, baseLatencyMs: 14 }, 'us-east-1a'),
      makeNode('ed-mq', 'message_queue', 'Kafka Event Bus', 740, 200, { capacityRps: 950, baseLatencyMs: 6, maxQueue: 1500 }, 'us-east-1b'),
      makeNode('ed-w1', 'app_server', 'Order Worker 01', 1000, 100, { capacityRps: 160, baseLatencyMs: 22 }, 'us-east-1a'),
      makeNode('ed-w2', 'app_server', 'Analytics Worker 02', 1000, 300, { capacityRps: 160, baseLatencyMs: 26 }, 'us-east-1b'),
      makeNode('ed-db', 'database', 'Event Store DB', 1260, 100, { capacityRps: 220, baseLatencyMs: 24, maxQueue: 120 }, 'us-east-1b'),
      makeNode('ed-ext', 'external_service', 'Webhook Dispatch', 1260, 300, { capacityRps: 240, baseLatencyMs: 55 }, 'external'),
    ],
    edges: [
      makeEdge('ede-1', 'ed-client', 'ed-gw', 'HTTPS', 10),
      makeEdge('ede-2', 'ed-gw', 'ed-ingest', 'gRPC', 4),
      makeEdge('ede-3', 'ed-ingest', 'ed-mq', 'AMQP', 4),
      makeEdge('ede-4', 'ed-mq', 'ed-w1', 'AMQP', 5),
      makeEdge('ede-5', 'ed-mq', 'ed-w2', 'AMQP', 5),
      makeEdge('ede-6', 'ed-w1', 'ed-db', 'TCP', 6),
      makeEdge('ede-7', 'ed-w2', 'ed-ext', 'HTTPS', 22),
    ],
  },
  {
    id: 'distributed-db',
    name: 'Distributed Database Architecture',
    shortName: 'Distributed DB',
    category: 'High Availability',
    description:
      'High-read architecture combining a distributed cache tier with a primary database and dual read replicas.',
    nodes: [
      makeNode('dd-client', 'client', 'Global Users', 20, 210, { baseRps: 220 }, 'global'),
      makeNode('dd-lb', 'load_balancer', 'Global Load Balancer', 270, 210, { capacityRps: 1400, baseLatencyMs: 5 }, 'multi-region'),
      makeNode('dd-app1', 'app_server', 'API Cluster East', 540, 110, { capacityRps: 160, baseLatencyMs: 20 }, 'us-east-1'),
      makeNode('dd-app2', 'app_server', 'API Cluster West', 540, 310, { capacityRps: 160, baseLatencyMs: 20 }, 'us-west-2'),
      makeNode('dd-cache', 'cache', 'Distributed Cache', 830, 50, { capacityRps: 2400, baseLatencyMs: 3, cacheHitRate: 0.76 }, 'multi-region'),
      makeNode('dd-primary', 'database', 'Primary Write DB', 830, 210, { capacityRps: 130, baseLatencyMs: 26, maxQueue: 90 }, 'us-east-1'),
      makeNode('dd-rep1', 'database', 'Read Replica 01', 1120, 130, { capacityRps: 180, baseLatencyMs: 18, maxQueue: 110 }, 'us-east-1b'),
      makeNode('dd-rep2', 'database', 'Read Replica 02', 1120, 290, { capacityRps: 180, baseLatencyMs: 22, maxQueue: 110 }, 'us-west-2a'),
    ],
    edges: [
      makeEdge('dde-1', 'dd-client', 'dd-lb', 'HTTPS', 14),
      makeEdge('dde-2', 'dd-lb', 'dd-app1', 'gRPC', 6),
      makeEdge('dde-3', 'dd-lb', 'dd-app2', 'gRPC', 12),
      makeEdge('dde-4', 'dd-app1', 'dd-cache', 'TCP', 2),
      makeEdge('dde-5', 'dd-app2', 'dd-cache', 'TCP', 3),
      makeEdge('dde-6', 'dd-app1', 'dd-primary', 'TCP', 5),
      makeEdge('dde-7', 'dd-app2', 'dd-primary', 'TCP', 16),
      makeEdge('dde-8', 'dd-primary', 'dd-rep1', 'TCP', 6),
      makeEdge('dde-9', 'dd-primary', 'dd-rep2', 'TCP', 18),
    ],
  },
];

export interface ChaosScenarioDefinition {
  id: ChaosScenarioId;
  name: string;
  shortDesc: string;
  mechanism: string;
}

export const CHAOS_SCENARIOS: ChaosScenarioDefinition[] = [
  {
    id: 'traffic_spike',
    name: 'Traffic Spike',
    shortDesc: 'Gradually surges incoming requests to expose CPU saturation and queue buildup.',
    mechanism: 'Ramps traffic multiplier up to 3.2x over simulated ticks.',
  },
  {
    id: 'server_failure',
    name: 'Server Failure',
    shortDesc: 'Takes an application server offline to observe load redistribution and recovery.',
    mechanism: 'Disables a primary app server; load balancer reroutes to healthy peers.',
  },
  {
    id: 'network_latency',
    name: 'Network Latency',
    shortDesc: 'Injects cross-link network delay to reveal P95 spikes and upstream timeouts.',
    mechanism: 'Adds +180ms link delay across network hops.',
  },
  {
    id: 'packet_loss',
    name: 'Packet Loss',
    shortDesc: 'Drops packets in transit across edges to test request success rates.',
    mechanism: 'Drops 14% of packets along active network links.',
  },
  {
    id: 'db_bottleneck',
    name: 'Database Bottleneck',
    shortDesc: 'Slows database query execution to trigger query queue depth and upstream drag.',
    mechanism: 'Multiplies database processing time by 5.5x and shrinks effective pool throughput.',
  },
  {
    id: 'cascading_failure',
    name: 'Cascading Failure',
    shortDesc: 'Propagates downstream faults upstream through dependent services lacking circuit breakers.',
    mechanism: 'Triggers downstream dependency stress that exhausts upstream server pools.',
  },
];

# ChaosLab — Distributed Systems Simulator

**ChaosLab** is an interactive, client-side distributed systems simulator built for exploring how modern infrastructure topologies behave under traffic surges, server failures, network latency, packet loss, database bottlenecks, and cascading failures.

> **Educational Simulation Notice:** All traffic flows, utilization numbers, latency measurements, and incident reports in ChaosLab are locally simulated for learning and architectural analysis. ChaosLab does not connect to or test real production infrastructure.

---

## Core Capabilities

- **Interactive Topology Editor (`System Designer`)**
  - Drag-and-drop or click-to-add infrastructure components: Client Traffic, API Gateway, Load Balancer, Application Servers, Cache Nodes, Database Nodes, Message Queues, and External Services.
  - Visually connect and disconnect nodes, edit node capacity, base latency, max queue depth, timeouts, cache hit rate, circuit breaker protection, and per-link latency/packet loss.
  - Live animated traffic flow with SVG data packets whose speed and density respond directly to simulated RPS, network latency, and dropped packets.

- **Deterministic Client-Side Simulation Engine (`Simulation Lab`)**
  - Graph-traversal tick engine modeling load-balancer failover, cache read-offloading (and cache-miss database stampedes), M/M/1-style queueing delay, request timeouts, and upstream cascading failure propagation.
  - **Six combinable chaos scenarios:**
    1. **Traffic Spike** — Progressive load surge exposing CPU saturation and queue buildup.
    2. **Server Failure** — Disables servers to demonstrate load redistribution and recovery when restored.
    3. **Network Latency** — Injects cross-link delay showing elevated Avg/P95 latency and timeouts.
    4. **Packet Loss** — Drops packets in transit across edges to test end-to-end request success rates.
    5. **Database Bottleneck** — Multiplies query execution delay and shrinks effective throughput to surface query queue backlogs.
    6. **Cascading Failure** — Propagates downstream dependency failures upstream through services lacking circuit breakers.
  - Fine-grained continuous sliders for traffic intensity, global latency, packet loss, transient failure probability, and database query delay.

- **Prebuilt Architecture Templates**
  - **E-Commerce Microservices** *(loaded by default on launch)*: Client -> API Gateway -> Load Balancer -> 3 App Servers -> Redis Cache + Orders Primary DB + Payment Service.
  - **Basic Three-Tier Architecture**
  - **Microservices Architecture**
  - **Event-Driven Architecture** (with Kafka Message Queue and parallel workers)
  - **Distributed Database Architecture** (with distributed cache, primary DB, and read replicas)

- **Live Observability & Event Timeline (`Observability`)**
  - Real-time simulated telemetry charts for Throughput vs. Failed RPS, Avg vs. P95 Latency, and Queue Depth vs. Error Rate.
  - Component Telemetry Matrix showing live CPU, memory, queue depth, latency, and dropped requests with inline Disable/Restore node toggles.
  - Searchable, severity-filterable live event stream (`node_started`, `request_routed`, `latency_increased`, `server_overloaded`, `connection_failed`, `request_timed_out`, `cascading_failure`, `node_recovered`, `system_stabilized`).

- **Automated Insights & Resilience Reports (`Reports`)**
  - Automatically generated when pausing a simulation run or manually captured on demand.
  - Includes executive summary, before-vs-peak-vs-final metrics comparison, affected components breakdown, failure propagation trace, bottleneck identification, recovery behavior, and targeted architectural recommendations.

- **Saved Experiments (`Saved Experiments`)**
  - Save, search, restore, duplicate, delete, and export/import experiment topologies and chaos configurations via browser `localStorage` and JSON.

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite**
- **Tailwind CSS v4**
- **React Flow (`@xyflow/react`)** for interactive topology visualization
- **Recharts** for real-time simulated metrics charts
- **Zustand** for centralized state management
- **Lucide React** for UI icons

---

## Project Structure

```text
src/
├── components/
│   ├── chaos/          # Chaos scenario toggles and fault parameter sliders
│   ├── inspector/      # Selected node & network edge configuration inspector
│   ├── layout/         # Left navigation sidebar and top simulation control bar
│   ├── metrics/        # Collapsible bottom telemetry dock & live event stream
│   └── topology/       # React Flow canvas, custom SystemNode, AnimatedTrafficEdge
├── data/
│   └── templates.ts    # Prebuilt architecture templates, node defaults, scenario metadata
├── engine/
│   ├── simulator.ts    # Deterministic graph-traversal simulation tick engine
│   └── reportGenerator.ts # Post-simulation analysis and recommendation generator
├── pages/
│   ├── OverviewPage.tsx
│   ├── SystemDesignerPage.tsx
│   ├── SimulationLabPage.tsx
│   ├── ObservabilityPage.tsx
│   ├── ReportsPage.tsx
│   └── SavedExperimentsPage.tsx
├── store/
│   └── useSimulationStore.ts # Zustand store + LocalStorage persistence
└── types/
    └── simulation.ts   # Strongly typed topology, telemetry, and report interfaces
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Type Check & Production Build

```bash
npm run lint
npm run build
```

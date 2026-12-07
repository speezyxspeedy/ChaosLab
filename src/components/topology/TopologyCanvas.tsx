import { useCallback, useMemo, useRef, type DragEvent } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeTypes,
  type EdgeTypes,
} from '@xyflow/react';
import { AlertTriangle } from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { NodeType, SystemNode } from '../../types/simulation';
import { AnimatedTrafficEdge } from './AnimatedTrafficEdge';
import { SystemNodeComponent } from './SystemNode';

interface TopologyCanvasProps {
  compact?: boolean;
}

function TopologyCanvasInner({ compact = false }: TopologyCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();

  const nodes = useSimulationStore((s) => s.nodes);
  const edges = useSimulationStore((s) => s.edges);
  const onNodesChange = useSimulationStore((s) => s.onNodesChange);
  const onEdgesChange = useSimulationStore((s) => s.onEdgesChange);
  const onConnect = useSimulationStore((s) => s.onConnect);
  const selectNode = useSimulationStore((s) => s.selectNode);
  const selectEdge = useSimulationStore((s) => s.selectEdge);
  const addNode = useSimulationStore((s) => s.addNode);
  const validationIssues = useSimulationStore((s) => s.validationIssues);
  const activeTemplateId = useSimulationStore((s) => s.activeTemplateId);

  const nodeTypes: NodeTypes = useMemo(
    () => ({
      systemNode: SystemNodeComponent,
    }),
    []
  );

  const edgeTypes: EdgeTypes = useMemo(
    () => ({
      animatedTraffic: AnimatedTrafficEdge,
    }),
    []
  );

  const onDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const nodeType = event.dataTransfer.getData(
        'application/chaoslab-node-type'
      ) as NodeType;
      if (!nodeType) return;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      addNode(nodeType, { x: position.x - 108, y: position.y - 45 });
    },
    [screenToFlowPosition, addNode]
  );

  const miniMapNodeColor = useCallback((node: SystemNode) => {
    const status = node.data?.runtime?.status;
    if (status === 'failed') return '#EF4444';
    if (status === 'overloaded') return '#F97316';
    if (status === 'degraded') return '#F59E0B';
    return '#10B981';
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="relative h-full w-full bg-[#090C10]"
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <ReactFlow
        key={activeTemplateId}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={(_, node) => selectNode(node.id)}
        onEdgeClick={(_, edge) => selectEdge(edge.id)}
        onPaneClick={() => {
          selectNode(null);
          selectEdge(null);
        }}
        fitView
        fitViewOptions={{ padding: 0.16, maxZoom: 1.05 }}
        minZoom={0.3}
        maxZoom={1.8}
        deleteKeyCode={['Backspace', 'Delete']}
        defaultEdgeOptions={{ type: 'animatedTraffic' }}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Lines}
          gap={28}
          size={1}
          color="#131B26"
        />
        <Controls showInteractive={false} position="bottom-left" />
        {!compact && (
          <MiniMap
            position="bottom-right"
            nodeColor={miniMapNodeColor}
            maskColor="rgba(9, 12, 16, 0.72)"
            pannable
            zoomable
          />
        )}
      </ReactFlow>

      {/* Validation issues overlay (only shown when topology has real configuration warnings/errors) */}
      {validationIssues.length > 0 && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex max-w-md flex-col gap-1.5">
          {validationIssues.slice(0, 2).map((issue) => (
            <div
              key={issue.id}
              className={`pointer-events-auto flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${
                issue.severity === 'error'
                  ? 'border-red-500/60 bg-[#1B0E12]/95 text-red-200'
                  : 'border-amber-500/50 bg-[#1A140B]/95 text-amber-200'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Subtle legend in top-right of canvas */}
      <div className="pointer-events-none absolute top-3 right-3 z-10 flex items-center gap-3 rounded-md border border-slate-800/90 bg-[#0D1219]/90 px-3 py-1.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Healthy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          Degraded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          Failed
        </span>
        <span aria-hidden="true" className="text-slate-700">|</span>
        <span className="text-slate-500">Drag handles to connect</span>
      </div>
    </div>
  );
}

export function TopologyCanvas({ compact = false }: TopologyCanvasProps) {
  return (
    <ReactFlowProvider>
      <TopologyCanvasInner compact={compact} />
    </ReactFlowProvider>
  );
}

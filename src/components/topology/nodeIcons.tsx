import {
  Database,
  GitFork,
  Globe,
  Layers,
  Server,
  Shield,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { NodeType } from '../../types/simulation';

export const NODE_TYPE_ICONS: Record<NodeType, LucideIcon> = {
  client: Users,
  api_gateway: Shield,
  load_balancer: GitFork,
  app_server: Server,
  cache: Zap,
  database: Database,
  message_queue: Layers,
  external_service: Globe,
};

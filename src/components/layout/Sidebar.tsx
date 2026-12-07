import {
  Activity,
  Bookmark,
  FileText,
  FlaskConical,
  LayoutDashboard,
  Network,
  X,
} from 'lucide-react';
import { ARCHITECTURE_TEMPLATES } from '../../data/templates';
import { useSimulationStore } from '../../store/useSimulationStore';
import type { NavPage } from '../../types/simulation';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  Icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'designer', label: 'System Designer', Icon: Network },
  { id: 'simulation', label: 'Simulation Lab', Icon: FlaskConical },
  { id: 'observability', label: 'Observability', Icon: Activity },
  { id: 'reports', label: 'Reports', Icon: FileText },
  { id: 'experiments', label: 'Saved Experiments', Icon: Bookmark },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const activePage = useSimulationStore((s) => s.activePage);
  const setActivePage = useSimulationStore((s) => s.setActivePage);
  const activeTemplateId = useSimulationStore((s) => s.activeTemplateId);
  const loadTemplate = useSimulationStore((s) => s.loadTemplate);
  const reportsCount = useSimulationStore((s) => s.reports.length);
  const savedCount = useSimulationStore((s) => s.savedExperiments.length);

  const handleNav = (id: NavPage) => {
    setActivePage(id);
    onCloseMobile();
  };

  const handleTemplateSelect = (id: string) => {
    loadTemplate(id, true);
    if (activePage !== 'designer' && activePage !== 'simulation') {
      setActivePage('simulation');
    }
    onCloseMobile();
  };

  const content = (
    <div className="flex h-full w-[240px] flex-col border-r border-slate-800/90 bg-[#0C1016]">
      {/* Brand Lockup */}
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-slate-800/90 px-4">
        <button
          type="button"
          onClick={() => handleNav('simulation')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-950/50 text-cyan-400">
            <Network className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-bold tracking-tight text-slate-100 whitespace-nowrap">
            ChaosLab
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded p-1 text-slate-400 hover:text-slate-100 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 px-2 text-[11px] font-medium text-slate-500">
          Workspace
        </div>
        <nav className="space-y-0.5" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activePage === id;
            const trailingCount =
              id === 'reports' && reportsCount > 0
                ? reportsCount
                : id === 'experiments' && savedCount > 0
                ? savedCount
                : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#151E2B] text-cyan-300'
                    : 'text-slate-400 hover:bg-[#111822] hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {trailingCount !== null && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {trailingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Architecture Templates */}
        <div className="mt-6 border-t border-slate-800/80 pt-5">
          <div className="mb-2 px-2 text-[11px] font-medium text-slate-500">
            Architecture Templates
          </div>
          <div className="space-y-1">
            {ARCHITECTURE_TEMPLATES.map((tpl) => {
              const selected = activeTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleTemplateSelect(tpl.id)}
                  className={`w-full rounded-md px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[#131B26] text-slate-100'
                      : 'text-slate-400 hover:bg-[#111720] hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium">
                      {tpl.shortName}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
                      {tpl.nodes.length}n
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {tpl.category}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Honest Educational Notice */}
      <div className="border-t border-slate-800/80 px-4 py-3 text-[11px] leading-relaxed text-slate-500">
        Educational distributed systems simulator. All traffic and telemetry metrics are locally simulated.
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden h-full shrink-0 lg:block">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}

import { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ObservabilityPage } from './pages/ObservabilityPage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { SavedExperimentsPage } from './pages/SavedExperimentsPage';
import { SimulationLabPage } from './pages/SimulationLabPage';
import { SystemDesignerPage } from './pages/SystemDesignerPage';
import { useSimulationStore } from './store/useSimulationStore';

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activePage = useSimulationStore((s) => s.activePage);
  const runState = useSimulationStore((s) => s.runState);
  const stepTick = useSimulationStore((s) => s.stepTick);
  const toastMessage = useSimulationStore((s) => s.toastMessage);
  const clearToast = useSimulationStore((s) => s.clearToast);

  // Deterministic client-side simulation event loop with strict cleanup
  useEffect(() => {
    if (runState !== 'running') return;
    // Trigger an immediate first tick if simulation just started from idle
    if (useSimulationStore.getState().tick === 0) {
      stepTick();
    }
    const intervalId = window.setInterval(() => {
      stepTick();
    }, 900);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [runState, stepTick]);

  // Auto-dismiss transient toast notifications
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      clearToast();
    }, 3200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [toastMessage, clearToast]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090C10] text-slate-100">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {activePage === 'overview' && <OverviewPage />}
          {activePage === 'designer' && <SystemDesignerPage />}
          {activePage === 'simulation' && <SimulationLabPage />}
          {activePage === 'observability' && <ObservabilityPage />}
          {activePage === 'reports' && <ReportsPage />}
          {activePage === 'experiments' && <SavedExperimentsPage />}

          {/* Non-blocking status toast */}
          {toastMessage && (
            <div
              role="status"
              className="pointer-events-none fixed right-5 bottom-5 z-50 rounded-md border border-cyan-500/40 bg-[#0F1722] px-3.5 py-2 text-xs font-medium text-cyan-100 shadow-lg"
            >
              {toastMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

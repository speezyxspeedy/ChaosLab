import { useState } from 'react';
import {
  BookmarkPlus,
  FileBarChart2,
  Menu,
  Pause,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { useSimulationStore } from '../../store/useSimulationStore';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const projectName = useSimulationStore((s) => s.projectName);
  const setProjectName = useSimulationStore((s) => s.setProjectName);
  const architectureName = useSimulationStore((s) => s.architectureName);
  const runState = useSimulationStore((s) => s.runState);
  const tick = useSimulationStore((s) => s.tick);
  const activeScenariosCount = useSimulationStore(
    (s) => s.chaos.activeScenarios.length
  );

  const startSimulation = useSimulationStore((s) => s.startSimulation);
  const pauseSimulation = useSimulationStore((s) => s.pauseSimulation);
  const resumeSimulation = useSimulationStore((s) => s.resumeSimulation);
  const resetSimulation = useSimulationStore((s) => s.resetSimulation);
  const captureReport = useSimulationStore((s) => s.captureReport);
  const saveExperiment = useSimulationStore((s) => s.saveExperiment);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [expName, setExpName] = useState('');
  const [expDesc, setExpDesc] = useState('');

  const openSaveModal = () => {
    setExpName(projectName);
    setExpDesc('');
    setSaveModalOpen(true);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveExperiment(expName, expDesc);
    setSaveModalOpen(false);
  };

  return (
    <>
      <header className="flex h-13 shrink-0 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0D1219] px-4">
        {/* Zone 1: Project Identity & Context */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
            className="w-44 truncate rounded bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-100 outline-none transition-colors hover:bg-slate-800/60 focus:bg-slate-900 focus:ring-1 focus:ring-cyan-500 sm:w-64"
          />

          <div className="hidden items-center gap-2 text-xs text-slate-500 xl:flex whitespace-nowrap">
            <span aria-hidden="true">/</span>
            <span>{architectureName}</span>
            <span aria-hidden="true">·</span>
            <span>Simulated Environment</span>
          </div>
        </div>

        {/* Zone 2: Live Simulation State */}
        <div className="hidden items-center gap-2.5 text-xs md:flex whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5 font-medium">
            {runState === 'running' && (
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
            )}
            <span
              className={
                runState === 'running'
                  ? 'text-emerald-400'
                  : runState === 'paused'
                  ? 'text-amber-400'
                  : 'text-slate-400'
              }
            >
              {runState === 'running'
                ? 'Running'
                : runState === 'paused'
                ? 'Paused'
                : 'Idle'}
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-700">·</span>
          <span className="font-mono text-slate-300 tabular-nums">
            T+{String(Math.floor(tick / 60)).padStart(2, '0')}:
            {String(tick % 60).padStart(2, '0')}s
          </span>
          {activeScenariosCount > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-700">·</span>
              <span className="text-amber-400">
                {activeScenariosCount} fault{activeScenariosCount > 1 ? 's' : ''} active
              </span>
            </>
          )}
        </div>

        {/* Zone 3: Simulation Transport & Save Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {runState === 'running' ? (
            <button
              type="button"
              onClick={pauseSimulation}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25 whitespace-nowrap shrink-0"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : runState === 'paused' ? (
            <button
              type="button"
              onClick={resumeSimulation}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startSimulation}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Start Simulation</span>
            </button>
          )}

          <button
            type="button"
            onClick={resetSimulation}
            title="Reset simulation metrics and faults"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#131A24] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => captureReport(true)}
            title="Generate analysis report from current run"
            className="hidden items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#131A24] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 sm:inline-flex whitespace-nowrap shrink-0"
          >
            <FileBarChart2 className="h-3.5 w-3.5 text-cyan-400" />
            <span>Report</span>
          </button>

          <button
            type="button"
            onClick={openSaveModal}
            title="Save experiment configuration to LocalStorage"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-[#131A24] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100 whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden md:inline">Save</span>
          </button>
        </div>
      </header>

      {/* Save Experiment Modal */}
      {saveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-700 bg-[#0F141B] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Save Experiment
              </h2>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSubmit} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="exp-name"
                  className="text-xs font-medium text-slate-300"
                >
                  Experiment Name
                </label>
                <input
                  id="exp-name"
                  type="text"
                  required
                  value={expName}
                  onChange={(e) => setExpName(e.target.value)}
                  placeholder="e.g. Black Friday Traffic Spike + DB Slowdown"
                  className="w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="exp-desc"
                  className="text-xs font-medium text-slate-300"
                >
                  Hypothesis / Notes
                </label>
                <textarea
                  id="exp-desc"
                  rows={3}
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Describe what failure modes or recovery behaviors you are testing..."
                  className="w-full rounded-md border border-slate-700 bg-[#090C10] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveModalOpen(false)}
                  className="rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Save to LocalStorage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

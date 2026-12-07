import { useMemo, useState } from 'react';
import {
  Bookmark,
  Copy,
  Download,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CHAOS_SCENARIOS } from '../data/templates';
import { useSimulationStore } from '../store/useSimulationStore';
import type { SavedExperiment } from '../types/simulation';

export function SavedExperimentsPage() {
  const savedExperiments = useSimulationStore((s) => s.savedExperiments);
  const projectName = useSimulationStore((s) => s.projectName);
  const saveExperiment = useSimulationStore((s) => s.saveExperiment);
  const loadExperiment = useSimulationStore((s) => s.loadExperiment);
  const duplicateExperiment = useSimulationStore((s) => s.duplicateExperiment);
  const deleteExperiment = useSimulationStore((s) => s.deleteExperiment);
  const importExperimentJson = useSimulationStore((s) => s.importExperimentJson);

  const [search, setSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [nameInput, setNameInput] = useState(projectName);
  const [descInput, setDescInput] = useState('');

  const [showImportModal, setShowImportModal] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedExperiments;
    return savedExperiments.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.architectureName.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
    );
  }, [savedExperiments, search]);

  const handleSaveCurrent = (e: React.FormEvent) => {
    e.preventDefault();
    saveExperiment(nameInput, descInput);
    setShowCreateForm(false);
    setDescInput('');
  };

  const handleExport = (exp: SavedExperiment) => {
    const blob = new Blob([JSON.stringify(exp, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.chaoslab.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = importExperimentJson(importJson);
    if (!res.ok) {
      setImportError(res.error ?? 'Import failed.');
      return;
    }
    setImportError(null);
    setImportJson('');
    setShowImportModal(false);
  };

  return (
    <div className="h-full overflow-y-auto bg-[#090C10] px-6 py-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-100">
              Saved Experiments
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Persist custom topologies, node parameters, and chaos fault configurations in browser LocalStorage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setImportError(null);
                setShowImportModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#111722] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600"
            >
              <Upload className="h-3.5 w-3.5 text-cyan-400" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNameInput(projectName);
                setShowCreateForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save Current Lab</span>
            </button>
          </div>
        </div>

        {/* Inline Quick Save Form */}
        {showCreateForm && (
          <form
            onSubmit={handleSaveCurrent}
            className="space-y-3 rounded-lg border border-cyan-500/40 bg-[#0F1620] p-4"
          >
            <div className="text-xs font-semibold text-slate-100">
              Snapshot Current Topology & Chaos Configuration
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Experiment name"
                className="rounded-md border border-slate-700 bg-[#090C10] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
              />
              <input
                type="text"
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Optional hypothesis or notes"
                className="rounded-md border border-slate-700 bg-[#090C10] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-500"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Save Snapshot
              </button>
            </div>
          </form>
        )}

        {/* Search Bar */}
        {savedExperiments.length > 0 && (
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved experiments..."
              className="w-full rounded-md border border-slate-800 bg-[#0F141B] py-2 pr-3 pl-8 text-xs text-slate-200 outline-none focus:border-cyan-500"
            />
          </div>
        )}

        {/* Saved List or Empty State */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#0D1219] px-6 py-16 text-center">
            <Bookmark className="mb-3 h-8 w-8 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-200">
              {savedExperiments.length === 0
                ? 'No saved experiments yet'
                : 'No matching experiments found'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              {savedExperiments.length === 0
                ? 'Save your current distributed topology and fault injection parameters to compare architectures or revisit failure drills later.'
                : 'Try clearing your search filter.'}
            </p>
            {savedExperiments.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setNameInput(projectName);
                  setShowCreateForm(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Save Current Topology</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800/90 bg-[#0F141B]">
            {filtered.map((exp) => (
              <div
                key={exp.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">
                      {exp.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      {exp.architectureName} · {exp.nodes.length} nodes ·{' '}
                      {exp.edges.length} links · Saved {exp.savedAt}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{exp.description}</p>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500 tabular-nums">
                    <span>Traffic {exp.chaosConfig.trafficIntensity.toFixed(1)}x</span>
                    <span>Latency +{exp.chaosConfig.globalLatencyMs}ms</span>
                    <span>Loss {exp.chaosConfig.packetLossPct}%</span>
                    {exp.chaosConfig.activeScenarios.length > 0 && (
                      <span className="font-sans text-amber-400">
                        {exp.chaosConfig.activeScenarios
                          .map(
                            (id) =>
                              CHAOS_SCENARIOS.find((s) => s.id === id)?.name ??
                              id
                          )
                          .join(', ')}
                      </span>
                    )}
                    {exp.lastReport && (
                      <span className="text-cyan-400">
                        Last Avail {exp.lastReport.finalMetrics.availabilityPct.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadExperiment(exp.id)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                  >
                    <Play className="h-3 w-3" />
                    <span>Load</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(exp)}
                    title="Export JSON"
                    className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-600 hover:text-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateExperiment(exp.id)}
                    title="Duplicate"
                    className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-slate-600 hover:text-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteExperiment(exp.id)}
                    title="Delete"
                    className="rounded-md border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:border-red-500/60 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Import JSON Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-700 bg-[#0F141B] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Import Experiment JSON
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded p-1 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="mt-4 space-y-3">
              <textarea
                rows={7}
                required
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='Paste exported ChaosLab JSON here...'
                className="w-full rounded-md border border-slate-700 bg-[#090C10] p-3 font-mono text-xs text-slate-200 outline-none focus:border-cyan-500"
              />
              {importError && (
                <div className="text-xs text-red-400">{importError}</div>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-cyan-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

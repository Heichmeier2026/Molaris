import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { SingleDilutionCalculator } from './components/SingleDilutionCalculator';
import { SerialDilutionCalculator } from './components/SerialDilutionCalculator';
import { SolidReagentCalculator } from './components/SolidReagentCalculator';
import { MasterMixCalculator } from './components/MasterMixCalculator';
import { ReagentDatabaseModal } from './components/ReagentDatabaseModal';
import { SolutionLabelModal } from './components/SolutionLabelModal';
import { HistoryDrawer } from './components/HistoryDrawer';
import { ChemicalReagent, SavedDilutionRecord } from './types/dilution';
import { FlaskConical, HelpCircle, Layers, Check, Atom } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'single' | 'serial' | 'solid' | 'mastermix'>('single');

  // Dark mode state
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('molaris_theme');
      if (stored) return stored === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('molaris_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('molaris_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Modals state
  const [isReagentModalOpen, setIsReagentModalOpen] = useState(false);
  const [activeReagent, setActiveReagent] = useState<ChemicalReagent | undefined>(undefined);

  const [labelModalData, setLabelModalData] = useState<{
    isOpen: boolean;
    solutionName: string;
    concentration: string;
    volume: string;
    preparationDetails: string;
    storageCondition?: string;
    hazards?: string[];
  }>({
    isOpen: false,
    solutionName: '',
    concentration: '',
    volume: '',
    preparationDetails: '',
  });

  // History / Notebook state
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyRecords, setHistoryRecords] = useState<SavedDilutionRecord[]>(() => {
    try {
      const stored = localStorage.getItem('molaris_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const saveToNotebook = (data: {
    reagentName: string;
    summary: string;
    details: Record<string, any>;
  }) => {
    const newRecord: SavedDilutionRecord = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      reagentName: data.reagentName,
      mode: activeTab,
      summary: data.summary,
      details: data.details,
    };

    const updated = [newRecord, ...historyRecords].slice(0, 50);
    setHistoryRecords(updated);
    try {
      localStorage.setItem('molaris_history', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
    setIsHistoryOpen(true);
  };

  const deleteHistoryRecord = (id: string) => {
    const updated = historyRecords.filter((r) => r.id !== id);
    setHistoryRecords(updated);
    localStorage.setItem('molaris_history', JSON.stringify(updated));
  };

  const clearAllHistory = () => {
    setHistoryRecords([]);
    localStorage.removeItem('molaris_history');
  };

  const loadHistoryRecord = (rec: SavedDilutionRecord) => {
    setActiveTab(rec.mode);
  };

  const openLabelModal = (data: {
    solutionName: string;
    concentration: string;
    volume: string;
    preparationDetails: string;
    storageCondition?: string;
    hazards?: string[];
  }) => {
    setLabelModalData({
      isOpen: true,
      ...data,
    });
  };

  return (
    <div className="min-h-screen bg-slate-100/60 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isDark={isDark}
        toggleTheme={toggleTheme}
        openHistory={() => setIsHistoryOpen(true)}
        historyCount={historyRecords.length}
        openReagentModal={() => setIsReagentModalOpen(true)}
      />

      {/* Main Scientific Console Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        {/* Active Module Stage */}
        {activeTab === 'single' && (
          <SingleDilutionCalculator
            onSaveToNotebook={saveToNotebook}
            onOpenLabelModal={openLabelModal}
            onOpenReagentModal={() => setIsReagentModalOpen(true)}
            activeReagent={activeReagent}
          />
        )}

        {activeTab === 'serial' && (
          <SerialDilutionCalculator onSaveToNotebook={saveToNotebook} />
        )}

        {activeTab === 'solid' && (
          <SolidReagentCalculator
            onSaveToNotebook={saveToNotebook}
            onOpenLabelModal={openLabelModal}
            onOpenReagentModal={() => setIsReagentModalOpen(true)}
            activeReagent={activeReagent}
          />
        )}

        {activeTab === 'mastermix' && (
          <MasterMixCalculator onSaveToNotebook={saveToNotebook} />
        )}

        {/* Stoichiometric & Dilution Reference Quick Guide Strip */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <Atom className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Chemistry Laboratory Reference & Fundamental Equations
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-mono">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-semibold">
                Dilution Law
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5 block">
                C₁V₁ = C₂V₂
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block mt-1">
                Conservation of solute moles: n₁ = n₂
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-semibold">
                Solid Solute Mass
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5 block">
                m = M × V × MW
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block mt-1">
                Mass (g) = Molarity (mol/L) × Vol (L) × MW
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-semibold">
                Dilution Factor (DF)
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5 block">
                DF = C₁ / C₂ = V₂ / V₁
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block mt-1">
                e.g., 10 mL into 100 mL = 1:10 (10X)
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
              <span className="text-[10px] uppercase text-slate-500 dark:text-slate-400 block font-semibold">
                Concentration Equivalence
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5 block">
                1 % (w/v) = 10 g/L
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block mt-1">
                1 mg/mL = 1 g/L · 1 mM = 10⁻³ M
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Molaris
            </span>
            <span aria-hidden="true">·</span>
            <span>Chemical Concentration & Dilution Workbench</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <span>Calibrated TC 20°C</span>
            <span aria-hidden="true">·</span>
            <span>ASTM Class-A Tolerances</span>
          </div>
        </div>
      </footer>

      {/* Reagent Database Modal */}
      <ReagentDatabaseModal
        isOpen={isReagentModalOpen}
        onClose={() => setIsReagentModalOpen(false)}
        onSelectReagent={(reagent) => setActiveReagent(reagent)}
        selectedReagentId={activeReagent?.id}
      />

      {/* Solution Label Modal */}
      <SolutionLabelModal
        isOpen={labelModalData.isOpen}
        onClose={() => setLabelModalData((prev) => ({ ...prev, isOpen: false }))}
        solutionName={labelModalData.solutionName}
        concentration={labelModalData.concentration}
        volume={labelModalData.volume}
        preparationDetails={labelModalData.preparationDetails}
        storageCondition={labelModalData.storageCondition}
        hazards={labelModalData.hazards}
      />

      {/* History / Notebook Drawer */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        records={historyRecords}
        onLoadRecord={loadHistoryRecord}
        onDeleteRecord={deleteHistoryRecord}
        onClearAll={clearAllHistory}
      />
    </div>
  );
}

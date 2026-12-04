import React from 'react';
import { Sun, Moon, BookOpen, FlaskConical } from 'lucide-react';

interface HeaderProps {
  activeTab: 'single' | 'serial' | 'solid' | 'mastermix';
  setActiveTab: (tab: 'single' | 'serial' | 'solid' | 'mastermix') => void;
  isDark: boolean;
  toggleTheme: () => void;
  openHistory: () => void;
  historyCount: number;
  openReagentModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isDark,
  toggleTheme,
  openHistory,
  historyCount,
  openReagentModal,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single line, single element) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 flex items-center justify-center shadow-xs">
            <FlaskConical className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Molaris Dilution
          </span>
        </div>

        {/* Zone 2: Navigation Links / Module Modes */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <button
            onClick={() => setActiveTab('single')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 relative ${
              activeTab === 'single'
                ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Stock Dilution (C₁V₁)
            {activeTab === 'single' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-600 dark:bg-cyan-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('serial')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 relative ${
              activeTab === 'serial'
                ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Serial Dilutions
            {activeTab === 'serial' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-600 dark:bg-cyan-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('solid')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 relative ${
              activeTab === 'solid'
                ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Solid Reagent Prep
            {activeTab === 'solid' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-600 dark:bg-cyan-400 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('mastermix')}
            className={`whitespace-nowrap shrink-0 transition-colors py-1 relative ${
              activeTab === 'mastermix'
                ? 'text-cyan-600 dark:text-cyan-400 font-semibold'
                : 'hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Buffer Master Mix
            {activeTab === 'mastermix' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-cyan-600 dark:bg-cyan-400 rounded-full" />
            )}
          </button>
        </nav>

        {/* Zone 3: Primary Action & Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={openReagentModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Reagent Library</span>
          </button>

          <button
            onClick={openHistory}
            className="relative flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            title="Lab Notebook History"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Notebook</span>
            {historyCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-cyan-600 text-white text-[10px] font-mono flex items-center justify-center font-bold">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation tab strip */}
      <div className="flex md:hidden border-t border-slate-200 dark:border-slate-800 overflow-x-auto px-4 py-2 gap-2 bg-slate-50 dark:bg-slate-900/50">
        <button
          onClick={() => setActiveTab('single')}
          className={`px-3 py-1 text-xs rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'single'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Stock (C₁V₁)
        </button>
        <button
          onClick={() => setActiveTab('serial')}
          className={`px-3 py-1 text-xs rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'serial'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Serial Dilution
        </button>
        <button
          onClick={() => setActiveTab('solid')}
          className={`px-3 py-1 text-xs rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'solid'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Solid Reagent
        </button>
        <button
          onClick={() => setActiveTab('mastermix')}
          className={`px-3 py-1 text-xs rounded-md whitespace-nowrap font-medium transition-colors ${
            activeTab === 'mastermix'
              ? 'bg-cyan-600 text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          Buffer Mix
        </button>
      </div>
    </header>
  );
};

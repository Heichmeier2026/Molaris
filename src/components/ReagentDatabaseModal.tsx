import React, { useState, useMemo } from 'react';
import { Search, X, Check, FlaskConical, AlertTriangle, ShieldCheck } from 'lucide-react';
import { COMMON_REAGENTS } from '../data/reagents';
import { ChemicalReagent } from '../types/dilution';

interface ReagentDatabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectReagent: (reagent: ChemicalReagent) => void;
  selectedReagentId?: string;
}

export const ReagentDatabaseModal: React.FC<ReagentDatabaseModalProps> = ({
  isOpen,
  onClose,
  onSelectReagent,
  selectedReagentId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = [
    'All',
    'Salts & Minerals',
    'Buffers',
    'Biochemicals',
    'Antibiotics',
    'Detergents & Solvents',
    'Acids & Bases',
    'Stains & Indicators',
  ];

  const filteredReagents = useMemo(() => {
    return COMMON_REAGENTS.filter((r) => {
      const matchesSearch =
        r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.formula.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.cas && r.cas.includes(searchQuery));
      const matchesCategory = selectedCategory === 'All' || r.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, selectedCategory]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <FlaskConical className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Laboratory Reagents & Chemicals Library
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by reagent name, chemical formula (e.g., NaCl, Tris, C6H12O6), or CAS number..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-cyan-500 transition-all"
              autoFocus
            />
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-semibold shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* List of Reagents */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {filteredReagents.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-sm">
              No chemical reagents matched "{searchQuery}". You can also enter a custom formula or MW in the calculator.
            </div>
          ) : (
            filteredReagents.map((reagent) => {
              const isSelected = selectedReagentId === reagent.id;
              return (
                <div
                  key={reagent.id}
                  onClick={() => {
                    onSelectReagent(reagent);
                    onClose();
                  }}
                  className={`group p-3.5 rounded-lg border cursor-pointer transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50/50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-slate-100 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                        {reagent.name}
                      </span>
                      {isSelected && (
                        <span className="text-xs text-cyan-600 dark:text-cyan-400 font-medium flex items-center gap-0.5">
                          <Check className="w-3.5 h-3.5" /> Selected
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
                      <span>Formula: {reagent.formula}</span>
                      <span aria-hidden="true">·</span>
                      <span>MW: {reagent.molecularWeight.toFixed(2)} g/mol</span>
                      {reagent.cas && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>CAS: {reagent.cas}</span>
                        </>
                      )}
                    </div>
                    {reagent.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {reagent.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 self-end md:self-center shrink-0">
                    {reagent.defaultStockConc && (
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block">Typical Stock</span>
                        <span className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {reagent.defaultStockConc} {reagent.defaultStockUnit}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800 group-hover:bg-cyan-600 group-hover:text-white dark:group-hover:bg-cyan-500 dark:group-hover:text-slate-950 text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      Use Reagent
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{filteredReagents.length} reagents in library</span>
          <span>You can also enter custom molecular weights or raw formulas</span>
        </div>
      </div>
    </div>
  );
};

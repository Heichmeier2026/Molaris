import React from 'react';
import { History, X, Trash2, ArrowUpRight, Copy, Check } from 'lucide-react';
import { SavedDilutionRecord } from '../types/dilution';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  records: SavedDilutionRecord[];
  onLoadRecord: (record: SavedDilutionRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  records,
  onLoadRecord,
  onDeleteRecord,
  onClearAll,
}) => {
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopySummary = (rec: SavedDilutionRecord) => {
    navigator.clipboard.writeText(`${rec.reagentName}: ${rec.summary}`);
    setCopiedId(rec.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Calculation History & Lab Log
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List of saved records */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {records.length === 0 ? (
            <div className="text-center py-16 text-slate-400 dark:text-slate-500 text-xs">
              No saved dilution records yet. Click "Save to Notebook" on any calculation to log it here.
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                      {rec.reagentName}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {new Date(rec.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {new Date(rec.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {rec.mode}
                  </span>
                </div>

                <div className="text-xs text-slate-700 dark:text-slate-200 font-mono bg-white dark:bg-slate-900 p-2 rounded border border-slate-200/80 dark:border-slate-800">
                  {rec.summary}
                </div>

                {rec.notes && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                    "{rec.notes}"
                  </p>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopySummary(rec)}
                      className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 flex items-center gap-1 text-[11px] transition-colors"
                    >
                      {copiedId === rec.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === rec.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      onClick={() => onDeleteRecord(rec.id)}
                      className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1"
                      title="Delete record"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    onClick={() => {
                      onLoadRecord(rec);
                      onClose();
                    }}
                    className="flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-medium hover:underline text-[11px]"
                  >
                    <span>Load</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        {records.length > 0 && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs">
            <span className="text-slate-500">{records.length} saved entries</span>
            <button
              onClick={onClearAll}
              className="text-rose-600 dark:text-rose-400 hover:underline font-medium text-xs"
            >
              Clear Log
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

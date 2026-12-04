import React, { useState } from 'react';
import { Printer, X, Download, ShieldAlert, Calendar, User, Thermometer } from 'lucide-react';

interface SolutionLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  solutionName: string;
  concentration: string;
  volume: string;
  preparationDetails: string;
  storageCondition?: string;
  hazards?: string[];
}

export const SolutionLabelModal: React.FC<SolutionLabelModalProps> = ({
  isOpen,
  onClose,
  solutionName,
  concentration,
  volume,
  preparationDetails,
  storageCondition = 'Room Temp',
  hazards = [],
}) => {
  const [preparerName, setPreparerName] = useState('Lab Chemist');
  const [prepDate, setPrepDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().split('T')[0];
  });
  const [lotNumber, setLotNumber] = useState(() => `LOT-${Math.floor(100000 + Math.random() * 900000)}`);
  const [selectedStorage, setSelectedStorage] = useState(storageCondition);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Laboratory Solution Bottle Label
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Standardized laboratory reagent container label
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Label Metadata Controls */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                Prepared By (Initials / Name)
              </label>
              <input
                type="text"
                value={preparerName}
                onChange={(e) => setPreparerName(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                Storage Condition
              </label>
              <select
                value={selectedStorage}
                onChange={(e) => setSelectedStorage(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200"
              >
                <option value="Room Temp (15–25°C)">Room Temp (15–25°C)</option>
                <option value="4°C Refrigerated">4°C Refrigerated</option>
                <option value="-20°C Freezer">-20°C Freezer</option>
                <option value="Protect from Light">Protect from Light</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                Date Prepared
              </label>
              <input
                type="date"
                value={prepDate}
                onChange={(e) => setPrepDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 dark:text-slate-400 font-medium mb-1">
                Expiration / Re-test Date
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200 font-mono"
              />
            </div>
          </div>

          {/* Printable Label Preview Box */}
          <div>
            <span className="text-xs uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 block mb-2 font-semibold">
              Printable Bottle Label Preview (4" x 2.5" format)
            </span>
            <div
              id="printable-label"
              className="bg-white text-slate-900 border-2 border-slate-900 rounded-lg p-4 font-sans shadow-md select-text"
            >
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-2 mb-2">
                <div>
                  <h3 className="text-lg font-bold tracking-tight text-slate-950 uppercase leading-none">
                    {solutionName || 'Chemical Solution'}
                  </h3>
                  <div className="text-xs font-mono font-bold text-cyan-800 mt-1">
                    TARGET: {concentration} ({volume})
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-slate-600">
                    LAB USE ONLY
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 font-semibold">
                    {lotNumber}
                  </div>
                </div>
              </div>

              {/* Recipe instructions / details on label */}
              <div className="text-xs text-slate-700 font-mono mb-3 bg-slate-50 p-2 rounded border border-slate-200">
                <span className="font-semibold block text-[10px] uppercase text-slate-500">
                  Preparation Aliquot:
                </span>
                {preparationDetails}
              </div>

              {/* Grid of metadata on label */}
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono border-t border-slate-300 pt-2 text-slate-800">
                <div>
                  <span className="text-slate-500">PREP DATE: </span>
                  <span className="font-bold">{prepDate}</span>
                </div>
                <div>
                  <span className="text-slate-500">EXPIRES: </span>
                  <span className="font-bold">{expiryDate}</span>
                </div>
                <div>
                  <span className="text-slate-500">PREPARED BY: </span>
                  <span className="font-bold">{preparerName}</span>
                </div>
                <div>
                  <span className="text-slate-500">STORAGE: </span>
                  <span className="font-bold">{selectedStorage}</span>
                </div>
              </div>

              {/* GHS warning bar if applicable */}
              {hazards.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-red-300 flex items-center gap-1.5 text-[10px] font-semibold text-red-700">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>HAZARD: {hazards.join(', ')}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
          <span className="text-xs text-slate-500">Ready for label printer or Avery sheet</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-md transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-cyan-500 dark:text-slate-950 rounded-lg hover:bg-slate-800 dark:hover:bg-cyan-400 transition-colors shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Label</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

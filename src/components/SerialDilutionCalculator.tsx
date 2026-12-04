import React, { useState, useMemo } from 'react';
import {
  Pipette,
  Layers,
  Copy,
  Check,
  BookmarkPlus,
  Download,
  Info,
  TrendingDown,
  ArrowRight,
} from 'lucide-react';
import { ConcentrationUnit, VolumeUnit, SerialDilutionStep } from '../types/dilution';
import { formatPrecision } from '../utils/chemistry';

interface SerialDilutionCalculatorProps {
  onSaveToNotebook: (data: {
    reagentName: string;
    summary: string;
    details: Record<string, any>;
  }) => void;
}

export const SerialDilutionCalculator: React.FC<SerialDilutionCalculatorProps> = ({
  onSaveToNotebook,
}) => {
  const [reagentName, setReagentName] = useState('Bovine Serum Albumin (BSA) Standard');
  const [initialConc, setInitialConc] = useState<number | ''>(2000);
  const [concUnit, setConcUnit] = useState<ConcentrationUnit>('ug/mL');

  // Dilution method: by factor or by volumes
  const [method, setMethod] = useState<'factor' | 'volumes'>('factor');
  const [dilutionFactor, setDilutionFactor] = useState<number>(2); // 1:2 default (two-fold)
  const [totalVolPerTube, setTotalVolPerTube] = useState<number>(1000);
  const [volUnit, setVolUnit] = useState<VolumeUnit>('uL');

  const [transferVol, setTransferVol] = useState<number>(500);
  const [diluentVol, setDiluentVol] = useState<number>(500);

  const [numSteps, setNumSteps] = useState<number>(7);
  const [sigFigs, setSigFigs] = useState<number>(4);
  const [discardFinalAliquot, setDiscardFinalAliquot] = useState(true);
  const [hoveredTube, setHoveredTube] = useState<number | null>(null);
  const [copiedTable, setCopiedTable] = useState(false);

  // Quick preset ratios
  const applyPresetRatio = (ratio: number) => {
    setMethod('factor');
    setDilutionFactor(ratio);
    if (ratio === 2) {
      setTransferVol(500);
      setDiluentVol(500);
      setTotalVolPerTube(1000);
    } else if (ratio === 5) {
      setTransferVol(200);
      setDiluentVol(800);
      setTotalVolPerTube(1000);
    } else if (ratio === 10) {
      setTransferVol(100);
      setDiluentVol(900);
      setTotalVolPerTube(1000);
    }
  };

  // Compute calculated transfer and diluent volumes
  const effectiveTransferVol = useMemo(() => {
    if (method === 'volumes') return transferVol;
    return totalVolPerTube / dilutionFactor;
  }, [method, transferVol, totalVolPerTube, dilutionFactor]);

  const effectiveDiluentVol = useMemo(() => {
    if (method === 'volumes') return diluentVol;
    return totalVolPerTube - effectiveTransferVol;
  }, [method, diluentVol, totalVolPerTube, effectiveTransferVol]);

  const effectiveFactor = useMemo(() => {
    if (method === 'factor') return dilutionFactor;
    const total = transferVol + diluentVol;
    return transferVol > 0 ? total / transferVol : 1;
  }, [method, dilutionFactor, transferVol, diluentVol]);

  // Compute series of tubes
  const steps = useMemo<SerialDilutionStep[]>(() => {
    const list: SerialDilutionStep[] = [];
    const c0 = typeof initialConc === 'number' ? initialConc : 0;
    let currentConc = c0;
    let cumulative = 1;

    for (let i = 1; i <= numSteps; i++) {
      if (i === 1) {
        // Tube 1 is undiluted stock standard
        list.push({
          step: 1,
          label: `Tube 1 (Stock)`,
          transferVolume: 0,
          diluentVolume: 0,
          totalVolume: method === 'factor' ? totalVolPerTube : transferVol + diluentVol,
          concentration: c0,
          concentrationFormatted: `${formatPrecision(c0, sigFigs)} ${concUnit}`,
          dilutionFactor: 1,
          cumulativeFactor: 1,
        });
      } else {
        cumulative *= effectiveFactor;
        currentConc = c0 / cumulative;
        const totalInTube =
          i === numSteps && discardFinalAliquot
            ? effectiveDiluentVol
            : effectiveTransferVol + effectiveDiluentVol;

        list.push({
          step: i,
          label: `Tube ${i}`,
          transferVolume: effectiveTransferVol,
          diluentVolume: effectiveDiluentVol,
          totalVolume: totalInTube,
          concentration: currentConc,
          concentrationFormatted: `${formatPrecision(currentConc, sigFigs)} ${concUnit}`,
          dilutionFactor: effectiveFactor,
          cumulativeFactor: cumulative,
        });
      }
    }

    return list;
  }, [
    initialConc,
    concUnit,
    numSteps,
    effectiveFactor,
    effectiveTransferVol,
    effectiveDiluentVol,
    method,
    totalVolPerTube,
    discardFinalAliquot,
    sigFigs,
  ]);

  const handleCopyTable = () => {
    const header = 'Tube\tConcentration\tDilution Ratio\tTransfer Volume\tDiluent Volume\tFinal Volume';
    const rows = steps.map(
      (s) =>
        `${s.label}\t${s.concentrationFormatted}\t1:${s.cumulativeFactor.toFixed(1)}\t${s.transferVolume} ${volUnit}\t${s.diluentVolume} ${volUnit}\t${s.totalVolume} ${volUnit}`
    );
    navigator.clipboard.writeText([header, ...rows].join('\n'));
    setCopiedTable(true);
    setTimeout(() => setCopiedTable(false), 2000);
  };

  const handleSaveNotebook = () => {
    onSaveToNotebook({
      reagentName,
      summary: `${numSteps}-point serial dilution (1:${effectiveFactor.toFixed(1)} series) from ${initialConc} ${concUnit} down to ${formatPrecision(steps[steps.length - 1]?.concentration || 0, sigFigs)} ${concUnit}`,
      details: {
        method,
        ratio: `1:${effectiveFactor.toFixed(1)}`,
        initialConc: `${initialConc} ${concUnit}`,
        finalConc: `${steps[steps.length - 1]?.concentrationFormatted}`,
        transferVol: `${effectiveTransferVol} ${volUnit}`,
        diluentVol: `${effectiveDiluentVol} ${volUnit}`,
        numSteps,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Preset Series Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
          Standard Series:
        </span>
        <button
          onClick={() => applyPresetRatio(2)}
          className={`px-3 py-1 rounded font-mono transition-colors whitespace-nowrap ${
            effectiveFactor === 2
              ? 'bg-cyan-600 text-white font-semibold'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          2-Fold (1:2 Serial)
        </button>
        <button
          onClick={() => applyPresetRatio(5)}
          className={`px-3 py-1 rounded font-mono transition-colors whitespace-nowrap ${
            effectiveFactor === 5
              ? 'bg-cyan-600 text-white font-semibold'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          5-Fold (1:5 Serial)
        </button>
        <button
          onClick={() => applyPresetRatio(10)}
          className={`px-3 py-1 rounded font-mono transition-colors whitespace-nowrap ${
            effectiveFactor === 10
              ? 'bg-cyan-600 text-white font-semibold'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          10-Fold (1:10 Log Scale)
        </button>
        <button
          onClick={() => {
            setReagentName('ELISA Antibody Standard');
            setInitialConc(100);
            setConcUnit('ng/mL');
            applyPresetRatio(3);
          }}
          className="px-3 py-1 rounded font-mono bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap"
        >
          ELISA 3-Fold Standard Curve
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column (5 cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5">
          <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Serial Dilution Configuration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Multi-point calibration curves, microbiology titers, and assay ranges
            </p>
          </div>

          {/* Solute Name */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Sample / Assay Standard Name
            </label>
            <input
              type="text"
              value={reagentName}
              onChange={(e) => setReagentName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {/* Initial Concentration C0 */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Initial Stock Concentration (C₀ - Tube 1)
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                step="any"
                min="0"
                value={initialConc}
                onChange={(e) => setInitialConc(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full min-w-0 flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
              <select
                value={concUnit}
                onChange={(e) => setConcUnit(e.target.value as ConcentrationUnit)}
                className="w-24 shrink-0 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
              >
                <option value="ug/mL">µg/mL</option>
                <option value="mg/mL">mg/mL</option>
                <option value="ng/mL">ng/mL</option>
                <option value="M">M</option>
                <option value="mM">mM</option>
                <option value="uM">µM</option>
                <option value="nM">nM</option>
                <option value="% w/v">% w/v</option>
              </select>
            </div>
          </div>

          {/* Mode Selector: By Factor or By Fixed Aliquots */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Dilution Specification Mode:
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setMethod('factor')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  method === 'factor'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                By Dilution Factor (1:X)
              </button>
              <button
                type="button"
                onClick={() => setMethod('volumes')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  method === 'volumes'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                By Exact Volumes
              </button>
            </div>
          </div>

          {/* Volume Inputs depending on mode */}
          {method === 'factor' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Dilution Factor (1:X)
                </label>
                <input
                  type="number"
                  step="any"
                  min="1.01"
                  value={dilutionFactor}
                  onChange={(e) => setDilutionFactor(Math.max(1.01, parseFloat(e.target.value) || 2))}
                  className="w-full min-w-0 px-3 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Total Volume / Tube
                </label>
                <div className="flex gap-1.5 max-w-[165px]">
                  <input
                    type="number"
                    step="any"
                    min="1"
                    value={totalVolPerTube}
                    onChange={(e) => setTotalVolPerTube(parseFloat(e.target.value) || 1000)}
                    className="w-full min-w-0 flex-1 px-2.5 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={volUnit}
                    onChange={(e) => setVolUnit(e.target.value as VolumeUnit)}
                    className="w-14 shrink-0 px-1 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                  >
                    <option value="uL">µL</option>
                    <option value="mL">mL</option>
                    <option value="L">L</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Transfer Aliquot
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={transferVol}
                    onChange={(e) => setTransferVol(parseFloat(e.target.value) || 100)}
                    className="w-full min-w-0 flex-1 px-2.5 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <span className="px-2 py-2 text-xs font-mono bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-400 flex items-center shrink-0">
                    {volUnit}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Diluent in Tube
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="any"
                    min="0.1"
                    value={diluentVol}
                    onChange={(e) => setDiluentVol(parseFloat(e.target.value) || 900)}
                    className="w-full min-w-0 flex-1 px-2.5 py-2 text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <span className="px-2 py-2 text-xs font-mono bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-400 flex items-center shrink-0">
                    {volUnit}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Number of Tubes Slider */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              <span>Number of Dilution Points / Tubes:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {numSteps} tubes
              </span>
            </div>
            <input
              type="range"
              min="3"
              max="12"
              value={numSteps}
              onChange={(e) => setNumSteps(parseInt(e.target.value, 10))}
              className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400">
              <span>3</span>
              <span>6</span>
              <span>9</span>
              <span>12</span>
            </div>
          </div>

          {/* Checkbox: Discard final aliquot */}
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={discardFinalAliquot}
              onChange={(e) => setDiscardFinalAliquot(e.target.checked)}
              className="rounded text-cyan-600 focus:ring-cyan-500"
            />
            <span>
              Discard {formatPrecision(effectiveTransferVol, sigFigs)} {volUnit} from final tube to keep volumes equal
            </span>
          </label>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveNotebook}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-cyan-600" />
              <span>Log to Notebook</span>
            </button>
            <button
              type="button"
              onClick={handleCopyTable}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              {copiedTable ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-cyan-600" />}
              <span>{copiedTable ? 'Copied Table' : 'Copy Data'}</span>
            </button>
          </div>
        </div>

        {/* Right Stage: Interactive Tube Rack & Calibration Curve (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Visual Test Tube Rack */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Visual Serial Tube Rack (Transfer Guide)
              </span>
              <span className="text-slate-400 font-mono text-[11px]">
                Aliquot: {formatPrecision(effectiveTransferVol, sigFigs)} {volUnit} →
              </span>
            </div>

            {/* Test Tube Rack Display */}
            <div className="flex items-end justify-between gap-2 overflow-x-auto py-6 px-3 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 min-h-[220px]">
              {steps.map((step, idx) => {
                // Calculate opacity gradient based on relative log concentration
                const logRatio = Math.log10(step.cumulativeFactor);
                const maxLog = Math.log10(steps[steps.length - 1].cumulativeFactor || 1);
                const attenuation = maxLog > 0 ? Math.max(0.12, 1 - (logRatio / maxLog) * 0.82) : 1;
                const isHovered = hoveredTube === step.step;

                return (
                  <div
                    key={step.step}
                    onMouseEnter={() => setHoveredTube(step.step)}
                    onMouseLeave={() => setHoveredTube(null)}
                    className="flex flex-col items-center group cursor-pointer transition-transform hover:-translate-y-1 relative"
                  >
                    {/* Transfer Curved Arrow connecting adjacent tubes */}
                    {idx < steps.length - 1 && (
                      <div className="absolute -top-5 left-1/2 w-full flex items-center justify-center pointer-events-none z-10">
                        <svg className="w-10 h-6 overflow-visible" viewBox="0 0 40 24">
                          <path
                            d="M 5 20 Q 20 -4 35 20"
                            fill="none"
                            stroke="#0284c7"
                            strokeWidth="1.6"
                            strokeDasharray="2 2"
                          />
                          <polygon points="33,16 38,22 30,22" fill="#0284c7" />
                        </svg>
                      </div>
                    )}

                    {/* Tube SVG */}
                    <div className="relative w-10 h-28 flex flex-col justify-end">
                      {/* Glass tube outline */}
                      <div
                        className={`absolute inset-0 rounded-b-xl border-2 transition-all ${
                          isHovered
                            ? 'border-cyan-500 shadow-md ring-2 ring-cyan-400/30'
                            : 'border-slate-300 dark:border-slate-750'
                        } bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xs overflow-hidden`}
                      >
                        {/* Liquid column with color attenuation */}
                        <div
                          className="w-full absolute bottom-0 transition-all rounded-b-lg"
                          style={{
                            height: '75%',
                            backgroundColor: `rgba(2, 132, 199, ${attenuation})`,
                          }}
                        >
                          {/* Liquid surface line */}
                          <div className="w-full h-1 bg-cyan-300 opacity-60" />
                        </div>
                      </div>
                    </div>

                    {/* Tube Label & Conc */}
                    <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-2 font-mono">
                      #{step.step}
                    </span>
                    <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      1:{step.cumulativeFactor.toFixed(step.cumulativeFactor >= 100 ? 0 : 1)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Hover details badge */}
            <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-lg border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between">
              <div>
                <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] block">Active Tube Inspector:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {hoveredTube ? `Tube ${hoveredTube}: ${steps[hoveredTube - 1]?.concentrationFormatted}` : `Tube 1 (Stock): ${steps[0]?.concentrationFormatted}`}
                </span>
              </div>
              <div className="text-right text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <span>Cumulative: 1:{steps[(hoveredTube || 1) - 1]?.cumulativeFactor.toFixed(1)}</span>
                <span className="block text-slate-500 dark:text-slate-400">
                  Volume: {steps[(hoveredTube || 1) - 1]?.totalVolume} {volUnit}
                </span>
              </div>
            </div>
          </div>

          {/* Tabular Protocol Breakdown */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-slate-100">
              <span>Per-Tube Pipetting Protocol</span>
              <span className="text-slate-500 dark:text-slate-400 font-mono font-normal">
                {numSteps} total concentration points
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-50 dark:bg-slate-850 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4 font-medium">Tube</th>
                    <th className="py-2.5 px-4 font-medium">Concentration</th>
                    <th className="py-2.5 px-4 font-medium">Dilution</th>
                    <th className="py-2.5 px-4 font-medium">Transfer In</th>
                    <th className="py-2.5 px-4 font-medium">Diluent</th>
                    <th className="py-2.5 px-4 font-medium text-right">Final Vol</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {steps.map((s) => (
                    <tr
                      key={s.step}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        {s.label}
                      </td>
                      <td className="py-2 px-4 text-cyan-700 dark:text-cyan-400 font-bold">
                        {s.concentrationFormatted}
                      </td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-400">
                        1:{s.cumulativeFactor.toFixed(s.cumulativeFactor >= 1000 ? 0 : 1)}
                      </td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-300">
                        {s.step === 1 ? '— (Stock)' : `${formatPrecision(s.transferVolume, sigFigs)} ${volUnit}`}
                      </td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-300">
                        {s.step === 1 ? '0' : `${formatPrecision(s.diluentVolume, sigFigs)} ${volUnit}`}
                      </td>
                      <td className="py-2 px-4 text-right text-slate-800 dark:text-slate-200">
                        {formatPrecision(s.totalVolume, sigFigs)} {volUnit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

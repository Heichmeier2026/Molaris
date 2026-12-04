import React, { useState, useMemo } from 'react';
import { Plus, Trash2, BookmarkPlus, Copy, Check, FlaskConical, AlertTriangle, Layers, ChevronDown } from 'lucide-react';
import { BufferComponent, ConcentrationUnit, VolumeUnit } from '../types/dilution';
import { convertVolume, formatPrecision, VOLUME_TO_LITERS } from '../utils/chemistry';
import { COMMON_REAGENTS } from '../data/reagents';

interface MasterMixCalculatorProps {
  onSaveToNotebook: (data: {
    reagentName: string;
    summary: string;
    details: Record<string, any>;
  }) => void;
}

export const MasterMixCalculator: React.FC<MasterMixCalculatorProps> = ({
  onSaveToNotebook,
}) => {
  const [bufferName, setBufferName] = useState('1X TE Buffer (Tris-EDTA)');
  const [finalVolume, setFinalVolume] = useState<number>(500);
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>('mL');
  const [sigFigs, setSigFigs] = useState<number>(4);
  const [copiedProtocol, setCopiedProtocol] = useState(false);

  // Components list
  const [components, setComponents] = useState<BufferComponent[]>([
    {
      id: '1',
      name: 'Tris-HCl (pH 8.0)',
      stockConc: 1.0,
      stockUnit: 'M',
      targetConc: 10,
      targetUnit: 'mM',
      calculatedStockVol: 0,
    },
    {
      id: '2',
      name: 'EDTA Disodium',
      stockConc: 0.5,
      stockUnit: 'M',
      targetConc: 1,
      targetUnit: 'mM',
      calculatedStockVol: 0,
    },
  ]);

  // Buffer Presets
  const applyPreset = (preset: {
    name: string;
    vol: number;
    unit: VolumeUnit;
    comps: BufferComponent[];
  }) => {
    setBufferName(preset.name);
    setFinalVolume(preset.vol);
    setVolumeUnit(preset.unit);
    setComponents(preset.comps);
  };

  const addReagentFromLibrary = (reagentId: string) => {
    const r = COMMON_REAGENTS.find((item) => item.id === reagentId);
    if (!r) return;
    const stockConc = r.defaultStockConc || 1;
    const stockUnit = r.defaultStockUnit || 'M';
    let targetConc = 10;
    let targetUnit: ConcentrationUnit = 'mM';

    if (stockUnit === 'M') {
      targetConc = stockConc >= 5 ? 150 : 20;
      targetUnit = 'mM';
    } else if (stockUnit === '% w/v' || stockUnit === '% v/v') {
      targetConc = stockConc >= 1 ? 0.1 : 0.05;
      targetUnit = stockUnit;
    } else if (stockUnit === 'mg/mL') {
      targetConc = stockConc;
      targetUnit = 'ug/mL';
    }

    setComponents((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        name: r.name,
        stockConc,
        stockUnit,
        targetConc,
        targetUnit,
        calculatedStockVol: 0,
        molecularWeight: r.molecularWeight,
      },
    ]);
  };

  // Convert concentration to common scale (e.g. Molar equivalent if standard units)
  const calculateComponentAliquot = (comp: BufferComponent, finalVolL: number): number => {
    // Determine conversion factor
    const unitFactors: Record<ConcentrationUnit, number> = {
      M: 1,
      mM: 1e-3,
      uM: 1e-6,
      nM: 1e-9,
      pM: 1e-12,
      '% w/v': 1,
      '% v/v': 1,
      'mg/mL': 1,
      'ug/mL': 1e-3,
      'ng/mL': 1e-6,
      'pg/mL': 1e-9,
      'g/L': 1,
      N: 1,
    };

    const stockM = comp.stockConc * (unitFactors[comp.stockUnit] || 1);
    const targetM = comp.targetConc * (unitFactors[comp.targetUnit] || 1);

    if (stockM <= 0) return 0;

    // V1_L = (C2 * V2) / C1
    const v1L = (targetM * finalVolL) / stockM;
    return v1L;
  };

  // Calculate results for each component
  const calculation = useMemo(() => {
    const finalVolL = finalVolume * VOLUME_TO_LITERS[volumeUnit];
    let totalStockVolL = 0;
    const evaluated = components.map((comp) => {
      const v1L = calculateComponentAliquot(comp, finalVolL);
      totalStockVolL += v1L;
      // Convert to chosen volume unit
      const stockVolInUnit = v1L / VOLUME_TO_LITERS[volumeUnit];
      return {
        ...comp,
        calculatedStockVol: stockVolInUnit,
      };
    });

    const solventVolL = Math.max(0, finalVolL - totalStockVolL);
    const solventVolInUnit = solventVolL / VOLUME_TO_LITERS[volumeUnit];
    const isExceeded = totalStockVolL > finalVolL;

    return {
      evaluated,
      finalVolL,
      totalStockVolL,
      solventVolInUnit,
      isExceeded,
    };
  }, [components, finalVolume, volumeUnit]);

  const addComponent = () => {
    const newComp: BufferComponent = {
      id: Math.random().toString(36).substring(2, 9),
      name: 'New Stock Component',
      stockConc: 1,
      stockUnit: 'M',
      targetConc: 10,
      targetUnit: 'mM',
      calculatedStockVol: 0,
    };
    setComponents([...components, newComp]);
  };

  const removeComponent = (id: string) => {
    setComponents(components.filter((c) => c.id !== id));
  };

  const updateComponent = (id: string, updates: Partial<BufferComponent>) => {
    setComponents(
      components.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  const protocolText = useMemo(() => {
    const lines = [
      `Preparation Protocol for: ${bufferName} (${finalVolume} ${volumeUnit})`,
      `----------------------------------------------------`,
      `1. Start with ~${(finalVolume * 0.6).toFixed(0)} ${volumeUnit} of deionized H₂O in a graduated beaker or flask.`,
    ];

    calculation.evaluated.forEach((comp, idx) => {
      lines.push(
        `${idx + 2}. Add ${formatPrecision(comp.calculatedStockVol, sigFigs)} ${volumeUnit} of ${comp.name} (from ${comp.stockConc} ${comp.stockUnit} stock).`
      );
    });

    lines.push(
      `${calculation.evaluated.length + 2}. Mix thoroughly with a magnetic stir bar. Adjust pH if required.`
    );
    lines.push(
      `${calculation.evaluated.length + 3}. Q.S. (bring to volume) with dH₂O to the ${finalVolume} ${volumeUnit} calibration mark (adding ~${formatPrecision(calculation.solventVolInUnit, sigFigs)} ${volumeUnit} water).`
    );

    return lines.join('\n');
  }, [bufferName, finalVolume, volumeUnit, calculation, sigFigs]);

  const handleCopyProtocol = () => {
    navigator.clipboard.writeText(protocolText);
    setCopiedProtocol(true);
    setTimeout(() => setCopiedProtocol(false), 2000);
  };

  const handleSaveNotebook = () => {
    onSaveToNotebook({
      reagentName: bufferName,
      summary: `Formulated ${finalVolume} ${volumeUnit} ${bufferName} with ${components.length} stock components; requires ${formatPrecision(calculation.solventVolInUnit, sigFigs)} ${volumeUnit} solvent`,
      details: {
        finalVolume: `${finalVolume} ${volumeUnit}`,
        components: calculation.evaluated.map((c) => ({
          name: c.name,
          stock: `${c.stockConc} ${c.stockUnit}`,
          target: `${c.targetConc} ${c.targetUnit}`,
          volume: `${formatPrecision(c.calculatedStockVol, sigFigs)} ${volumeUnit}`,
        })),
        solventVolume: `${formatPrecision(calculation.solventVolInUnit, sigFigs)} ${volumeUnit}`,
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Buffer Presets Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
          Buffer Presets:
        </span>
        <button
          onClick={() =>
            applyPreset({
              name: '1X TE Buffer (Tris-EDTA)',
              vol: 500,
              unit: 'mL',
              comps: [
                { id: '1', name: 'Tris-HCl (pH 8.0)', stockConc: 1, stockUnit: 'M', targetConc: 10, targetUnit: 'mM', calculatedStockVol: 0 },
                { id: '2', name: 'EDTA Disodium', stockConc: 0.5, stockUnit: 'M', targetConc: 1, targetUnit: 'mM', calculatedStockVol: 0 },
              ],
            })
          }
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          1X TE Buffer (500 mL)
        </button>
        <button
          onClick={() =>
            applyPreset({
              name: '1X RIPA Lysis Buffer',
              vol: 100,
              unit: 'mL',
              comps: [
                { id: '1', name: 'Tris-HCl (pH 7.5)', stockConc: 1, stockUnit: 'M', targetConc: 50, targetUnit: 'mM', calculatedStockVol: 0 },
                { id: '2', name: 'NaCl', stockConc: 5, stockUnit: 'M', targetConc: 150, targetUnit: 'mM', calculatedStockVol: 0 },
                { id: '3', name: 'Triton X-100', stockConc: 10, stockUnit: '% v/v', targetConc: 1, targetUnit: '% v/v', calculatedStockVol: 0 },
                { id: '4', name: 'SDS', stockConc: 10, stockUnit: '% w/v', targetConc: 0.1, targetUnit: '% w/v', calculatedStockVol: 0 },
                { id: '5', name: 'EDTA', stockConc: 0.5, stockUnit: 'M', targetConc: 1, targetUnit: 'mM', calculatedStockVol: 0 },
              ],
            })
          }
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          1X RIPA Lysis Buffer (100 mL)
        </button>
        <button
          onClick={() =>
            applyPreset({
              name: '1X SDS-PAGE Running Buffer',
              vol: 1000,
              unit: 'mL',
              comps: [
                { id: '1', name: 'Tris Base', stockConc: 1, stockUnit: 'M', targetConc: 25, targetUnit: 'mM', calculatedStockVol: 0 },
                { id: '2', name: 'Glycine', stockConc: 1, stockUnit: 'M', targetConc: 192, targetUnit: 'mM', calculatedStockVol: 0 },
                { id: '3', name: 'SDS', stockConc: 10, stockUnit: '% w/v', targetConc: 0.1, targetUnit: '% w/v', calculatedStockVol: 0 },
              ],
            })
          }
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          1X SDS-PAGE Buffer (1 L)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Multi-Component Buffer & Master Mix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Combine multiple stock solutions into a single target working volume
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
              <div className="relative w-44 sm:w-56 min-w-0">
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      addReagentFromLibrary(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  defaultValue=""
                  aria-label="Add reagent from library"
                  className="w-full pl-2.5 pr-7 py-1.5 text-xs font-mono bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 border border-cyan-200 dark:border-cyan-800 rounded-lg text-cyan-800 dark:text-cyan-300 font-semibold appearance-none cursor-pointer truncate"
                >
                  <option value="">+ Add from Library</option>
                  {[
                    'Biological Buffers & Premixes',
                    'Salts & Minerals',
                    'Antibiotics & Selection Agents',
                    'Biochemicals & Enzymes',
                    'Detergents & Solvents',
                    'Concentrated Acids & Bases',
                  ].map((groupTitle) => {
                    const categoryKey =
                      groupTitle.includes('Buffers') ? 'Buffers' :
                      groupTitle.includes('Salts') ? 'Salts & Minerals' :
                      groupTitle.includes('Antibiotics') ? 'Antibiotics' :
                      groupTitle.includes('Biochemicals') ? 'Biochemicals' :
                      groupTitle.includes('Detergents') ? 'Detergents & Solvents' : 'Acids & Bases';

                    const reagentsInGroup = COMMON_REAGENTS.filter((r) => r.category === categoryKey);
                    if (reagentsInGroup.length === 0) return null;

                    return (
                      <optgroup key={groupTitle} label={`── ${groupTitle} ──`}>
                        {reagentsInGroup.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.defaultStockConc ? `${r.defaultStockConc} ${r.defaultStockUnit}` : `${r.molecularWeight} g/mol`})
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-cyan-700 dark:text-cyan-400 pointer-events-none" />
              </div>

              <button
                type="button"
                onClick={addComponent}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Custom Component</span>
              </button>
            </div>
          </div>

          {/* Buffer Name & Target Volume */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Buffer / Solution Title
              </label>
              <input
                type="text"
                value={bufferName}
                onChange={(e) => setBufferName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Target Total Volume
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  value={finalVolume}
                  onChange={(e) => setFinalVolume(parseFloat(e.target.value) || 0)}
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <select
                  value={volumeUnit}
                  onChange={(e) => setVolumeUnit(e.target.value as VolumeUnit)}
                  className="w-20 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                >
                  <option value="mL">mL</option>
                  <option value="L">L</option>
                  <option value="uL">µL</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table / List of Components */}
          <div className="space-y-3">
            <span className="text-xs uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 font-semibold block">
              Stock Reagent Ingredients ({components.length})
            </span>

            {calculation.isExceeded && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-lg text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>
                  Error: Sum of stock aliquots exceeds total target volume! Reduce target concentrations or use more concentrated stock solutions.
                </span>
              </div>
            )}

            <div className="space-y-2">
              {calculation.evaluated.map((comp, idx) => (
                <div
                  key={comp.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex-1 space-y-1">
                    <input
                      type="text"
                      value={comp.name}
                      onChange={(e) => updateComponent(comp.id, { name: e.target.value })}
                      placeholder="Component name"
                      className="font-semibold text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-cyan-500 focus:outline-hidden w-full text-xs"
                    />

                    <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                      <div className="flex items-center gap-1">
                        <span className="text-slate-600 dark:text-slate-300 font-medium">Stock:</span>
                        <input
                          type="number"
                          step="any"
                          value={comp.stockConc}
                          onChange={(e) =>
                            updateComponent(comp.id, { stockConc: parseFloat(e.target.value) || 0 })
                          }
                          className="w-14 px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                        />
                        <select
                          value={comp.stockUnit}
                          onChange={(e) =>
                            updateComponent(comp.id, { stockUnit: e.target.value as ConcentrationUnit })
                          }
                          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[10px] text-slate-800 dark:text-slate-200 px-1 py-0.5"
                        >
                          <option value="M">M</option>
                          <option value="mM">mM</option>
                          <option value="uM">µM</option>
                          <option value="% w/v">% w/v</option>
                          <option value="% v/v">% v/v</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1">
                        <span className="text-slate-600 dark:text-slate-300 font-medium">Target:</span>
                        <input
                          type="number"
                          step="any"
                          value={comp.targetConc}
                          onChange={(e) =>
                            updateComponent(comp.id, { targetConc: parseFloat(e.target.value) || 0 })
                          }
                          className="w-14 px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                        />
                        <select
                          value={comp.targetUnit}
                          onChange={(e) =>
                            updateComponent(comp.id, { targetUnit: e.target.value as ConcentrationUnit })
                          }
                          className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-[10px] text-slate-800 dark:text-slate-200 px-1 py-0.5"
                        >
                          <option value="mM">mM</option>
                          <option value="M">M</option>
                          <option value="uM">µM</option>
                          <option value="% w/v">% w/v</option>
                          <option value="% v/v">% v/v</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Calculated Required Stock Aliquot */}
                  <div className="flex items-center gap-4 shrink-0 justify-between md:justify-end">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-semibold">Aliquot Needed</span>
                      <span className="text-sm font-mono font-bold text-cyan-600 dark:text-cyan-300">
                        {formatPrecision(comp.calculatedStockVol, sigFigs)} {volumeUnit}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeComponent(comp.id)}
                      disabled={components.length <= 1}
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors disabled:opacity-30"
                      title="Remove component"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveNotebook}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-cyan-600" />
              <span>Log Recipe</span>
            </button>
            <button
              type="button"
              onClick={handleCopyProtocol}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              {copiedProtocol ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-cyan-600" />}
              <span>{copiedProtocol ? 'Copied Recipe' : 'Copy Recipe'}</span>
            </button>
          </div>
        </div>

        {/* Right Stage: Recipe Summary & Solvent Calculation (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-4">
            <span className="text-xs uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 font-semibold block">
              Volume Distribution Breakdown
            </span>

            {/* Big Solvent QS Stat */}
            <div className="p-4 rounded-xl bg-cyan-50/60 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/80 text-center space-y-1">
              <span className="text-[10px] uppercase font-mono text-cyan-700 dark:text-cyan-400 font-bold block">
                Solvent (dH₂O) to Bring to Volume (Q.S.)
              </span>
              <div className="font-mono text-3xl font-extrabold text-cyan-800 dark:text-cyan-300">
                {formatPrecision(calculation.solventVolInUnit, sigFigs)}
                <span className="text-base text-cyan-600 dark:text-cyan-400 ml-1 font-normal">{volumeUnit}</span>
              </div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block pt-0.5">
                ({((calculation.solventVolInUnit / (finalVolume || 1)) * 100).toFixed(1)}% of total volume)
              </span>
            </div>

            {/* Aliquot Summary List */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 block">
                Pipetting Checklist:
              </span>
              {calculation.evaluated.map((comp) => (
                <div key={comp.id} className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-slate-700 dark:text-slate-300 truncate max-w-[150px]">
                    {comp.name}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatPrecision(comp.calculatedStockVol, sigFigs)} {volumeUnit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

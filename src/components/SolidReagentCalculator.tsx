import React, { useState, useMemo } from 'react';
import {
  Scale,
  Sparkles,
  BookmarkPlus,
  Tag,
  Copy,
  Check,
  RotateCcw,
  FlaskConical,
  HelpCircle,
  AlertCircle,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { ConcentrationUnit, VolumeUnit, ChemicalReagent } from '../types/dilution';
import { parseChemicalFormula, formatPrecision, recommendGlassware, VOLUME_TO_LITERS } from '../utils/chemistry';
import { COMMON_REAGENTS } from '../data/reagents';

interface SolidReagentCalculatorProps {
  onSaveToNotebook: (data: {
    reagentName: string;
    summary: string;
    details: Record<string, any>;
  }) => void;
  onOpenLabelModal: (data: {
    solutionName: string;
    concentration: string;
    volume: string;
    preparationDetails: string;
    storageCondition?: string;
    hazards?: string[];
  }) => void;
  onOpenReagentModal: () => void;
  activeReagent?: ChemicalReagent;
}

export const SolidReagentCalculator: React.FC<SolidReagentCalculatorProps> = ({
  onSaveToNotebook,
  onOpenLabelModal,
  onOpenReagentModal,
  activeReagent,
}) => {
  const [reagentName, setReagentName] = useState('Sodium Chloride');
  const [formulaInput, setFormulaInput] = useState('NaCl');
  const [customMW, setCustomMW] = useState<number | ''>(58.44);

  // Target concentration
  const [targetMolarity, setTargetMolarity] = useState<number | ''>(1.0);
  const [molarityUnit, setMolarityUnit] = useState<ConcentrationUnit>('M');

  // Target volume
  const [targetVolume, setTargetVolume] = useState<number | ''>(500);
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>('mL');

  // Purity & Hydration
  const [purityPercent, setPurityPercent] = useState<number>(99.5);
  const [sigFigs, setSigFigs] = useState<number>(4);
  const [copiedProtocol, setCopiedProtocol] = useState(false);

  // Sync with active reagent if chosen from modal
  React.useEffect(() => {
    if (activeReagent) {
      setReagentName(activeReagent.name);
      setFormulaInput(activeReagent.formula);
      setCustomMW(activeReagent.molecularWeight);
    }
  }, [activeReagent]);

  const handleSelectReagent = (reagentId: string) => {
    const selected = COMMON_REAGENTS.find((r) => r.id === reagentId);
    if (!selected) return;
    setReagentName(selected.name);
    setFormulaInput(selected.formula);
    setCustomMW(selected.molecularWeight);
    if (selected.defaultStockConc && selected.defaultStockUnit) {
      if (['M', 'mM', 'uM', 'nM'].includes(selected.defaultStockUnit)) {
        setTargetMolarity(selected.defaultStockConc);
        setMolarityUnit(selected.defaultStockUnit as any);
      }
    }
  };

  // Real-time Chemical Formula Parsing
  const parsedFormula = useMemo(() => {
    return parseChemicalFormula(formulaInput);
  }, [formulaInput]);

  // Determine effective molecular weight
  const effectiveMW = useMemo(() => {
    if (parsedFormula.mw > 0) return parsedFormula.mw;
    if (typeof customMW === 'number' && customMW > 0) return customMW;
    return 0;
  }, [parsedFormula, customMW]);

  // Calculate required solid mass:
  // mass = Molarity (mol/L) * Volume (L) * MW (g/mol) / (Purity / 100)
  const calculation = useMemo(() => {
    const volLiters =
      (typeof targetVolume === 'number' ? targetVolume : 0) * VOLUME_TO_LITERS[volumeUnit];

    let molarM = 0;
    if (typeof targetMolarity === 'number') {
      if (molarityUnit === 'M') molarM = targetMolarity;
      else if (molarityUnit === 'mM') molarM = targetMolarity * 1e-3;
      else if (molarityUnit === 'uM') molarM = targetMolarity * 1e-6;
      else if (molarityUnit === 'nM') molarM = targetMolarity * 1e-9;
    }

    const totalMoles = molarM * volLiters;
    const pureMassGrams = totalMoles * effectiveMW;
    const actualWeighMassGrams = purityPercent > 0 ? pureMassGrams / (purityPercent / 100) : 0;

    return {
      volLiters,
      molarM,
      totalMoles,
      pureMassGrams,
      actualWeighMassGrams,
    };
  }, [targetVolume, volumeUnit, targetMolarity, molarityUnit, effectiveMW, purityPercent]);

  // Generate Dissolution SOP
  const dissolutionSOP = useMemo(() => {
    const massStr = `${formatPrecision(calculation.actualWeighMassGrams, sigFigs)} g`;
    const volStr = `${targetVolume} ${volumeUnit}`;
    const concStr = `${targetMolarity} ${molarityUnit}`;

    return [
      `1. Place a clean weigh boat or weighing paper onto the analytical balance and press [TARE].`,
      `2. Accurately weigh ${massStr} of solid ${reagentName} (${formulaInput}, MW: ${effectiveMW.toFixed(2)} g/mol, ${purityPercent}% purity).`,
      `3. Transfer the weighed reagent into a clean beaker containing ~70–80% of the target solvent (e.g. ~${((typeof targetVolume === 'number' ? targetVolume : 0) * 0.75).toFixed(0)} ${volumeUnit} dH₂O).`,
      `4. Add a magnetic stir bar and stir at moderate speed until solute crystals dissolve completely.`,
      `5. (If preparing a buffered solution like Tris or EDTA, verify and adjust pH using a calibrated pH meter now).`,
      `6. Quantitatively transfer the dissolved solution into a ${recommendGlassware(calculation.volLiters).glassware}, rinsing the beaker twice with solvent.`,
      `7. Bring to the calibration mark (Q.S. to ${volStr}) with pure solvent. Invert 10 times to mix thoroughly.`
    ].join('\n');
  }, [calculation, reagentName, formulaInput, effectiveMW, purityPercent, targetVolume, volumeUnit, targetMolarity, molarityUnit, sigFigs]);

  const handleCopyProtocol = () => {
    navigator.clipboard.writeText(dissolutionSOP);
    setCopiedProtocol(true);
    setTimeout(() => setCopiedProtocol(false), 2000);
  };

  const handleSaveNotebook = () => {
    onSaveToNotebook({
      reagentName,
      summary: `Prepared ${targetMolarity} ${molarityUnit} ${reagentName} (${targetVolume} ${volumeUnit}) by weighing ${formatPrecision(calculation.actualWeighMassGrams, sigFigs)} g solid powder`,
      details: {
        formula: formulaInput,
        MW: `${effectiveMW} g/mol`,
        targetConc: `${targetMolarity} ${molarityUnit}`,
        targetVolume: `${targetVolume} ${volumeUnit}`,
        massWeighed: `${formatPrecision(calculation.actualWeighMassGrams, sigFigs)} g`,
        purity: `${purityPercent}%`,
      },
    });
  };

  const handleCreateLabel = () => {
    onOpenLabelModal({
      solutionName: reagentName,
      concentration: `${targetMolarity} ${molarityUnit}`,
      volume: `${targetVolume} ${volumeUnit}`,
      preparationDetails: `Dissolved ${formatPrecision(calculation.actualWeighMassGrams, sigFigs)} g (${formulaInput}, MW: ${effectiveMW.toFixed(2)}) Q.S. to ${targetVolume} ${volumeUnit}.`,
      storageCondition: activeReagent?.storage || 'Room Temp',
      hazards: activeReagent?.hazards,
    });
  };

  return (
    <div className="space-y-6">
      {/* Preset Solute Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-slate-600 dark:text-slate-400 font-medium whitespace-nowrap">
          Common Solid Stocks:
        </span>
        <button
          onClick={() => {
            setReagentName('Sodium Chloride');
            setFormulaInput('NaCl');
            setCustomMW(58.44);
            setTargetMolarity(5);
            setMolarityUnit('M');
            setTargetVolume(500);
          }}
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          5 M NaCl (500 mL)
        </button>
        <button
          onClick={() => {
            setReagentName('Tris Base');
            setFormulaInput('C4H11NO3');
            setCustomMW(121.14);
            setTargetMolarity(1);
            setMolarityUnit('M');
            setTargetVolume(1000);
          }}
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          1 M Tris Base (1 L)
        </button>
        <button
          onClick={() => {
            setReagentName('EDTA Disodium Dihydrate');
            setFormulaInput('C10H14N2Na2O8*2H2O');
            setCustomMW(372.24);
            setTargetMolarity(0.5);
            setMolarityUnit('M');
            setTargetVolume(250);
          }}
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          0.5 M EDTA (250 mL)
        </button>
        <button
          onClick={() => {
            setReagentName('D-Glucose Anhydrous');
            setFormulaInput('C6H12O6');
            setCustomMW(180.16);
            setTargetMolarity(1);
            setMolarityUnit('M');
            setTargetVolume(200);
          }}
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono transition-colors whitespace-nowrap"
        >
          1 M Glucose (200 mL)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Solid Reagent to Stock Solution (m = M × V × MW)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calculate powder mass to weigh for primary stock solutions
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenReagentModal}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 border border-cyan-200 dark:border-cyan-800 rounded-lg transition-colors"
            >
              <FlaskConical className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Chemical Library (65+)</span>
            </button>
          </div>

          {/* Quick Select Solute Dropdown */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Load Chemical Solute from Library:</span>
              </span>
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400">
                Auto-fills Formula & MW
              </span>
            </label>
            <div className="relative">
              <select
                onChange={(e) => handleSelectReagent(e.target.value)}
                defaultValue=""
                className="w-full pl-3 pr-9 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-cyan-500 appearance-none font-medium cursor-pointer"
              >
                <option value="">-- Choose Solute (or enter custom name and formula below) --</option>
                {[
                  'Biological Buffers & Premixes',
                  'Salts & Minerals',
                  'Antibiotics & Selection Agents',
                  'Biochemicals & Enzymes',
                  'Detergents & Solvents',
                ].map((groupTitle) => {
                  const categoryKey =
                    groupTitle.includes('Buffers') ? 'Buffers' :
                    groupTitle.includes('Salts') ? 'Salts & Minerals' :
                    groupTitle.includes('Antibiotics') ? 'Antibiotics' :
                    groupTitle.includes('Biochemicals') ? 'Biochemicals' : 'Detergents & Solvents';

                  const reagentsInGroup = COMMON_REAGENTS.filter((r) => r.category === categoryKey);
                  if (reagentsInGroup.length === 0) return null;

                  return (
                    <optgroup key={groupTitle} label={`── ${groupTitle} ──`}>
                      {reagentsInGroup.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.formula}) — MW: {r.molecularWeight} g/mol
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Chemical Name & Chemical Formula with Real-time Parser */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Chemical / Compound Name
              </label>
              <input
                type="text"
                value={reagentName}
                onChange={(e) => setReagentName(e.target.value)}
                placeholder="e.g. Copper(II) Sulfate Pentahydrate"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                <span>Chemical Formula (with Hydrates)</span>
                <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">Live Evaluator</span>
              </label>
              <input
                type="text"
                value={formulaInput}
                onChange={(e) => setFormulaInput(e.target.value)}
                placeholder="e.g. CuSO4*5H2O, NaCl, C6H12O6"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          {/* Formula Parser Feedback Chip Strip */}
          <div className="p-3 bg-slate-50 dark:bg-slate-850 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
            <div className="flex items-center justify-between font-mono">
              <span className="text-slate-600 dark:text-slate-300">Computed Molar Mass (MW):</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {effectiveMW.toFixed(4)} g/mol
              </span>
            </div>

            {parsedFormula.error ? (
              <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{parsedFormula.error}</span>
              </div>
            ) : Object.keys(parsedFormula.elements).length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <span>Elements:</span>
                {Object.entries(parsedFormula.elements).map(([el, count]) => (
                  <span key={el} className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                    {el}: {count}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {/* Target Molarity & Target Volume */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Target Stock Concentration
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={targetMolarity}
                  onChange={(e) => setTargetMolarity(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 1.0"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <select
                  value={molarityUnit}
                  onChange={(e) => setMolarityUnit(e.target.value as ConcentrationUnit)}
                  className="w-20 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                >
                  <option value="M">M</option>
                  <option value="mM">mM</option>
                  <option value="uM">µM</option>
                  <option value="nM">nM</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Target Solution Volume
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={targetVolume}
                  onChange={(e) => setTargetVolume(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 500"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
                <select
                  value={volumeUnit}
                  onChange={(e) => setVolumeUnit(e.target.value as VolumeUnit)}
                  className="w-20 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200"
                >
                  <option value="mL">mL</option>
                  <option value="L">L</option>
                  <option value="dL">dL</option>
                  <option value="uL">µL</option>
                </select>
              </div>
            </div>
          </div>

          {/* Reagent Purity / Assay % */}
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              <span>Reagent Purity / Assay Correction:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {purityPercent}%
              </span>
            </div>
            <input
              type="range"
              min="80"
              max="100"
              step="0.1"
              value={purityPercent}
              onChange={(e) => setPurityPercent(parseFloat(e.target.value))}
              className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-1">
              <span>80% (Tech Grade)</span>
              <span>95% (Puriss)</span>
              <span>99.5% (ACS / Reagent Grade)</span>
              <span>100% (Pure)</span>
            </div>
          </div>

          {/* Dissolution Protocol Box */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-850 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                Preparation & Weighing Protocol
              </span>
              <button
                type="button"
                onClick={handleCopyProtocol}
                className="flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400 hover:underline font-medium"
              >
                {copiedProtocol ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedProtocol ? 'Copied' : 'Copy Protocol'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed select-all">
              {dissolutionSOP}
            </pre>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleSaveNotebook}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              <BookmarkPlus className="w-4 h-4 text-cyan-600" />
              <span>Save to Notebook</span>
            </button>
            <button
              type="button"
              onClick={handleCreateLabel}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 transition-colors"
            >
              <Tag className="w-4 h-4 text-cyan-600" />
              <span>Bottle Label</span>
            </button>
          </div>
        </div>

        {/* Right Column: Virtual Analytical Balance HUD & Stoichiometric Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Virtual Analytical Balance Display */}
          <div className="bg-slate-900 border-2 border-slate-800 rounded-xl p-6 text-slate-100 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-mono tracking-wider uppercase text-slate-400 font-semibold">
                  Analytical Balance Simulator
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>STABLE (±0.0001g)</span>
              </div>
            </div>

            {/* Large Digital LCD Readout */}
            <div className="bg-black/60 rounded-lg p-5 border border-slate-800 text-center space-y-1">
              <span className="text-[10px] uppercase font-mono tracking-widest text-slate-400 dark:text-slate-300 block font-semibold">
                MASS TO WEIGH OUT
              </span>
              <div className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight text-emerald-400">
                {calculation.actualWeighMassGrams > 0
                  ? calculation.actualWeighMassGrams.toFixed(4)
                  : '0.0000'}
                <span className="text-xl text-emerald-600 ml-2 font-normal">g</span>
              </div>
              <span className="text-[11px] font-mono text-slate-300 block pt-1">
                {formatPrecision(calculation.actualWeighMassGrams * 1000, sigFigs)} mg
              </span>
            </div>

            {/* Tare & Vessel Guide */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 bg-slate-800/60 rounded border border-slate-700/60">
                <span className="text-[10px] text-slate-400 dark:text-slate-300 uppercase block font-semibold">Total Moles</span>
                <span className="font-bold text-slate-100">
                  {formatPrecision(calculation.totalMoles, sigFigs)} mol
                </span>
              </div>
              <div className="p-2.5 bg-slate-800/60 rounded border border-slate-700/60">
                <span className="text-[10px] text-slate-400 dark:text-slate-300 uppercase block font-semibold">Purity Corrected</span>
                <span className="font-bold text-slate-100">{purityPercent}%</span>
              </div>
            </div>
          </div>

          {/* Vessel & Equipment Recommendations */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <span className="text-xs uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 font-semibold block">
              Required Laboratory Equipment
            </span>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Vessel: {recommendGlassware(calculation.volLiters).glassware}
                  </span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Class-A volumetric glassware calibrated TC (To Contain) at 20°C for accurate molarity.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Analytical Balance & Weigh Boat
                  </span>
                  <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                    Use anti-static weigh funnel or boat; tare to zero before transferring powder with a clean spatula.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

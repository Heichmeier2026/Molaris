import React, { useState, useMemo } from 'react';
import {
  RotateCcw,
  Sparkles,
  BookmarkPlus,
  Tag,
  AlertTriangle,
  Info,
  Check,
  Copy,
  ArrowRight,
  HelpCircle,
  FlaskConical,
  ShieldAlert,
  Thermometer,
  Layers,
  ChevronDown,
} from 'lucide-react';
import {
  ConcentrationUnit,
  VolumeUnit,
  VariableToSolve,
  ChemicalReagent,
  DilutionCalculationResult,
} from '../types/dilution';
import { COMMON_REAGENTS } from '../data/reagents';
import {
  convertVolume,
  convertConcentrationToMolar,
  convertMolarToUnit,
  formatPrecision,
  recommendGlassware,
  VOLUME_TO_LITERS,
} from '../utils/chemistry';

interface SingleDilutionCalculatorProps {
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

export const SingleDilutionCalculator: React.FC<SingleDilutionCalculatorProps> = ({
  onSaveToNotebook,
  onOpenLabelModal,
  onOpenReagentModal,
  activeReagent,
}) => {
  // Solve mode
  const [solveFor, setSolveFor] = useState<VariableToSolve>('V1');

  // Input states
  const [reagentName, setReagentName] = useState('Sodium Chloride (NaCl)');
  const [molecularWeight, setMolecularWeight] = useState<number | ''>(58.44);

  // C1 (Stock Concentration)
  const [c1, setC1] = useState<number | ''>(5.0);
  const [c1Unit, setC1Unit] = useState<ConcentrationUnit>('M');

  // V1 (Stock Volume)
  const [v1, setV1] = useState<number | ''>(20.0);
  const [v1Unit, setV1Unit] = useState<VolumeUnit>('mL');

  // C2 (Target Concentration)
  const [c2, setC2] = useState<number | ''>(0.2);
  const [c2Unit, setC2Unit] = useState<ConcentrationUnit>('M');

  // V2 (Target Volume)
  const [v2, setV2] = useState<number | ''>(500.0);
  const [v2Unit, setV2Unit] = useState<VolumeUnit>('mL');

  // Precision sig figs
  const [sigFigs, setSigFigs] = useState<number>(4);
  const [copiedSOP, setCopiedSOP] = useState(false);
  const [selectedSoluteId, setSelectedSoluteId] = useState<string>('nacl');
  const [presetCategory, setPresetCategory] = useState<string>('All');

  // Sync when activeReagent changes from parent modal
  React.useEffect(() => {
    if (activeReagent) {
      setSelectedSoluteId(activeReagent.id);
      setReagentName(activeReagent.name);
      setMolecularWeight(activeReagent.molecularWeight);
      if (activeReagent.defaultStockConc && activeReagent.defaultStockUnit) {
        setC1(activeReagent.defaultStockConc);
        setC1Unit(activeReagent.defaultStockUnit);
      }
    }
  }, [activeReagent]);

  // Find currently active reagent details from library
  const currentSolute = useMemo(() => {
    return (
      COMMON_REAGENTS.find((r) => r.id === selectedSoluteId) ||
      COMMON_REAGENTS.find(
        (r) =>
          r.name.toLowerCase() === reagentName.toLowerCase() ||
          r.formula.toLowerCase() === reagentName.toLowerCase()
      ) ||
      activeReagent
    );
  }, [selectedSoluteId, reagentName, activeReagent]);

  // Select a solute directly from the 65+ reagents library
  const handleSelectSolute = (reagentId: string) => {
    const selected = COMMON_REAGENTS.find((r) => r.id === reagentId);
    if (!selected) return;
    setSelectedSoluteId(selected.id);
    setReagentName(selected.name);
    setMolecularWeight(selected.molecularWeight);
    if (selected.defaultStockConc && selected.defaultStockUnit) {
      setC1(selected.defaultStockConc);
      setC1Unit(selected.defaultStockUnit);

      // Intelligent target working concentration
      if (selected.defaultStockUnit === 'M') {
        if (selected.defaultStockConc >= 5) {
          setC2(150);
          setC2Unit('mM');
        } else if (selected.defaultStockConc >= 1) {
          setC2(50);
          setC2Unit('mM');
        } else {
          setC2(selected.defaultStockConc / 10);
          setC2Unit('M');
        }
      } else if (selected.defaultStockUnit === 'mM') {
        setC2(selected.defaultStockConc / 10);
        setC2Unit('mM');
      } else if (selected.defaultStockUnit === 'mg/mL') {
        setC2(selected.defaultStockConc >= 10 ? selected.defaultStockConc : 1);
        setC2Unit(selected.defaultStockConc >= 10 ? 'ug/mL' : 'mg/mL');
      } else if (selected.defaultStockUnit === '% w/v' || selected.defaultStockUnit === '% v/v') {
        setC2(selected.defaultStockConc >= 1 ? 0.1 : selected.defaultStockConc / 10);
        setC2Unit(selected.defaultStockUnit);
      }
    }
    setSolveFor('V1');
  };

  // Quick Preset Handlers
  const applyPreset = (preset: {
    name: string;
    mw: number;
    c1: number;
    c1u: ConcentrationUnit;
    c2: number;
    c2u: ConcentrationUnit;
    v2: number;
    v2u: VolumeUnit;
    reagentId?: string;
  }) => {
    if (preset.reagentId) setSelectedSoluteId(preset.reagentId);
    setReagentName(preset.name);
    setMolecularWeight(preset.mw);
    setC1(preset.c1);
    setC1Unit(preset.c1u);
    setC2(preset.c2);
    setC2Unit(preset.c2u);
    setV2(preset.v2);
    setV2Unit(preset.v2u);
    setSolveFor('V1');
  };

  // Main Calculation Engine
  const calculation = useMemo<DilutionCalculationResult>(() => {
    const warnings: string[] = [];
    const recommendations: string[] = [];
    const mwNum = typeof molecularWeight === 'number' && molecularWeight > 0 ? molecularWeight : undefined;

    let resC1 = typeof c1 === 'number' ? c1 : 0;
    let resV1 = typeof v1 === 'number' ? v1 : 0;
    let resC2 = typeof c2 === 'number' ? c2 : 0;
    let resV2 = typeof v2 === 'number' ? v2 : 0;

    // Convert concentrations to normalized Molar or raw ratio if units match
    // C1_norm * V1_liters = C2_norm * V2_liters
    // If both units are identical, we don't even need MW!
    const sameUnits = c1Unit === c2Unit;

    let c1M = sameUnits ? resC1 : convertConcentrationToMolar(resC1, c1Unit, mwNum);
    let c2M = sameUnits ? resC2 : convertConcentrationToMolar(resC2, c2Unit, mwNum);

    if (!sameUnits && (c1M === null || c2M === null)) {
      warnings.push('Converting between molarity and mass units requires a valid Molecular Weight (MW).');
    }

    const c1Effective = c1M ?? resC1;
    const c2Effective = c2M ?? resC2;

    const v1L = resV1 * VOLUME_TO_LITERS[v1Unit];
    const v2L = resV2 * VOLUME_TO_LITERS[v2Unit];

    if (solveFor === 'V1') {
      if (c1Effective > 0 && resV2 > 0 && c2Effective > 0) {
        const v1InLiters = (c2Effective * v2L) / c1Effective;
        resV1 = v1InLiters / VOLUME_TO_LITERS[v1Unit];
      } else {
        resV1 = 0;
      }
    } else if (solveFor === 'C2') {
      if (v2L > 0 && c1Effective > 0 && v1L > 0) {
        const c2EffectiveCalculated = (c1Effective * v1L) / v2L;
        if (sameUnits) {
          resC2 = c2EffectiveCalculated;
        } else {
          const converted = convertMolarToUnit(c2EffectiveCalculated, c2Unit, mwNum);
          resC2 = converted ?? c2EffectiveCalculated;
        }
      } else {
        resC2 = 0;
      }
    } else if (solveFor === 'V2') {
      if (c2Effective > 0 && c1Effective > 0 && v1L > 0) {
        const v2InLiters = (c1Effective * v1L) / c2Effective;
        resV2 = v2InLiters / VOLUME_TO_LITERS[v2Unit];
      } else {
        resV2 = 0;
      }
    } else if (solveFor === 'C1') {
      if (v1L > 0 && c2Effective > 0 && v2L > 0) {
        const c1EffectiveCalculated = (c2Effective * v2L) / v1L;
        if (sameUnits) {
          setC1(c1EffectiveCalculated);
          resC1 = c1EffectiveCalculated;
        } else {
          const converted = convertMolarToUnit(c1EffectiveCalculated, c1Unit, mwNum);
          resC1 = converted ?? c1EffectiveCalculated;
        }
      } else {
        resC1 = 0;
      }
    }

    // Re-verify volumes in Liters for solvent calculation
    const finalV1L = resV1 * VOLUME_TO_LITERS[v1Unit];
    const finalV2L = resV2 * VOLUME_TO_LITERS[v2Unit];

    // Solvent volume in final volume's unit
    const solventInLiters = Math.max(0, finalV2L - finalV1L);
    const resSolvent = solventInLiters / VOLUME_TO_LITERS[v2Unit];

    // Validation checks
    if (finalV1L > finalV2L && finalV2L > 0) {
      warnings.push('Stock volume (V₁) cannot exceed total target volume (V₂). Target concentration must be lower than stock concentration.');
    }

    if (c2Effective > c1Effective && c1Effective > 0) {
      warnings.push(`Target concentration (${resC2} ${c2Unit}) exceeds stock concentration (${resC1} ${c1Unit}). A solution cannot be diluted to a higher concentration.`);
    }

    const v1Microliters = finalV1L * 1e6;
    if (v1Microliters > 0 && v1Microliters < 0.5) {
      warnings.push(`Calculated stock volume (${v1Microliters.toFixed(2)} µL) is below reliable micropipetting limit (<0.5 µL). Prepare an intermediate 1:10 or 1:100 stock dilution first.`);
    }

    // Dilution Factor
    const dilutionFactor = finalV1L > 0 ? finalV2L / finalV1L : 0;

    // Total solute in moles (moles = C2 * V2)
    let molesSolute = 0;
    if (c2M !== null && finalV2L > 0) {
      molesSolute = c2M * finalV2L;
    }

    let massSoluteGrams: number | undefined;
    if (molesSolute > 0 && mwNum) {
      massSoluteGrams = molesSolute * mwNum;
    }

    // Pipette advice
    const glasswareRec = recommendGlassware(finalV1L);
    recommendations.push(`Use ${glasswareRec.pipette} for pipetting ${formatPrecision(resV1, sigFigs)} ${v1Unit} stock.`);
    recommendations.push(`Prepare in a ${recommendGlassware(finalV2L).glassware}.`);

    return {
      C1: resC1,
      C1_unit: c1Unit,
      V1: resV1,
      V1_unit: v1Unit,
      C2: resC2,
      C2_unit: c2Unit,
      V2: resV2,
      V2_unit: v2Unit,
      V_solvent: resSolvent,
      V_solvent_unit: v2Unit,
      dilutionFactor,
      molesSolute,
      massSoluteGrams,
      warnings,
      recommendations,
    };
  }, [solveFor, c1, c1Unit, v1, v1Unit, c2, c2Unit, v2, v2Unit, molecularWeight, sigFigs]);

  // Generate SOP Text
  const protocolText = useMemo(() => {
    const v1Str = `${formatPrecision(calculation.V1, sigFigs)} ${calculation.V1_unit}`;
    const v2Str = `${formatPrecision(calculation.V2, sigFigs)} ${calculation.V2_unit}`;
    const vSolvStr = `${formatPrecision(calculation.V_solvent, sigFigs)} ${calculation.V_solvent_unit}`;
    const c1Str = `${formatPrecision(calculation.C1, sigFigs)} ${calculation.C1_unit}`;
    const c2Str = `${formatPrecision(calculation.C2, sigFigs)} ${calculation.C2_unit}`;

    return [
      `1. Obtain a clean ${recommendGlassware(calculation.V2 * VOLUME_TO_LITERS[calculation.V2_unit]).glassware}.`,
      `2. Pre-add approximately 50-70% of the required solvent (e.g., ~${formatPrecision(calculation.V_solvent * 0.7, sigFigs)} ${calculation.V_solvent_unit} deionized H₂O).`,
      `3. Pipette exactly ${v1Str} of ${c1Str} ${reagentName} stock solution into the vessel using a calibrated ${recommendGlassware(calculation.V1 * VOLUME_TO_LITERS[calculation.V1_unit]).pipette}.`,
      `4. Invert or swirl gently to achieve homogeneous solute distribution.`,
      `5. Bring to final volume (Q.S. - quantum satis) with solvent to the ${v2Str} mark (adding ~${vSolvStr} solvent in total).`,
      `6. Seal container and invert 8–10 times. Label container with: "${reagentName} ${c2Str}".`
    ].join('\n');
  }, [calculation, reagentName, sigFigs]);

  const handleCopySOP = () => {
    navigator.clipboard.writeText(protocolText);
    setCopiedSOP(true);
    setTimeout(() => setCopiedSOP(false), 2000);
  };

  const handleSaveNotebook = () => {
    onSaveToNotebook({
      reagentName,
      summary: `Diluted ${formatPrecision(calculation.C1, sigFigs)} ${calculation.C1_unit} → ${formatPrecision(calculation.C2, sigFigs)} ${calculation.C2_unit} in ${formatPrecision(calculation.V2, sigFigs)} ${calculation.V2_unit} (Aliquot: ${formatPrecision(calculation.V1, sigFigs)} ${calculation.V1_unit})`,
      details: {
        C1: `${calculation.C1} ${calculation.C1_unit}`,
        V1: `${calculation.V1} ${calculation.V1_unit}`,
        C2: `${calculation.C2} ${calculation.C2_unit}`,
        V2: `${calculation.V2} ${calculation.V2_unit}`,
        V_solvent: `${calculation.V_solvent} ${calculation.V_solvent_unit}`,
        dilutionFactor: `1:${calculation.dilutionFactor.toFixed(2)}`,
        MW: molecularWeight,
      },
    });
  };

  const handleCreateLabel = () => {
    onOpenLabelModal({
      solutionName: reagentName,
      concentration: `${formatPrecision(calculation.C2, sigFigs)} ${calculation.C2_unit}`,
      volume: `${formatPrecision(calculation.V2, sigFigs)} ${calculation.V2_unit}`,
      preparationDetails: `Add ${formatPrecision(calculation.V1, sigFigs)} ${calculation.V1_unit} of ${formatPrecision(calculation.C1, sigFigs)} ${calculation.C1_unit} stock + Q.S. to ${formatPrecision(calculation.V2, sigFigs)} ${calculation.V2_unit} with dH2O.`,
      storageCondition: activeReagent?.storage || 'Room Temp',
      hazards: activeReagent?.hazards,
    });
  };

  return (
    <div className="space-y-6">
      {/* Quick Try Presets Bar with Category Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Standard Stock Dilution Presets:</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] overflow-x-auto">
            {['All', 'Buffers', 'Salts', 'Antibiotics', 'Detergents', 'Biochemicals', 'Acids & Bases'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPresetCategory(cat)}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                  presetCategory === cat
                    ? 'bg-cyan-600 text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs scrollbar-thin">
          {[
            // Buffers
            { id: 'pbs', label: 'PBS (10X → 1X)', category: 'Buffers', reagentId: 'pbs-10x', name: 'Phosphate Buffered Saline (10X PBS)', mw: 100, c1: 10, c1u: 'M' as ConcentrationUnit, c2: 1, c2u: 'M' as ConcentrationUnit, v2: 1000, v2u: 'mL' as VolumeUnit },
            { id: 'tris', label: 'Tris-HCl (1 M → 50 mM)', category: 'Buffers', reagentId: 'tris-hcl', name: 'Tris Hydrochloride', mw: 157.60, c1: 1, c1u: 'M' as ConcentrationUnit, c2: 50, c2u: 'mM' as ConcentrationUnit, v2: 250, v2u: 'mL' as VolumeUnit },
            { id: 'edta', label: 'EDTA (0.5 M → 10 mM)', category: 'Buffers', reagentId: 'edta', name: 'EDTA Disodium Dihydrate', mw: 372.24, c1: 0.5, c1u: 'M' as ConcentrationUnit, c2: 10, c2u: 'mM' as ConcentrationUnit, v2: 100, v2u: 'mL' as VolumeUnit },
            { id: 'hepes', label: 'HEPES (1 M → 20 mM)', category: 'Buffers', reagentId: 'hepes', name: 'HEPES Free Acid', mw: 238.30, c1: 1, c1u: 'M' as ConcentrationUnit, c2: 20, c2u: 'mM' as ConcentrationUnit, v2: 500, v2u: 'mL' as VolumeUnit },
            { id: 'tae', label: 'TAE (50X → 1X)', category: 'Buffers', reagentId: 'tae-50x', name: 'TAE Buffer (50X Stock Premix)', mw: 100, c1: 50, c1u: 'M' as ConcentrationUnit, c2: 1, c2u: 'M' as ConcentrationUnit, v2: 1000, v2u: 'mL' as VolumeUnit },
            // Salts
            { id: 'nacl', label: 'NaCl (5 M → 150 mM)', category: 'Salts', reagentId: 'nacl', name: 'Sodium Chloride (NaCl)', mw: 58.44, c1: 5, c1u: 'M' as ConcentrationUnit, c2: 150, c2u: 'mM' as ConcentrationUnit, v2: 500, v2u: 'mL' as VolumeUnit },
            { id: 'kcl', label: 'KCl (3 M → 150 mM)', category: 'Salts', reagentId: 'kcl', name: 'Potassium Chloride (KCl)', mw: 74.55, c1: 3, c1u: 'M' as ConcentrationUnit, c2: 150, c2u: 'mM' as ConcentrationUnit, v2: 250, v2u: 'mL' as VolumeUnit },
            { id: 'mgcl2', label: 'MgCl₂ (1 M → 25 mM)', category: 'Salts', reagentId: 'mgcl2', name: 'Magnesium Chloride Hexahydrate', mw: 203.30, c1: 1, c1u: 'M' as ConcentrationUnit, c2: 25, c2u: 'mM' as ConcentrationUnit, v2: 50, v2u: 'mL' as VolumeUnit },
            { id: 'cacl2', label: 'CaCl₂ (1 M → 100 mM)', category: 'Salts', reagentId: 'cacl2', name: 'Calcium Chloride Dihydrate', mw: 147.01, c1: 1, c1u: 'M' as ConcentrationUnit, c2: 100, c2u: 'mM' as ConcentrationUnit, v2: 100, v2u: 'mL' as VolumeUnit },
            // Antibiotics
            { id: 'amp', label: 'Ampicillin (100 mg/mL → 100 µg/mL)', category: 'Antibiotics', reagentId: 'ampicillin', name: 'Ampicillin Sodium Salt', mw: 371.39, c1: 100, c1u: 'mg/mL' as ConcentrationUnit, c2: 100, c2u: 'ug/mL' as ConcentrationUnit, v2: 50, v2u: 'mL' as VolumeUnit },
            { id: 'kan', label: 'Kanamycin (50 mg/mL → 50 µg/mL)', category: 'Antibiotics', reagentId: 'kanamycin', name: 'Kanamycin Sulfate', mw: 582.58, c1: 50, c1u: 'mg/mL' as ConcentrationUnit, c2: 50, c2u: 'ug/mL' as ConcentrationUnit, v2: 50, v2u: 'mL' as VolumeUnit },
            { id: 'chlor', label: 'Chloramphenicol (34 mg/mL → 34 µg/mL)', category: 'Antibiotics', reagentId: 'chloramphenicol', name: 'Chloramphenicol', mw: 323.13, c1: 34, c1u: 'mg/mL' as ConcentrationUnit, c2: 34, c2u: 'ug/mL' as ConcentrationUnit, v2: 50, v2u: 'mL' as VolumeUnit },
            // Detergents
            { id: 'sds', label: 'SDS (10% → 0.1%)', category: 'Detergents', reagentId: 'sds', name: 'Sodium Dodecyl Sulfate (SDS)', mw: 288.38, c1: 10, c1u: '% w/v' as ConcentrationUnit, c2: 0.1, c2u: '% w/v' as ConcentrationUnit, v2: 500, v2u: 'mL' as VolumeUnit },
            { id: 'triton', label: 'Triton X-100 (10% → 0.1%)', category: 'Detergents', reagentId: 'triton-x100', name: 'Triton X-100 (Non-ionic detergent)', mw: 624.83, c1: 10, c1u: '% v/v' as ConcentrationUnit, c2: 0.1, c2u: '% v/v' as ConcentrationUnit, v2: 100, v2u: 'mL' as VolumeUnit },
            // Biochemicals
            { id: 'dtt', label: 'DTT (1 M → 1 mM)', category: 'Biochemicals', reagentId: 'dtt', name: 'Dithiothreitol (DTT / Cleland’s Reagent)', mw: 154.25, c1: 1, c1u: 'M' as ConcentrationUnit, c2: 1, c2u: 'mM' as ConcentrationUnit, v2: 10, v2u: 'mL' as VolumeUnit },
            { id: 'glu', label: 'Glucose (2 M → 25 mM)', category: 'Biochemicals', reagentId: 'glucose', name: 'D-Glucose Anhydrous (Dextrose)', mw: 180.16, c1: 2, c1u: 'M' as ConcentrationUnit, c2: 25, c2u: 'mM' as ConcentrationUnit, v2: 200, v2u: 'mL' as VolumeUnit },
            { id: 'urea', label: 'Urea (8 M → 2 M)', category: 'Biochemicals', reagentId: 'urea', name: 'Urea UltraPure', mw: 60.06, c1: 8, c1u: 'M' as ConcentrationUnit, c2: 2, c2u: 'M' as ConcentrationUnit, v2: 100, v2u: 'mL' as VolumeUnit },
            // Acids & Bases
            { id: 'hcl', label: 'HCl (12.1 M → 1 M)', category: 'Acids & Bases', reagentId: 'hcl-conc', name: 'Hydrochloric Acid (37% Concentrated)', mw: 36.46, c1: 12.1, c1u: 'M' as ConcentrationUnit, c2: 1, c2u: 'M' as ConcentrationUnit, v2: 500, v2u: 'mL' as VolumeUnit },
            { id: 'h2so4', label: 'H₂SO₄ (18 M → 0.5 M)', category: 'Acids & Bases', reagentId: 'h2so4-conc', name: 'Sulfuric Acid (98% Concentrated)', mw: 98.08, c1: 18, c1u: 'M' as ConcentrationUnit, c2: 0.5, c2u: 'M' as ConcentrationUnit, v2: 250, v2u: 'mL' as VolumeUnit },
            { id: 'naoh', label: 'NaOH (10 M → 1 M)', category: 'Acids & Bases', reagentId: 'naoh', name: 'Sodium Hydroxide (NaOH)', mw: 40.00, c1: 10, c1u: 'M' as ConcentrationUnit, c2: 1, c2u: 'M' as ConcentrationUnit, v2: 250, v2u: 'mL' as VolumeUnit },
          ]
            .filter((p) => presetCategory === 'All' || p.category === presetCategory)
            .map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-xs transition-colors whitespace-nowrap shrink-0 border border-slate-200/60 dark:border-slate-700/60"
              >
                {preset.label}
              </button>
            ))}
        </div>
      </div>

      {/* Main Grid: Controls on Left, Visualizer & Results on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input Parameters & Formula Configuration (7 cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs space-y-5">
          {/* Section Heading & Reagent Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Stock Dilution Formula (C₁V₁ = C₂V₂)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calculate stock volumes, target concentrations, and dilution factors
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenReagentModal}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/50 border border-cyan-200 dark:border-cyan-800 rounded-lg transition-colors"
              >
                <FlaskConical className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Search All Reagents (65+)</span>
              </button>
            </div>
          </div>

          {/* Solute Library Quick-Select Dropdown */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>Select Chemical Solute from Library (65+ Compounds):</span>
              </span>
              <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400">
                Auto-configures Stock & MW
              </span>
            </label>
            <div className="relative">
              <select
                value={currentSolute?.id || ''}
                onChange={(e) => handleSelectSolute(e.target.value)}
                className="w-full pl-3 pr-9 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-cyan-500 appearance-none font-medium cursor-pointer"
              >
                <option value="">-- Choose Solute / Reagent (or enter custom name below) --</option>
                {[
                  'Biological Buffers & Premixes',
                  'Salts & Minerals',
                  'Antibiotics & Selection Agents',
                  'Biochemicals & Enzymes',
                  'Detergents & Solvents',
                  'Concentrated Acids & Bases',
                  'Stains & Indicators',
                ].map((groupTitle) => {
                  const categoryKey =
                    groupTitle.includes('Buffers') ? 'Buffers' :
                    groupTitle.includes('Salts') ? 'Salts & Minerals' :
                    groupTitle.includes('Antibiotics') ? 'Antibiotics' :
                    groupTitle.includes('Biochemicals') ? 'Biochemicals' :
                    groupTitle.includes('Detergents') ? 'Detergents & Solvents' :
                    groupTitle.includes('Acids') ? 'Acids & Bases' : 'Stains & Indicators';

                  const reagentsInGroup = COMMON_REAGENTS.filter((r) => r.category === categoryKey);
                  if (reagentsInGroup.length === 0) return null;

                  return (
                    <optgroup key={groupTitle} label={`── ${groupTitle} ──`}>
                      {reagentsInGroup.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} — {r.defaultStockConc ? `Stock: ${r.defaultStockConc} ${r.defaultStockUnit}` : `MW: ${r.molecularWeight} g/mol`}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Solute Name & Molecular Weight Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Chemical / Solute Name
              </label>
              <input
                type="text"
                value={reagentName}
                onChange={(e) => setReagentName(e.target.value)}
                placeholder="e.g., Sodium Chloride, Tris-HCl, Ampicillin"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                <span>Molecular Wt.</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-mono">g/mol</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={molecularWeight}
                onChange={(e) => setMolecularWeight(e.target.value === '' ? '' : parseFloat(e.target.value))}
                placeholder="e.g. 58.44"
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
              />
            </div>
          </div>

          {/* Solute Intelligence Banner (if matched with library) */}
          {currentSolute && (
            <div className="bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {currentSolute.name}
                  </span>
                  <span className="font-mono text-cyan-700 dark:text-cyan-300 text-[11px] bg-cyan-50 dark:bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                    {currentSolute.formula}
                  </span>
                  {currentSolute.cas && (
                    <span className="font-mono text-slate-500 dark:text-slate-400 text-[10px]">
                      CAS: {currentSolute.cas}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {currentSolute.storage && (
                    <span className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                      <Thermometer className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                      {currentSolute.storage}
                    </span>
                  )}
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {currentSolute.category}
                  </span>
                </div>
              </div>

              {/* Hazards & Lab Prep Guidance */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
                <div className="space-y-1">
                  {currentSolute.hazards && currentSolute.hazards.length > 0 && (
                    <div className="flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-400 font-medium">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>Hazards: {currentSolute.hazards.join(', ')}</span>
                    </div>
                  )}
                  {currentSolute.notes && (
                    <div className="flex items-start gap-1.5 text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                      <Info className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                      <span>{currentSolute.notes}</span>
                    </div>
                  )}
                </div>

                {currentSolute.defaultStockConc && currentSolute.defaultStockUnit && (
                  <button
                    type="button"
                    onClick={() => {
                      setC1(currentSolute.defaultStockConc!);
                      setC1Unit(currentSolute.defaultStockUnit!);
                    }}
                    className="self-start sm:self-center shrink-0 px-2.5 py-1 text-[11px] font-medium font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-100/60 dark:bg-cyan-900/40 hover:bg-cyan-200/60 dark:hover:bg-cyan-800/40 rounded transition-colors"
                  >
                    Set Stock C₁ = {currentSolute.defaultStockConc} {currentSolute.defaultStockUnit}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Segmented Control: Solve For Variable */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Variable to Solve For:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setSolveFor('V1')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  solveFor === 'V1'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Stock Vol (V₁)
              </button>
              <button
                type="button"
                onClick={() => setSolveFor('C2')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  solveFor === 'C2'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Final Conc (C₂)
              </button>
              <button
                type="button"
                onClick={() => setSolveFor('V2')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  solveFor === 'V2'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Total Vol (V₂)
              </button>
              <button
                type="button"
                onClick={() => setSolveFor('C1')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
                  solveFor === 'C1'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Initial Conc (C₁)
              </button>
            </div>
          </div>

          {/* Equation Input Cards: C1, V1, C2, V2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Box 1: C1 (Initial Stock Concentration) */}
            <div
              className={`p-3.5 rounded-xl border transition-all ${
                solveFor === 'C1'
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20 ring-1 ring-cyan-500'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                <span>Stock Concentration (C₁)</span>
                {solveFor === 'C1' && (
                  <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 font-bold uppercase">
                    [SOLVING]
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  disabled={solveFor === 'C1'}
                  value={solveFor === 'C1' ? formatPrecision(calculation.C1, sigFigs) : c1}
                  onChange={(e) => setC1(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 5"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:bg-cyan-50/70 dark:disabled:bg-cyan-950/50 disabled:text-cyan-800 dark:disabled:text-cyan-300 disabled:border-cyan-400 dark:disabled:border-cyan-600/70 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
                <select
                  value={c1Unit}
                  onChange={(e) => setC1Unit(e.target.value as ConcentrationUnit)}
                  className="w-24 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden"
                >
                  <option value="M">M</option>
                  <option value="mM">mM</option>
                  <option value="uM">µM</option>
                  <option value="nM">nM</option>
                  <option value="pM">pM</option>
                  <option value="% w/v">% w/v</option>
                  <option value="% v/v">% v/v</option>
                  <option value="mg/mL">mg/mL</option>
                  <option value="ug/mL">µg/mL</option>
                  <option value="g/L">g/L</option>
                  <option value="N">N</option>
                </select>
              </div>
            </div>

            {/* Box 2: V1 (Stock Volume Aliquot) */}
            <div
              className={`p-3.5 rounded-xl border transition-all ${
                solveFor === 'V1'
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20 ring-1 ring-cyan-500'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                <span>Stock Volume Needed (V₁)</span>
                {solveFor === 'V1' && (
                  <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 font-bold uppercase">
                    [SOLVING]
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  disabled={solveFor === 'V1'}
                  value={solveFor === 'V1' ? formatPrecision(calculation.V1, sigFigs) : v1}
                  onChange={(e) => setV1(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 20"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:bg-cyan-50/70 dark:disabled:bg-cyan-950/50 disabled:text-cyan-800 dark:disabled:text-cyan-300 disabled:border-cyan-400 dark:disabled:border-cyan-600/70 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
                <select
                  value={v1Unit}
                  onChange={(e) => setV1Unit(e.target.value as VolumeUnit)}
                  className="w-24 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden"
                >
                  <option value="mL">mL</option>
                  <option value="uL">µL</option>
                  <option value="L">L</option>
                  <option value="dL">dL</option>
                  <option value="nL">nL</option>
                </select>
              </div>
            </div>

            {/* Box 3: C2 (Target Concentration) */}
            <div
              className={`p-3.5 rounded-xl border transition-all ${
                solveFor === 'C2'
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20 ring-1 ring-cyan-500'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                <span>Target Concentration (C₂)</span>
                {solveFor === 'C2' && (
                  <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 font-bold uppercase">
                    [SOLVING]
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  disabled={solveFor === 'C2'}
                  value={solveFor === 'C2' ? formatPrecision(calculation.C2, sigFigs) : c2}
                  onChange={(e) => setC2(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 0.2"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:bg-cyan-50/70 dark:disabled:bg-cyan-950/50 disabled:text-cyan-800 dark:disabled:text-cyan-300 disabled:border-cyan-400 dark:disabled:border-cyan-600/70 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
                <select
                  value={c2Unit}
                  onChange={(e) => setC2Unit(e.target.value as ConcentrationUnit)}
                  className="w-24 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden"
                >
                  <option value="M">M</option>
                  <option value="mM">mM</option>
                  <option value="uM">µM</option>
                  <option value="nM">nM</option>
                  <option value="pM">pM</option>
                  <option value="% w/v">% w/v</option>
                  <option value="% v/v">% v/v</option>
                  <option value="mg/mL">mg/mL</option>
                  <option value="ug/mL">µg/mL</option>
                  <option value="g/L">g/L</option>
                  <option value="N">N</option>
                </select>
              </div>
            </div>

            {/* Box 4: V2 (Target Total Volume) */}
            <div
              className={`p-3.5 rounded-xl border transition-all ${
                solveFor === 'V2'
                  ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20 ring-1 ring-cyan-500'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                <span>Target Final Volume (V₂)</span>
                {solveFor === 'V2' && (
                  <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400 font-bold uppercase">
                    [SOLVING]
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  disabled={solveFor === 'V2'}
                  value={solveFor === 'V2' ? formatPrecision(calculation.V2, sigFigs) : v2}
                  onChange={(e) => setV2(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="e.g. 500"
                  className="flex-1 px-3 py-2 text-sm font-mono font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 disabled:bg-cyan-50/70 dark:disabled:bg-cyan-950/50 disabled:text-cyan-800 dark:disabled:text-cyan-300 disabled:border-cyan-400 dark:disabled:border-cyan-600/70 focus:outline-hidden focus:ring-2 focus:ring-cyan-500"
                />
                <select
                  value={v2Unit}
                  onChange={(e) => setV2Unit(e.target.value as VolumeUnit)}
                  className="w-24 px-2 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-hidden"
                >
                  <option value="mL">mL</option>
                  <option value="uL">µL</option>
                  <option value="L">L</option>
                  <option value="dL">dL</option>
                  <option value="nL">nL</option>
                </select>
              </div>
            </div>
          </div>

          {/* Significant Figures & Precision Bar */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="font-mono">Display Precision:</span>
            <div className="flex items-center gap-1.5">
              {[2, 3, 4, 5, 6].map((fig) => (
                <button
                  key={fig}
                  type="button"
                  onClick={() => setSigFigs(fig)}
                  className={`w-6 h-6 rounded flex items-center justify-center font-mono text-xs transition-colors ${
                    sigFigs === fig
                      ? 'bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold'
                      : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {fig}
                </button>
              ))}
              <span className="text-[11px] ml-1">sig figs</span>
            </div>
          </div>

          {/* Diagnostic Warnings */}
          {calculation.warnings.length > 0 && (
            <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5 text-xs text-amber-800 dark:text-amber-300">
              {calculation.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Primary Action Buttons: Save & Create Label */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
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

            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
              Dilution Factor: <span className="font-bold text-slate-900 dark:text-slate-100">1:{calculation.dilutionFactor > 0 ? calculation.dilutionFactor.toFixed(2) : '—'}</span> ({calculation.dilutionFactor > 0 ? calculation.dilutionFactor.toFixed(1) : '—'}X)
            </div>
          </div>
        </div>

        {/* Right Column: Quantitative Dashboard & Protocol (5 cols) */}
        <div className="lg:col-span-5 space-y-4">

          {/* Quantitative Scientific Metrics Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <span className="text-[11px] uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 block font-semibold">
              Stoichiometric & Aliquot Summary
            </span>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-semibold">Stock Aliquot (V₁)</span>
                <span className="text-lg font-mono font-bold text-slate-900 dark:text-slate-100">
                  {formatPrecision(calculation.V1, sigFigs)}
                </span>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300 ml-1">{calculation.V1_unit}</span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-semibold">Solvent Diluent (V_solv)</span>
                <span className="text-lg font-mono font-bold text-cyan-600 dark:text-cyan-300">
                  {formatPrecision(calculation.V_solvent, sigFigs)}
                </span>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300 ml-1">{calculation.V_solvent_unit}</span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-semibold">Total Moles of Solute</span>
                <span className="text-base font-mono font-bold text-slate-800 dark:text-slate-100">
                  {calculation.molesSolute > 0 ? formatPrecision(calculation.molesSolute, sigFigs) : '—'}
                </span>
                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 ml-1">mol</span>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] uppercase font-mono text-slate-500 dark:text-slate-400 block font-semibold">Mass of Solute in Sol'n</span>
                <span className="text-base font-mono font-bold text-slate-800 dark:text-slate-100">
                  {calculation.massSoluteGrams ? formatPrecision(calculation.massSoluteGrams, sigFigs) : '—'}
                </span>
                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 ml-1">g</span>
              </div>
            </div>

            {/* Recommendations Strip */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {calculation.recommendations.map((rec, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <span className="text-cyan-600 dark:text-cyan-400 font-bold shrink-0">·</span>
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Step-by-Step Laboratory SOP / Protocol Box */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-mono tracking-wider text-slate-500 dark:text-slate-400 font-semibold">
                Laboratory Protocol (SOP)
              </span>
              <button
                type="button"
                onClick={handleCopySOP}
                className="flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400 hover:underline font-medium"
              >
                {copiedSOP ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSOP ? 'Copied Protocol' : 'Copy SOP'}</span>
              </button>
            </div>
            <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed select-all bg-slate-50 dark:bg-slate-850 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800">
              {protocolText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};

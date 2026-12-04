export type ConcentrationUnit = 'M' | 'mM' | 'uM' | 'nM' | 'pM' | '% w/v' | '% v/v' | 'mg/mL' | 'ug/mL' | 'ng/mL' | 'pg/mL' | 'g/L' | 'N';
export type VolumeUnit = 'L' | 'mL' | 'uL' | 'nL' | 'dL';

export type VariableToSolve = 'V1' | 'C2' | 'V2' | 'C1';

export interface ChemicalReagent {
  id: string;
  name: string;
  formula: string;
  cas?: string;
  molecularWeight: number; // g/mol
  density?: number; // g/mL (for liquid stocks)
  defaultStockConc?: number;
  defaultStockUnit?: ConcentrationUnit;
  category: 'Salts & Minerals' | 'Buffers' | 'Acids & Bases' | 'Detergents & Solvents' | 'Biochemicals' | 'Antibiotics' | 'Stains & Indicators';
  hazards?: string[];
  storage?: 'Room Temp' | '4°C' | '-20°C' | 'Protect from light';
  notes?: string;
}

export interface DilutionCalculationResult {
  C1: number;
  C1_unit: ConcentrationUnit;
  V1: number;
  V1_unit: VolumeUnit;
  C2: number;
  C2_unit: ConcentrationUnit;
  V2: number;
  V2_unit: VolumeUnit;
  V_solvent: number;
  V_solvent_unit: VolumeUnit;
  dilutionFactor: number;
  molesSolute: number; // in moles
  massSoluteGrams?: number;
  warnings: string[];
  recommendations: string[];
}

export interface SerialDilutionStep {
  step: number;
  label: string;
  transferVolume: number;
  diluentVolume: number;
  totalVolume: number;
  concentration: number;
  concentrationFormatted: string;
  dilutionFactor: number;
  cumulativeFactor: number;
}

export interface BufferComponent {
  id: string;
  name: string;
  stockConc: number;
  stockUnit: ConcentrationUnit;
  targetConc: number;
  targetUnit: ConcentrationUnit;
  calculatedStockVol: number; // in final volume's unit
  molecularWeight?: number;
}

export interface SavedDilutionRecord {
  id: string;
  timestamp: string;
  reagentName: string;
  mode: 'single' | 'serial' | 'solid' | 'mastermix';
  summary: string;
  details: Record<string, any>;
  notes?: string;
}

import { ConcentrationUnit, VolumeUnit } from '../types/dilution';

// Standard IUPAC Atomic Weights (g/mol)
export const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81,
  C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.180,
  Na: 22.990, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974,
  S: 32.06, Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078,
  Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938,
  Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38,
  Ga: 69.723, Ge: 72.630, As: 74.922, Se: 78.971, Br: 79.904,
  Kr: 83.798, Rb: 85.468, Sr: 87.62, Y: 88.906, Zr: 91.224,
  Nb: 92.906, Mo: 95.95, Tc: 98.0, Ru: 101.07, Rh: 102.91,
  Pd: 106.42, Ag: 107.87, Cd: 112.41, In: 114.82, Sn: 118.71,
  Sb: 121.76, Te: 127.60, I: 126.90, Xe: 131.29, Cs: 132.91,
  Ba: 137.33, La: 138.91, Ce: 140.12, Pr: 140.91, Nd: 144.24,
  W: 183.84, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2,
  Bi: 208.98, U: 238.03
};

// Volume conversion to base unit: Liters (L)
export const VOLUME_TO_LITERS: Record<VolumeUnit, number> = {
  L: 1,
  dL: 0.1,
  mL: 1e-3,
  uL: 1e-6,
  nL: 1e-9,
};

// Convert volume between any two units
export function convertVolume(val: number, from: VolumeUnit, to: VolumeUnit): number {
  const liters = val * VOLUME_TO_LITERS[from];
  return liters / VOLUME_TO_LITERS[to];
}

// Convert concentration to molarity (M = mol/L) given molecular weight in g/mol
// If MW is not available for mass-based units, return null
export function convertConcentrationToMolar(
  conc: number,
  unit: ConcentrationUnit,
  mw?: number
): number | null {
  switch (unit) {
    case 'M': return conc;
    case 'mM': return conc * 1e-3;
    case 'uM': return conc * 1e-6;
    case 'nM': return conc * 1e-9;
    case 'pM': return conc * 1e-12;
    case 'N': return conc; // assuming monoprotic valence n=1 default
    case 'g/L':
      if (!mw || mw <= 0) return null;
      return conc / mw;
    case 'mg/mL':
      // 1 mg/mL = 1 g/L
      if (!mw || mw <= 0) return null;
      return conc / mw;
    case 'ug/mL':
      // 1 ug/mL = 1 mg/L = 0.001 g/L
      if (!mw || mw <= 0) return null;
      return (conc * 1e-3) / mw;
    case 'ng/mL':
      // 1 ng/mL = 1e-6 g/L
      if (!mw || mw <= 0) return null;
      return (conc * 1e-6) / mw;
    case 'pg/mL':
      // 1 pg/mL = 1e-9 g/L
      if (!mw || mw <= 0) return null;
      return (conc * 1e-9) / mw;
    case '% w/v':
      // 1% w/v = 1 g / 100 mL = 10 g/L
      if (!mw || mw <= 0) return null;
      return (conc * 10) / mw;
    case '% v/v':
      // For pure volumetric dilution without MW
      return conc;
    default:
      return conc;
  }
}

// Convert molarity (M) to another concentration unit
export function convertMolarToUnit(
  molar: number,
  targetUnit: ConcentrationUnit,
  mw?: number
): number | null {
  switch (targetUnit) {
    case 'M': return molar;
    case 'mM': return molar * 1e3;
    case 'uM': return molar * 1e6;
    case 'nM': return molar * 1e9;
    case 'pM': return molar * 1e12;
    case 'N': return molar;
    case 'g/L':
      if (!mw || mw <= 0) return null;
      return molar * mw;
    case 'mg/mL':
      if (!mw || mw <= 0) return null;
      return molar * mw;
    case 'ug/mL':
      if (!mw || mw <= 0) return null;
      return (molar * mw) * 1e3;
    case 'ng/mL':
      if (!mw || mw <= 0) return null;
      return (molar * mw) * 1e6;
    case 'pg/mL':
      if (!mw || mw <= 0) return null;
      return (molar * mw) * 1e9;
    case '% w/v':
      if (!mw || mw <= 0) return null;
      return (molar * mw) / 10;
    case '% v/v':
      return molar;
    default:
      return molar;
  }
}

/**
 * Parses a chemical formula (including parentheses & hydrates)
 * Examples: 'NaCl', 'Ca(OH)2', 'CuSO4*5H2O', 'Fe2(SO4)3.7H2O', '(NH4)2SO4'
 */
export function parseChemicalFormula(input: string): {
  mw: number;
  elements: Record<string, number>;
  formatted: string;
  error?: string;
} {
  const clean = input.trim();
  if (!clean) {
    return { mw: 0, elements: {}, formatted: '' };
  }

  try {
    // Split hydrate parts (* or · or .)
    const hydrateParts = clean.split(/[*·•]/);
    const mainFormula = hydrateParts[0].trim();
    const hydrateString = hydrateParts.length > 1 ? hydrateParts.slice(1).join('') : null;

    const mainCounts = parseFormulaComponent(mainFormula);
    const totalCounts: Record<string, number> = { ...mainCounts };

    if (hydrateString) {
      // Check hydrate coefficient e.g. "5H2O" -> coef=5, subFormula="H2O"
      const match = hydrateString.match(/^(\d*)(.*)$/);
      const coef = match && match[1] ? parseInt(match[1], 10) : 1;
      const hydrateSub = match && match[2] ? match[2].trim() : 'H2O';
      const hydrateCounts = parseFormulaComponent(hydrateSub);

      for (const [el, count] of Object.entries(hydrateCounts)) {
        totalCounts[el] = (totalCounts[el] || 0) + count * coef;
      }
    }

    let totalMW = 0;
    for (const [el, count] of Object.entries(totalCounts)) {
      const weight = ATOMIC_WEIGHTS[el];
      if (!weight) {
        return {
          mw: 0,
          elements: {},
          formatted: clean,
          error: `Unrecognized chemical element symbol: "${el}"`
        };
      }
      totalMW += weight * count;
    }

    return {
      mw: Number(totalMW.toFixed(4)),
      elements: totalCounts,
      formatted: clean
    };
  } catch (err: any) {
    return {
      mw: 0,
      elements: {},
      formatted: clean,
      error: err?.message || 'Invalid chemical formula syntax'
    };
  }
}

function parseFormulaComponent(formula: string): Record<string, number> {
  const elementCounts: Record<string, number> = {};

  // Regex tokenizer: matches ( ... ) followed by optional number OR Element followed by optional number
  let str = formula.replace(/\s+/g, '');
  
  // Recursively expand parentheses
  while (str.includes('(')) {
    const openIdx = str.lastIndexOf('(');
    const closeIdx = str.indexOf(')', openIdx);
    if (closeIdx === -1) {
      throw new Error('Unbalanced opening parenthesis');
    }

    const sub = str.slice(openIdx + 1, closeIdx);
    const after = str.slice(closeIdx + 1);
    const numMatch = after.match(/^(\d+)/);
    const multiplier = numMatch ? parseInt(numMatch[1], 10) : 1;
    const numLen = numMatch ? numMatch[1].length : 0;

    // Expand sub-formula by multiplier
    const subCounts = parseSimpleFormula(sub);
    let expanded = '';
    for (const [el, count] of Object.entries(subCounts)) {
      expanded += `${el}${count * multiplier}`;
    }

    str = str.slice(0, openIdx) + expanded + str.slice(closeIdx + 1 + numLen);
  }

  return parseSimpleFormula(str);
}

function parseSimpleFormula(simple: string): Record<string, number> {
  const counts: Record<string, number> = {};
  const regex = /([A-Z][a-z]*)(\d*)/g;
  let match;
  let consumedLength = 0;

  while ((match = regex.exec(simple)) !== null) {
    const el = match[1];
    const qty = match[2] ? parseInt(match[2], 10) : 1;
    counts[el] = (counts[el] || 0) + qty;
    consumedLength += match[0].length;
  }

  if (consumedLength !== simple.length) {
    throw new Error(`Unexpected character in formula near "${simple}"`);
  }

  return counts;
}

/**
 * Format numbers according to scientific rigor & precision
 */
export function formatPrecision(val: number, sigFigs: number = 4): string {
  if (val === 0) return '0';
  if (!Number.isFinite(val)) return '—';

  const abs = Math.abs(val);
  // Very small or large numbers use scientific notation
  if (abs < 0.001 || abs >= 100000) {
    return val.toExponential(sigFigs - 1);
  }

  // Format to given significant figures
  return Number(val.toPrecision(sigFigs)).toString();
}

/**
 * Recommend laboratory glassware & pipettes based on target volume
 */
export function recommendGlassware(volumeInLiters: number): {
  type: string;
  glassware: string;
  pipette: string;
  tipColor: string;
} {
  const uL = volumeInLiters * 1e6;
  const mL = volumeInLiters * 1e3;

  let pipette = '';
  let tipColor = 'bg-blue-500';

  if (uL < 0.5) {
    pipette = 'Sub-microliter (<0.5 µL): HIGH ERROR RISK. Perform 2-step serial dilution';
    tipColor = 'bg-rose-500';
  } else if (uL <= 2) {
    pipette = 'P2 Micropipette (0.2–2 µL)';
    tipColor = 'bg-red-500';
  } else if (uL <= 10) {
    pipette = 'P10 Micropipette (0.5–10 µL)';
    tipColor = 'bg-gray-400';
  } else if (uL <= 20) {
    pipette = 'P20 Micropipette (2–20 µL)';
    tipColor = 'bg-amber-400';
  } else if (uL <= 200) {
    pipette = 'P200 Micropipette (20–200 µL)';
    tipColor = 'bg-amber-500';
  } else if (uL <= 1000) {
    pipette = 'P1000 Micropipette (100–1000 µL)';
    tipColor = 'bg-blue-500';
  } else if (mL <= 5) {
    pipette = 'P5000 Micropipette or 5 mL Serological Pipette';
    tipColor = 'bg-indigo-500';
  } else if (mL <= 10) {
    pipette = '10 mL Serological Pipette / Class-A Volumetric Pipette';
    tipColor = 'bg-teal-500';
  } else if (mL <= 25) {
    pipette = '25 mL Serological Pipette';
    tipColor = 'bg-emerald-500';
  } else {
    pipette = 'Graduated Cylinder or Peristaltic Dispenser';
    tipColor = 'bg-slate-500';
  }

  let glassware = '';
  if (mL <= 1.5) {
    glassware = '1.5 mL Microcentrifuge Tube (Eppendorf)';
  } else if (mL <= 15) {
    glassware = '15 mL Conical Falcon Tube';
  } else if (mL <= 50) {
    glassware = '50 mL Conical Falcon Tube or 50 mL Volumetric Flask';
  } else if (mL <= 100) {
    glassware = '100 mL Class-A Volumetric Flask';
  } else if (mL <= 250) {
    glassware = '250 mL Class-A Volumetric Flask';
  } else if (mL <= 500) {
    glassware = '500 mL Class-A Volumetric Flask';
  } else if (mL <= 1000) {
    glassware = '1 L Class-A Volumetric Flask';
  } else {
    glassware = '2 L Carboy or Large Laboratory Bottle';
  }

  return {
    type: mL >= 50 ? 'Volumetric Flask' : 'Falcon/Microfuge Tube',
    glassware,
    pipette,
    tipColor
  };
}

export type ElementCategory =
  | 'Alkali Metal'
  | 'Alkaline Earth'
  | 'Transition Metal'
  | 'Post-Transition'
  | 'Metalloid'
  | 'Nonmetal'
  | 'Halogen'
  | 'Noble Gas'
  | 'Lanthanide'
  | 'Actinide';

export type ElementBlock = 's' | 'p' | 'd' | 'f';

export type ElementPhase = 'Solid' | 'Liquid' | 'Gas';

export interface Nfpa704Hazard {
  health: 0 | 1 | 2 | 3 | 4;
  flammability: 0 | 1 | 2 | 3 | 4;
  reactivity: 0 | 1 | 2 | 3 | 4;
  specific?: string;
}

export interface ChemicalElement {
  number: number;
  symbol: string;
  nameEn: string;
  nameBn: string;
  latinName: string;
  atomicMass: number;
  category: ElementCategory;
  period: number;
  group: number; // 1..18 (Lanthanides/Actinides use 3)
  block: ElementBlock;
  shells: number[];
  electronConfig: string;
  nobleConfig: string;
  phaseAtSTP: ElementPhase;
  meltingPointK: number | null;
  boilingPointK: number | null;
  density: number | null; // g/cm³
  electronegativity: number | null; // Pauling
  atomicRadiusPm: number | null;
  ionizationEnergy: number | null; // kJ/mol
  discoveredYear: string;
  discoveredBy: string;
  countryOfDiscovery: string;
  radioactive: boolean;
  halfLife: string;
  nfpa704: Nfpa704Hazard;
  universePercent: number;
  sunPercent: number;
  earthCrustPercent: number;
}

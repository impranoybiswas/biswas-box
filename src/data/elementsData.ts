import type {
  ChemicalElement,
  ElementBlock,
  ElementCategory,
  ElementPhase,
  Nfpa704Hazard,
} from '@/types/periodic';

// Compact tuple per element:
// [number, symbol, nameEn, nameBn, latinName, atomicMass, category, period, group, block, shells,
//  meltingPointK, boilingPointK, density, electronegativity, atomicRadiusPm, ionizationEnergy,
//  discoveredYear, discoveredBy, countryOfDiscovery, radioactive, halfLife, nfpa704,
//  universePercent, sunPercent, earthCrustPercent]
type RawElementTuple = [
  number,
  string,
  string,
  string,
  string,
  number,
  ElementCategory,
  number,
  number,
  ElementBlock,
  number[],
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
  string,
  string,
  string,
  boolean,
  string,
  Nfpa704Hazard,
  number,
  number,
  number,
];

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
};

function toSup(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUPERSCRIPTS[d] ?? d)
    .join('');
}

const ORBITAL_ORDER: Array<[string, number]> = [
  ['1s', 2],
  ['2s', 2],
  ['2p', 6],
  ['3s', 2],
  ['3p', 6],
  ['4s', 2],
  ['3d', 10],
  ['4p', 6],
  ['5s', 2],
  ['4d', 10],
  ['5p', 6],
  ['6s', 2],
  ['4f', 14],
  ['5d', 10],
  ['6p', 6],
  ['7s', 2],
  ['5f', 14],
  ['6d', 10],
  ['7p', 6],
];

const CONFIG_OVERRIDES: Record<number, string> = {
  24: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁵ 4s¹',
  29: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s¹',
  41: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d⁴ 5s¹',
  42: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d⁵ 5s¹',
  44: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d⁷ 5s¹',
  45: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d⁸ 5s¹',
  46: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰',
  47: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s¹',
  57: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 5d¹ 6s²',
  58: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹ 5d¹ 6s²',
  64: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f⁷ 5d¹ 6s²',
  78: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d⁹ 6s¹',
  79: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s¹',
  89: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 6d¹ 7s²',
  90: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 6d² 7s²',
  91: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 5f² 6d¹ 7s²',
  92: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 5f³ 6d¹ 7s²',
  93: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 5f⁴ 6d¹ 7s²',
  96: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 5f⁷ 6d¹ 7s²',
  103: '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶ 4f¹⁴ 5d¹⁰ 6s² 6p⁶ 5f¹⁴ 7s² 7p¹',
};

function computeElectronConfig(atomicNumber: number): string {
  if (CONFIG_OVERRIDES[atomicNumber]) return CONFIG_OVERRIDES[atomicNumber];
  let rem = atomicNumber;
  const parts: string[] = [];
  for (const [orb, cap] of ORBITAL_ORDER) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    parts.push(`${orb}${toSup(take)}`);
    rem -= take;
  }
  return parts.join(' ');
}

const NOBLE_CORES: Array<{ z: number; sym: string; prefixLen: number }> = [
  { z: 86, sym: '[Rn]', prefixLen: 15 },
  { z: 54, sym: '[Xe]', prefixLen: 11 },
  { z: 36, sym: '[Kr]', prefixLen: 8 },
  { z: 18, sym: '[Ar]', prefixLen: 5 },
  { z: 10, sym: '[Ne]', prefixLen: 3 },
  { z: 2, sym: '[He]', prefixLen: 1 },
];

function computeNobleConfig(atomicNumber: number, fullConfig: string): string {
  const parts = fullConfig.split(' ');
  for (const core of NOBLE_CORES) {
    if (atomicNumber > core.z && parts.length > core.prefixLen) {
      return `${core.sym} ${parts.slice(core.prefixLen).join(' ')}`;
    }
  }
  return fullConfig;
}

function inferPhaseAtSTP(
  meltingPointK: number | null,
  boilingPointK: number | null,
  category: ElementCategory
): ElementPhase {
  const stpK = 298.15;
  if (boilingPointK !== null && stpK >= boilingPointK) return 'Gas';
  if (meltingPointK !== null && stpK >= meltingPointK) return 'Liquid';
  if (meltingPointK === null && category === 'Noble Gas') return 'Gas';
  return 'Solid';
}

const RAW_ELEMENTS: RawElementTuple[] = [
  [1, 'H', 'Hydrogen', 'হাইড্রোজেন', 'Hydrogenium', 1.008, 'Nonmetal', 1, 1, 's', [1], 14.01, 20.28, 0.00008988, 2.2, 53, 1312, '1766', 'Henry Cavendish', 'United Kingdom', false, 'Stable', { health: 0, flammability: 4, reactivity: 0 }, 75, 75, 0.15],
  [2, 'He', 'Helium', 'হিলিয়াম', 'Helium', 4.0026, 'Noble Gas', 1, 18, 's', [2], 0.95, 4.22, 0.0001785, null, 31, 2372.3, '1868', 'Pierre Janssen & Norman Lockyer', 'France / UK', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 23, 23, 0.0000005],
  [3, 'Li', 'Lithium', 'লিথিয়াম', 'Lithium', 6.94, 'Alkali Metal', 2, 1, 's', [2, 1], 453.65, 1603, 0.534, 0.98, 167, 520.2, '1817', 'Johan August Arfwedson', 'Sweden', false, 'Stable', { health: 3, flammability: 2, reactivity: 2, specific: 'W' }, 0.0000006, 0.000000006, 0.0017],
  [4, 'Be', 'Beryllium', 'বেরিলিয়াম', 'Beryllium', 9.0122, 'Alkaline Earth', 2, 2, 's', [2, 2], 1560, 2742, 1.85, 1.57, 112, 899.5, '1798', 'Louis Nicolas Vauquelin', 'France', false, 'Stable', { health: 4, flammability: 1, reactivity: 0 }, 0.0000001, 0.00000001, 0.00019],
  [5, 'B', 'Boron', 'বোরন', 'Borum', 10.81, 'Metalloid', 2, 13, 'p', [2, 3], 2349, 4200, 2.34, 2.04, 87, 800.6, '1808', 'Joseph Louis Gay-Lussac & Humphry Davy', 'France / UK', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.0000001, 0.0000002, 0.00086],
  [6, 'C', 'Carbon', 'কার্বন', 'Carboneum', 12.011, 'Nonmetal', 2, 14, 'p', [2, 4], 3823, 4098, 2.267, 2.55, 67, 1086.5, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.5, 0.3, 0.18],
  [7, 'N', 'Nitrogen', 'নাইট্রোজেন', 'Nitrogenium', 14.007, 'Nonmetal', 2, 15, 'p', [2, 5], 63.15, 77.36, 0.0012506, 3.04, 56, 1402.3, '1772', 'Daniel Rutherford', 'Scotland', false, 'Stable', { health: 2, flammability: 0, reactivity: 0 }, 0.1, 0.1, 0.002],
  [8, 'O', 'Oxygen', 'অক্সিজেন', 'Oxygenium', 15.999, 'Nonmetal', 2, 16, 'p', [2, 6], 54.36, 90.2, 0.001429, 3.44, 48, 1313.9, '1774', 'Joseph Priestley & Carl Wilhelm Scheele', 'UK / Sweden', false, 'Stable', { health: 0, flammability: 0, reactivity: 0, specific: 'OX' }, 1, 0.9, 46],
  [9, 'F', 'Fluorine', 'ফ্লোরিন', 'Fluorum', 18.998, 'Halogen', 2, 17, 'p', [2, 7], 53.48, 85.03, 0.001696, 3.98, 42, 1681, '1886', 'Henri Moissan', 'France', false, 'Stable', { health: 4, flammability: 0, reactivity: 4, specific: 'OX' }, 0.00004, 0.00005, 0.054],
  [10, 'Ne', 'Neon', 'নিয়ন', 'Neon', 20.18, 'Noble Gas', 2, 18, 'p', [2, 8], 24.56, 27.1, 0.0008999, null, 38, 2080.7, '1898', 'William Ramsay & Morris Travers', 'United Kingdom', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 0.13, 0.1, 0.0000003],
  [11, 'Na', 'Sodium', 'সোডিয়াম', 'Natrium', 22.99, 'Alkali Metal', 3, 1, 's', [2, 8, 1], 370.94, 1156, 0.968, 0.93, 190, 495.8, '1807', 'Humphry Davy', 'United Kingdom', false, 'Stable', { health: 3, flammability: 3, reactivity: 2, specific: 'W' }, 0.002, 0.004, 2.3],
  [12, 'Mg', 'Magnesium', 'ম্যাগনেসিয়াম', 'Magnesium', 24.305, 'Alkaline Earth', 3, 2, 's', [2, 8, 2], 923, 1363, 1.738, 1.31, 145, 737.7, '1755', 'Joseph Black', 'Scotland', false, 'Stable', { health: 0, flammability: 1, reactivity: 1, specific: 'W' }, 0.06, 0.07, 2.9],
  [13, 'Al', 'Aluminum', 'অ্যালুমিনিয়াম', 'Aluminium', 26.982, 'Post-Transition', 3, 13, 'p', [2, 8, 3], 933.47, 2743, 2.7, 1.61, 118, 577.5, '1825', 'Hans Christian Ørsted', 'Denmark', false, 'Stable', { health: 0, flammability: 1, reactivity: 0 }, 0.005, 0.006, 8.1],
  [14, 'Si', 'Silicon', 'সিলিকন', 'Silicium', 28.085, 'Metalloid', 3, 14, 'p', [2, 8, 4], 1687, 3538, 2.329, 1.9, 111, 786.5, '1824', 'Jöns Jacob Berzelius', 'Sweden', false, 'Stable', { health: 0, flammability: 1, reactivity: 0 }, 0.07, 0.09, 27],
  [15, 'P', 'Phosphorus', 'ফসফরাস', 'Phosphorus', 30.974, 'Nonmetal', 3, 15, 'p', [2, 8, 5], 317.3, 553.7, 1.823, 2.19, 98, 1011.8, '1669', 'Hennig Brand', 'Germany', false, 'Stable', { health: 4, flammability: 4, reactivity: 2 }, 0.0007, 0.0007, 0.1],
  [16, 'S', 'Sulfur', 'সালফার', 'Sulphur', 32.06, 'Nonmetal', 3, 16, 'p', [2, 8, 6], 388.36, 717.8, 2.07, 2.58, 88, 999.6, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.05, 0.04, 0.042],
  [17, 'Cl', 'Chlorine', 'ক্লোরিন', 'Chlorum', 35.45, 'Halogen', 3, 17, 'p', [2, 8, 7], 171.6, 239.11, 0.003214, 3.16, 79, 1251.2, '1774', 'Carl Wilhelm Scheele', 'Sweden', false, 'Stable', { health: 4, flammability: 0, reactivity: 0, specific: 'OX' }, 0.0001, 0.0008, 0.017],
  [18, 'Ar', 'Argon', 'আর্গন', 'Argon', 39.948, 'Noble Gas', 3, 18, 'p', [2, 8, 8], 83.81, 87.3, 0.001784, null, 71, 1520.6, '1894', 'Lord Rayleigh & William Ramsay', 'United Kingdom', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 0.02, 0.007, 0.00015],
  [19, 'K', 'Potassium', 'পটাশিয়াম', 'Kalium', 39.098, 'Alkali Metal', 4, 1, 's', [2, 8, 8, 1], 336.7, 1032, 0.862, 0.82, 243, 418.8, '1807', 'Humphry Davy', 'United Kingdom', false, 'Stable', { health: 3, flammability: 3, reactivity: 2, specific: 'W' }, 0.0003, 0.0004, 1.5],
  [20, 'Ca', 'Calcium', 'ক্যালসিয়াম', 'Calcium', 40.078, 'Alkaline Earth', 4, 2, 's', [2, 8, 8, 2], 1115, 1757, 1.55, 1.0, 194, 589.8, '1808', 'Humphry Davy', 'United Kingdom', false, 'Stable', { health: 3, flammability: 1, reactivity: 2, specific: 'W' }, 0.007, 0.007, 5.0],
  [21, 'Sc', 'Scandium', 'স্ক্যান্ডিয়াম', 'Scandium', 44.956, 'Transition Metal', 4, 3, 'd', [2, 8, 9, 2], 1814, 3109, 2.985, 1.36, 184, 633.1, '1879', 'Lars Fredrik Nilson', 'Sweden', false, 'Stable', { health: 0, flammability: 1, reactivity: 0 }, 0.000003, 0.000004, 0.0026],
  [22, 'Ti', 'Titanium', 'টাইটানিয়াম', 'Titanium', 47.867, 'Transition Metal', 4, 4, 'd', [2, 8, 10, 2], 1941, 3560, 4.506, 1.54, 176, 658.8, '1791', 'William Gregor', 'United Kingdom', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0003, 0.0004, 0.66],
  [23, 'V', 'Vanadium', 'ভ্যানাডিয়াম', 'Vanadium', 50.942, 'Transition Metal', 4, 5, 'd', [2, 8, 11, 2], 2183, 3680, 6.11, 1.63, 171, 650.9, '1801', 'Andrés Manuel del Río', 'Mexico', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.0001, 0.00004, 0.019],
  [24, 'Cr', 'Chromium', 'ক্রোমিয়াম', 'Chromium', 51.996, 'Transition Metal', 4, 6, 'd', [2, 8, 13, 1], 2180, 2944, 7.15, 1.66, 166, 652.9, '1797', 'Louis Nicolas Vauquelin', 'France', false, 'Stable', { health: 2, flammability: 0, reactivity: 0 }, 0.0015, 0.002, 0.014],
  [25, 'Mn', 'Manganese', 'ম্যাঙ্গানিজ', 'Manganum', 54.938, 'Transition Metal', 4, 7, 'd', [2, 8, 13, 2], 1519, 2334, 7.21, 1.55, 161, 717.3, '1774', 'Johan Gottlieb Gahn', 'Sweden', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.0008, 0.001, 0.11],
  [26, 'Fe', 'Iron', 'লোহা (আয়রন)', 'Ferrum', 55.845, 'Transition Metal', 4, 8, 'd', [2, 8, 14, 2], 1811, 3134, 7.874, 1.83, 156, 762.5, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.11, 0.1, 6.3],
  [27, 'Co', 'Cobalt', 'কোবাল্ট', 'Cobaltum', 58.933, 'Transition Metal', 4, 9, 'd', [2, 8, 15, 2], 1768, 3200, 8.9, 1.88, 152, 760.4, '1735', 'Georg Brandt', 'Sweden', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.0003, 0.0004, 0.003],
  [28, 'Ni', 'Nickel', 'নিকেল', 'Niccolum', 58.693, 'Transition Metal', 4, 10, 'd', [2, 8, 16, 2], 1728, 3003, 8.908, 1.91, 149, 737.1, '1751', 'Axel Fredrik Cronstedt', 'Sweden', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.006, 0.008, 0.009],
  [29, 'Cu', 'Copper', 'তামা (কপার)', 'Cuprum', 63.546, 'Transition Metal', 4, 11, 'd', [2, 8, 18, 1], 1357.77, 2835, 8.96, 1.9, 145, 745.5, 'Ancient', 'Prehistoric', 'Middle East', false, 'Stable', { health: 2, flammability: 0, reactivity: 0 }, 0.000006, 0.00007, 0.0068],
  [30, 'Zn', 'Zinc', 'দস্তা (জিংক)', 'Zincum', 65.38, 'Transition Metal', 4, 12, 'd', [2, 8, 18, 2], 692.68, 1180, 7.14, 1.65, 142, 906.4, '1746', 'Andreas Sigismund Marggraf', 'Germany', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00003, 0.0002, 0.0079],
  [31, 'Ga', 'Gallium', 'গ্যালিয়াম', 'Gallium', 69.723, 'Post-Transition', 4, 13, 'p', [2, 8, 18, 3], 302.91, 2673, 5.91, 1.81, 136, 578.8, '1875', 'Lecoq de Boisbaudran', 'France', false, 'Stable', { health: 2, flammability: 0, reactivity: 0 }, 0.000001, 0.000004, 0.0019],
  [32, 'Ge', 'Germanium', 'জার্মেনিয়াম', 'Germanium', 72.63, 'Metalloid', 4, 14, 'p', [2, 8, 18, 4], 1211.4, 3106, 5.323, 2.01, 125, 762, '1886', 'Clemens Winkler', 'Germany', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00002, 0.00002, 0.00014],
  [33, 'As', 'Arsenic', 'আর্সেনিক', 'Arsenicum', 74.922, 'Metalloid', 4, 15, 'p', [2, 8, 18, 5], 1090, 887, 5.727, 2.18, 114, 947, 'Ancient', 'Albertus Magnus', 'Germany', false, 'Stable', { health: 3, flammability: 1, reactivity: 0 }, 0.0000008, 0.000001, 0.00021],
  [34, 'Se', 'Selenium', 'সেলেনিয়াম', 'Selenium', 78.971, 'Nonmetal', 4, 16, 'p', [2, 8, 18, 6], 494, 958, 4.81, 2.55, 103, 941, '1817', 'Jöns Jacob Berzelius', 'Sweden', false, 'Stable', { health: 3, flammability: 1, reactivity: 0 }, 0.000003, 0.000004, 0.000005],
  [35, 'Br', 'Bromine', 'ব্রোমিন', 'Bromum', 79.904, 'Halogen', 4, 17, 'p', [2, 8, 18, 7], 265.8, 332, 3.1028, 2.96, 94, 1139.9, '1826', 'Antoine Jérôme Balard', 'France', false, 'Stable', { health: 3, flammability: 0, reactivity: 0, specific: 'OX' }, 0.0000007, 0.000001, 0.0003],
  [36, 'Kr', 'Krypton', 'ক্রিপ্টন', 'Krypton', 83.798, 'Noble Gas', 4, 18, 'p', [2, 8, 18, 8], 115.78, 119.93, 0.003749, 3.0, 88, 1350.8, '1898', 'William Ramsay & Morris Travers', 'United Kingdom', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 0.000004, 0.00001, 0.00000001],
  [37, 'Rb', 'Rubidium', 'রুবিডিয়াম', 'Rubidium', 85.468, 'Alkali Metal', 5, 1, 's', [2, 8, 18, 8, 1], 312.45, 961, 1.532, 0.82, 265, 403, '1861', 'Robert Bunsen & Gustav Kirchhoff', 'Germany', false, 'Stable', { health: 3, flammability: 3, reactivity: 2, specific: 'W' }, 0.000001, 0.000003, 0.006],
  [38, 'Sr', 'Strontium', 'স্ট্রনশিয়াম', 'Strontium', 87.62, 'Alkaline Earth', 5, 2, 's', [2, 8, 18, 8, 2], 1050, 1650, 2.64, 0.95, 219, 549.5, '1790', 'Adair Crawford', 'Scotland', false, 'Stable', { health: 2, flammability: 2, reactivity: 1, specific: 'W' }, 0.000004, 0.000005, 0.036],
  [39, 'Y', 'Yttrium', 'ইট্রিয়াম', 'Yttrium', 88.906, 'Transition Metal', 5, 3, 'd', [2, 8, 18, 9, 2], 1799, 3203, 4.472, 1.22, 212, 600, '1794', 'Johan Gadolin', 'Finland', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000007, 0.000001, 0.0029],
  [40, 'Zr', 'Zirconium', 'জিরকোনিয়াম', 'Zirconium', 91.224, 'Transition Metal', 5, 4, 'd', [2, 8, 18, 10, 2], 2128, 4650, 6.52, 1.33, 206, 640.1, '1789', 'Martin Heinrich Klaproth', 'Germany', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.000005, 0.000004, 0.013],
  [41, 'Nb', 'Niobium', 'নাইওবিয়াম', 'Niobium', 92.906, 'Transition Metal', 5, 5, 'd', [2, 8, 18, 12, 1], 2750, 5017, 8.57, 1.6, 198, 652.1, '1801', 'Charles Hatchett', 'United Kingdom', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000004, 0.0017],
  [42, 'Mo', 'Molybdenum', 'মলিবডেনাম', 'Molybdaenum', 95.95, 'Transition Metal', 5, 6, 'd', [2, 8, 18, 13, 1], 2896, 4912, 10.28, 2.16, 190, 684.3, '1778', 'Carl Wilhelm Scheele', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000005, 0.0000009, 0.00011],
  [43, 'Tc', 'Technetium', 'টেকনেশিয়াম', 'Technetium', 98, 'Transition Metal', 5, 7, 'd', [2, 8, 18, 13, 2], 2430, 4538, 11, 1.9, 183, 702, '1937', 'Carlo Perrier & Emilio Segrè', 'Italy', true, '4.21 million years (Tc-98)', { health: 2, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [44, 'Ru', 'Ruthenium', 'রুথেনিয়াম', 'Ruthenium', 101.07, 'Transition Metal', 5, 8, 'd', [2, 8, 18, 15, 1], 2607, 4423, 12.45, 2.2, 178, 710.2, '1844', 'Karl Ernst Claus', 'Russia', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000004, 0.0000005, 0.0000001],
  [45, 'Rh', 'Rhodium', 'রোডিয়াম', 'Rhodium', 102.91, 'Transition Metal', 5, 9, 'd', [2, 8, 18, 16, 1], 2237, 3968, 12.41, 2.28, 173, 719.7, '1803', 'William Hyde Wollaston', 'United Kingdom', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.00000006, 0.0000002, 0.00000007],
  [46, 'Pd', 'Palladium', 'প্যালাডিয়াম', 'Palladium', 106.42, 'Transition Metal', 5, 10, 'd', [2, 8, 18, 18], 1828.05, 3236, 12.023, 2.2, 169, 804.4, '1803', 'William Hyde Wollaston', 'United Kingdom', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000003, 0.0000006],
  [47, 'Ag', 'Silver', 'রুপা (সিলভার)', 'Argentum', 107.87, 'Transition Metal', 5, 11, 'd', [2, 8, 18, 18, 1], 1234.93, 2435, 10.49, 1.93, 165, 731, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.00000006, 0.0000001, 0.000008],
  [48, 'Cd', 'Cadmium', 'ক্যাডমিয়াম', 'Cadmium', 112.41, 'Transition Metal', 5, 12, 'd', [2, 8, 18, 18, 2], 594.22, 1040, 8.65, 1.69, 161, 867.8, '1817', 'Karl Samuel Leberecht Hermann', 'Germany', false, 'Stable', { health: 3, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000006, 0.000015],
  [49, 'In', 'Indium', 'ইন্ডিয়াম', 'Indium', 114.82, 'Post-Transition', 5, 13, 'p', [2, 8, 18, 18, 3], 429.75, 2345, 7.31, 1.78, 156, 558.3, '1863', 'Ferdinand Reich & Hieronymous Richter', 'Germany', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.00000003, 0.0000004, 0.000016],
  [50, 'Sn', 'Tin', 'টিন', 'Stannum', 118.71, 'Post-Transition', 5, 14, 'p', [2, 8, 18, 18, 4], 505.08, 2875, 7.365, 1.96, 145, 708.6, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.0000004, 0.0000009, 0.00022],
  [51, 'Sb', 'Antimony', 'অ্যান্টিমনি', 'Stibium', 121.76, 'Metalloid', 5, 15, 'p', [2, 8, 18, 18, 5], 903.78, 1908, 6.697, 2.05, 133, 834, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.00000004, 0.0000001, 0.00002],
  [52, 'Te', 'Tellurium', 'টেলুরিয়াম', 'Tellurium', 127.6, 'Metalloid', 5, 16, 'p', [2, 8, 18, 18, 6], 722.66, 1261, 6.24, 2.1, 123, 869.3, '1782', 'Franz-Joseph Müller von Reichenstein', 'Romania', false, 'Stable', { health: 3, flammability: 0, reactivity: 0 }, 0.0000009, 0.000001, 0.0000001],
  [53, 'I', 'Iodine', 'আয়োডিন', 'Iodum', 126.9, 'Halogen', 5, 17, 'p', [2, 8, 18, 18, 7], 386.85, 457.4, 4.933, 2.66, 115, 1008.4, '1811', 'Bernard Courtois', 'France', false, 'Stable', { health: 3, flammability: 0, reactivity: 1, specific: 'OX' }, 0.0000001, 0.0000005, 0.000049],
  [54, 'Xe', 'Xenon', 'জেনন', 'Xenon', 131.29, 'Noble Gas', 5, 18, 'p', [2, 8, 18, 18, 8], 161.4, 165.05, 0.005894, 2.6, 108, 1170.4, '1898', 'William Ramsay & Morris Travers', 'United Kingdom', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 0.000001, 0.000002, 0.000000003],
  [55, 'Cs', 'Cesium', 'সিজিয়াম', 'Caesium', 132.91, 'Alkali Metal', 6, 1, 's', [2, 8, 18, 18, 8, 1], 301.7, 944, 1.93, 0.79, 298, 375.7, '1860', 'Robert Bunsen & Gustav Kirchhoff', 'Germany', false, 'Stable', { health: 3, flammability: 3, reactivity: 3, specific: 'W' }, 0.00000008, 0.0000008, 0.00019],
  [56, 'Ba', 'Barium', 'বেরিয়াম', 'Barium', 137.33, 'Alkaline Earth', 6, 2, 's', [2, 8, 18, 18, 8, 2], 1000, 2118, 3.51, 0.89, 253, 502.9, '1808', 'Humphry Davy', 'United Kingdom', false, 'Stable', { health: 2, flammability: 1, reactivity: 1, specific: 'W' }, 0.000001, 0.000001, 0.034],
  [57, 'La', 'Lanthanum', 'ল্যান্থানাম', 'Lanthanum', 138.91, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 18, 9, 2], 1193, 3737, 6.162, 1.1, 195, 538.1, '1839', 'Carl Gustaf Mosander', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000002, 0.0034],
  [58, 'Ce', 'Cerium', 'সেরিয়াম', 'Cerium', 140.12, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 19, 9, 2], 1068, 3716, 6.77, 1.12, 185, 534.4, '1803', 'Jöns Jacob Berzelius & Wilhelm Hisinger', 'Sweden', false, 'Stable', { health: 1, flammability: 2, reactivity: 1 }, 0.000001, 0.0000004, 0.006],
  [59, 'Pr', 'Praseodymium', 'প্রাসিওডিমিয়াম', 'Praseodymium', 140.91, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 21, 8, 2], 1208, 3403, 6.77, 1.13, 247, 527, '1885', 'Carl Auer von Welsbach', 'Austria', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000001, 0.00087],
  [60, 'Nd', 'Neodymium', 'নিওডিমিয়াম', 'Neodymium', 144.24, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 22, 8, 2], 1297, 3347, 7.01, 1.14, 206, 533.1, '1885', 'Carl Auer von Welsbach', 'Austria', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.000001, 0.0000003, 0.0033],
  [61, 'Pm', 'Promethium', 'প্রোমিথিয়াম', 'Promethium', 145, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 23, 8, 2], 1315, 3273, 7.26, 1.13, 205, 540, '1945', 'Jacob A. Marinsky', 'United States', true, '17.7 years (Pm-145)', { health: 2, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [62, 'Sm', 'Samarium', 'সামারিয়াম', 'Samarium', 150.36, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 24, 8, 2], 1345, 2173, 7.52, 1.17, 238, 544.5, '1879', 'Lecoq de Boisbaudran', 'France', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000005, 0.0000001, 0.0006],
  [63, 'Eu', 'Europium', 'ইউরোপিয়াম', 'Europium', 151.96, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 25, 8, 2], 1099, 1802, 5.264, 1.2, 231, 547.1, '1901', 'Eugène-Anatole Demarçay', 'France', false, 'Stable', { health: 1, flammability: 2, reactivity: 1, specific: 'W' }, 0.00000005, 0.00000005, 0.00018],
  [64, 'Gd', 'Gadolinium', 'গ্যাডোলিনিয়াম', 'Gadolinium', 157.25, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 25, 9, 2], 1585, 3273, 7.9, 1.2, 233, 593.4, '1880', 'Jean Charles Galissard de Marignac', 'Switzerland', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000002, 0.00052],
  [65, 'Tb', 'Terbium', 'টার্বিয়াম', 'Terbium', 158.93, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 27, 8, 2], 1629, 3396, 8.23, 1.2, 225, 565.8, '1843', 'Carl Gustaf Mosander', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00000005, 0.00000001, 0.000094],
  [66, 'Dy', 'Dysprosium', 'ডিসপ্রোসিয়াম', 'Dysprosium', 162.5, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 28, 8, 2], 1680, 2840, 8.54, 1.22, 228, 573, '1886', 'Lecoq de Boisbaudran', 'France', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000002, 0.00062],
  [67, 'Ho', 'Holmium', 'হোলমিয়াম', 'Holmium', 164.93, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 29, 8, 2], 1734, 2873, 8.79, 1.23, 226, 581, '1878', 'Marc Delafontaine', 'Switzerland', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00000005, 0.0000001, 0.00012],
  [68, 'Er', 'Erbium', 'আরবিয়াম', 'Erbium', 167.26, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 30, 8, 2], 1802, 3141, 9.066, 1.24, 226, 589.3, '1843', 'Carl Gustaf Mosander', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000001, 0.0003],
  [69, 'Tm', 'Thulium', 'থুলিয়াম', 'Thulium', 168.93, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 31, 8, 2], 1818, 2223, 9.32, 1.25, 222, 596.7, '1879', 'Per Teodor Cleve', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00000001, 0.00000002, 0.000045],
  [70, 'Yb', 'Ytterbium', 'ইটারবিয়াম', 'Ytterbium', 173.05, 'Lanthanide', 6, 3, 'f', [2, 8, 18, 32, 8, 2], 1097, 1469, 6.9, 1.1, 222, 603.4, '1878', 'Jean Charles Galissard de Marignac', 'Switzerland', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000001, 0.00028],
  [71, 'Lu', 'Lutetium', 'লুটেশিয়াম', 'Lutetium', 174.97, 'Lanthanide', 6, 3, 'd', [2, 8, 18, 32, 9, 2], 1925, 3675, 9.841, 1.27, 217, 523.5, '1907', 'Georges Urbain', 'France', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00000001, 0.00000001, 0.00008],
  [72, 'Hf', 'Hafnium', 'হ্যাফনিয়াম', 'Hafnium', 178.49, 'Transition Metal', 6, 4, 'd', [2, 8, 18, 32, 10, 2], 2506, 4876, 13.31, 1.3, 208, 658.5, '1923', 'Dirk Coster & George de Hevesy', 'Denmark', false, 'Stable', { health: 1, flammability: 2, reactivity: 0 }, 0.00000007, 0.0000001, 0.00033],
  [73, 'Ta', 'Tantalum', 'ট্যান্টালাম', 'Tantalum', 180.95, 'Transition Metal', 6, 5, 'd', [2, 8, 18, 32, 11, 2], 3290, 5731, 16.69, 1.5, 200, 761, '1802', 'Anders Gustaf Ekeberg', 'Sweden', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.000000008, 0.00000001, 0.00017],
  [74, 'W', 'Tungsten', 'টাংস্টেন', 'Wolframium', 183.84, 'Transition Metal', 6, 6, 'd', [2, 8, 18, 32, 12, 2], 3695, 6203, 19.25, 2.36, 193, 770, '1783', 'Juan José & Fausto Elhuyar', 'Spain', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.00000005, 0.00000004, 0.00011],
  [75, 'Re', 'Rhenium', 'রেনিয়াম', 'Rhenium', 186.21, 'Transition Metal', 6, 7, 'd', [2, 8, 18, 32, 13, 2], 3459, 5869, 21.02, 1.9, 188, 760, '1925', 'Walter Noddack & Ida Tacke', 'Germany', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.00000002, 0.00000001, 0.00000026],
  [76, 'Os', 'Osmium', 'অসমিয়াম', 'Osmium', 190.23, 'Transition Metal', 6, 8, 'd', [2, 8, 18, 32, 14, 2], 3306, 5285, 22.59, 2.2, 185, 840, '1803', 'Smithson Tennant', 'United Kingdom', false, 'Stable', { health: 2, flammability: 1, reactivity: 0 }, 0.0000003, 0.0000002, 0.00000018],
  [77, 'Ir', 'Iridium', 'ইরিডিয়াম', 'Iridium', 192.22, 'Transition Metal', 6, 9, 'd', [2, 8, 18, 32, 15, 2], 2719, 4403, 22.56, 2.2, 180, 880, '1803', 'Smithson Tennant', 'United Kingdom', false, 'Stable', { health: 1, flammability: 1, reactivity: 0 }, 0.0000002, 0.0000002, 0.00000004],
  [78, 'Pt', 'Platinum', 'প্লাটিনাম', 'Platinum', 195.08, 'Transition Metal', 6, 10, 'd', [2, 8, 18, 32, 17, 1], 2041.4, 4098, 21.45, 2.28, 177, 870, '1735', 'Antonio de Ulloa', 'South America', false, 'Stable', { health: 1, flammability: 0, reactivity: 0 }, 0.0000005, 0.0000009, 0.0000037],
  [79, 'Au', 'Gold', 'সোনা (গোল্ড)', 'Aurum', 196.97, 'Transition Metal', 6, 11, 'd', [2, 8, 18, 32, 18, 1], 1337.33, 3243, 19.3, 2.54, 174, 890.1, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 0, flammability: 0, reactivity: 0 }, 0.00000006, 0.0000001, 0.00000031],
  [80, 'Hg', 'Mercury', 'পারদ (মার্কারি)', 'Hydrargyrum', 200.59, 'Transition Metal', 6, 12, 'd', [2, 8, 18, 32, 18, 2], 234.32, 629.88, 13.534, 2.0, 171, 1007.1, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 4, flammability: 0, reactivity: 0 }, 0.0000001, 0.000002, 0.0000067],
  [81, 'Tl', 'Thallium', 'থ্যালিয়াম', 'Thallium', 204.38, 'Post-Transition', 6, 13, 'p', [2, 8, 18, 32, 18, 3], 577, 1746, 11.85, 1.62, 156, 589.4, '1861', 'William Crookes', 'United Kingdom', false, 'Stable', { health: 4, flammability: 0, reactivity: 0 }, 0.00000005, 0.0000001, 0.000053],
  [82, 'Pb', 'Lead', 'সীসা (লেড)', 'Plumbum', 207.2, 'Post-Transition', 6, 14, 'p', [2, 8, 18, 32, 18, 4], 600.61, 2022, 11.34, 1.87, 154, 715.6, 'Ancient', 'Prehistoric', 'Unknown', false, 'Stable', { health: 3, flammability: 0, reactivity: 0 }, 0.000001, 0.000001, 0.001],
  [83, 'Bi', 'Bismuth', 'বিসমাথ', 'Bismuthum', 208.98, 'Post-Transition', 6, 15, 'p', [2, 8, 18, 32, 18, 5], 544.7, 1837, 9.78, 2.02, 143, 703, '1753', 'Claude François Geoffroy', 'France', true, '1.9×10¹⁹ years (Bi-209)', { health: 1, flammability: 1, reactivity: 0 }, 0.00000007, 0.0000001, 0.0000025],
  [84, 'Po', 'Polonium', 'পোলোনিয়াম', 'Polonium', 209, 'Post-Transition', 6, 16, 'p', [2, 8, 18, 32, 18, 6], 527, 1235, 9.196, 2.0, 135, 812.1, '1898', 'Marie & Pierre Curie', 'France / Poland', true, '102 years (Po-209)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [85, 'At', 'Astatine', 'অ্যাস্টাটিন', 'Astatium', 210, 'Halogen', 6, 17, 'p', [2, 8, 18, 32, 18, 7], 575, 610, 6.35, 2.2, 127, 899, '1940', 'Dale R. Corson', 'United States', true, '8.1 hours (At-210)', { health: 3, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [86, 'Rn', 'Radon', 'রেডন', 'Radon', 222, 'Noble Gas', 6, 18, 'p', [2, 8, 18, 32, 18, 8], 202, 211.5, 0.00973, 2.2, 120, 1037, '1900', 'Friedrich Ernst Dorn', 'Germany', true, '3.82 days (Rn-222)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [87, 'Fr', 'Francium', 'ফ্র্যান্সিয়াম', 'Francium', 223, 'Alkali Metal', 7, 1, 's', [2, 8, 18, 32, 18, 8, 1], 300, 950, 1.87, 0.7, 348, 380, '1939', 'Marguerite Perey', 'France', true, '22 minutes (Fr-223)', { health: 3, flammability: 3, reactivity: 3, specific: 'W' }, 0, 0, 0],
  [88, 'Ra', 'Radium', 'রেডিয়াম', 'Radium', 226, 'Alkaline Earth', 7, 2, 's', [2, 8, 18, 32, 18, 8, 2], 973, 2010, 5.5, 0.9, 283, 509.3, '1898', 'Marie & Pierre Curie', 'France', true, '1,600 years (Ra-226)', { health: 4, flammability: 1, reactivity: 1 }, 0, 0, 0],
  [89, 'Ac', 'Actinium', 'অ্যাক্টিনিয়াম', 'Actinium', 227, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 18, 9, 2], 1323, 3471, 10, 1.1, 195, 499, '1899', 'André-Louis Debierne', 'France', true, '21.77 years (Ac-227)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [90, 'Th', 'Thorium', 'থোরিয়াম', 'Thorium', 232.04, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 18, 10, 2], 2023, 5061, 11.7, 1.3, 180, 587, '1828', 'Jöns Jacob Berzelius', 'Sweden', true, '14.05 billion years', { health: 3, flammability: 2, reactivity: 0 }, 0.000000004, 0.000000003, 0.0006],
  [91, 'Pa', 'Protactinium', 'প্রোট্যাক্টিনিয়াম', 'Protactinium', 231.04, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 20, 9, 2], 1841, 4300, 15.37, 1.5, 180, 568, '1913', 'Kasimir Fajans & Oswald Helmuth Göhring', 'Germany', true, '32,760 years (Pa-231)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [92, 'U', 'Uranium', 'ইউরেনিয়াম', 'Uranium', 238.03, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 21, 9, 2], 1405.3, 4404, 19.1, 1.38, 175, 597.6, '1789', 'Martin Heinrich Klaproth', 'Germany', true, '4.468 billion years', { health: 4, flammability: 2, reactivity: 0 }, 0.000000002, 0.000000001, 0.00018],
  [93, 'Np', 'Neptunium', 'নেপচুনিয়াম', 'Neptunium', 237, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 22, 9, 2], 917, 4175, 20.45, 1.36, 175, 604.5, '1940', 'Edwin McMillan & Philip H. Abelson', 'United States', true, '2.14 million years (Np-237)', { health: 4, flammability: 1, reactivity: 0 }, 0, 0, 0],
  [94, 'Pu', 'Plutonium', 'প্লুটোনিয়াম', 'Plutonium', 244, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 24, 8, 2], 912.5, 3501, 19.816, 1.28, 175, 584.7, '1940', 'Glenn T. Seaborg', 'United States', true, '80.8 million years (Pu-244)', { health: 4, flammability: 2, reactivity: 1 }, 0, 0, 0],
  [95, 'Am', 'Americium', 'আমেরিসিয়াম', 'Americium', 243, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 25, 8, 2], 1449, 2880, 12, 1.13, 175, 578, '1944', 'Glenn T. Seaborg', 'United States', true, '7,370 years (Am-243)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [96, 'Cm', 'Curium', 'কিউরিয়াম', 'Curium', 247, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 25, 9, 2], 1613, 3383, 13.51, 1.28, 176, 581, '1944', 'Glenn T. Seaborg', 'United States', true, '15.6 million years (Cm-247)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [97, 'Bk', 'Berkelium', 'বার্কেলিয়াম', 'Berkelium', 247, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 27, 8, 2], 1259, 2900, 14.78, 1.3, 176, 601, '1949', 'Stanley G. Thompson & Glenn T. Seaborg', 'United States', true, '1,380 years (Bk-247)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [98, 'Cf', 'Californium', 'ক্যালিফোর্নিয়াম', 'Californium', 251, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 28, 8, 2], 1173, 1743, 15.1, 1.3, 176, 608, '1950', 'Stanley G. Thompson & Glenn T. Seaborg', 'United States', true, '898 years (Cf-251)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [99, 'Es', 'Einsteinium', 'আইনস্টাইনিয়াম', 'Einsteinium', 252, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 29, 8, 2], 1133, 1269, 8.84, 1.3, 176, 619, '1952', 'Albert Ghiorso', 'United States', true, '471.7 days (Es-252)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [100, 'Fm', 'Fermium', 'ফার্মিয়াম', 'Fermium', 257, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 30, 8, 2], 1800, null, 9.7, 1.3, 176, 627, '1952', 'Albert Ghiorso', 'United States', true, '100.5 days (Fm-257)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [101, 'Md', 'Mendelevium', 'মেন্ডেলিভিয়াম', 'Mendelevium', 258, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 31, 8, 2], 1100, null, 10.3, 1.3, 176, 635, '1955', 'Albert Ghiorso', 'United States', true, '51.5 days (Md-258)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [102, 'No', 'Nobelium', 'নোবেলিয়াম', 'Nobelium', 259, 'Actinide', 7, 3, 'f', [2, 8, 18, 32, 32, 8, 2], 1100, null, 9.9, 1.3, 176, 642, '1958', 'Albert Ghiorso', 'United States / Sweden', true, '58 minutes (No-259)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [103, 'Lr', 'Lawrencium', 'লরেনসিয়াম', 'Lawrencium', 266, 'Actinide', 7, 3, 'd', [2, 8, 18, 32, 32, 8, 3], 1900, null, 15.6, 1.3, 176, 470, '1961', 'Albert Ghiorso', 'United States', true, '11 hours (Lr-266)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [104, 'Rf', 'Rutherfordium', 'রাদারফোর্ডিয়াম', 'Rutherfordium', 267, 'Transition Metal', 7, 4, 'd', [2, 8, 18, 32, 32, 10, 2], 2400, 5800, 23.2, null, 157, 580, '1964', 'Joint Institute / Berkeley', 'Russia / USA', true, '1.3 hours (Rf-267)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [105, 'Db', 'Dubnium', 'ডুবনিয়াম', 'Dubnium', 268, 'Transition Metal', 7, 5, 'd', [2, 8, 18, 32, 32, 11, 2], null, null, 29.3, null, 149, 665, '1967', 'Joint Institute / Berkeley', 'Russia / USA', true, '16 hours (Db-268)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [106, 'Sg', 'Seaborgium', 'সিবর্গিয়াম', 'Seaborgium', 269, 'Transition Metal', 7, 6, 'd', [2, 8, 18, 32, 32, 12, 2], null, null, 35.0, null, 143, 757, '1974', 'Lawrence Berkeley Lab', 'United States', true, '14 minutes (Sg-269)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [107, 'Bh', 'Bohrium', 'বোরিয়াম', 'Bohrium', 270, 'Transition Metal', 7, 7, 'd', [2, 8, 18, 32, 32, 13, 2], null, null, 37.1, null, 141, 740, '1981', 'GSI Helmholtz', 'Germany', true, '61 seconds (Bh-270)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [108, 'Hs', 'Hassium', 'হ্যাসিয়াম', 'Hassium', 277, 'Transition Metal', 7, 8, 'd', [2, 8, 18, 32, 32, 14, 2], null, null, 40.7, null, 134, 730, '1984', 'GSI Helmholtz', 'Germany', true, '16 seconds (Hs-277)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [109, 'Mt', 'Meitnerium', 'মাইটনেরিয়াম', 'Meitnerium', 278, 'Transition Metal', 7, 9, 'd', [2, 8, 18, 32, 32, 15, 2], null, null, 37.4, null, 129, 800, '1982', 'GSI Helmholtz', 'Germany', true, '4.5 seconds (Mt-278)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [110, 'Ds', 'Darmstadtium', 'ডার্মস্ট্যাটিয়াম', 'Darmstadtium', 281, 'Transition Metal', 7, 10, 'd', [2, 8, 18, 32, 32, 17, 1], null, null, 34.8, null, 128, 960, '1994', 'GSI Helmholtz', 'Germany', true, '12.7 seconds (Ds-281)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [111, 'Rg', 'Roentgenium', 'রন্টজেনিয়াম', 'Roentgenium', 282, 'Transition Metal', 7, 11, 'd', [2, 8, 18, 32, 32, 18, 1], null, null, 28.7, null, 121, 1020, '1994', 'GSI Helmholtz', 'Germany', true, '100 seconds (Rg-282)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [112, 'Cn', 'Copernicium', 'কোপারনিসিয়াম', 'Copernicium', 285, 'Transition Metal', 7, 12, 'd', [2, 8, 18, 32, 32, 18, 2], 283, 340, 14.0, null, 122, 1155, '1996', 'GSI Helmholtz', 'Germany', true, '28 seconds (Cn-285)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [113, 'Nh', 'Nihonium', 'নিহোনিয়াম', 'Nihonium', 286, 'Post-Transition', 7, 13, 'p', [2, 8, 18, 32, 32, 18, 3], 700, 1430, 16, null, 136, 704.9, '2004', 'RIKEN', 'Japan', true, '9.5 seconds (Nh-286)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [114, 'Fl', 'Flerovium', 'ফ্লেরোভিয়াম', 'Flerovium', 289, 'Post-Transition', 7, 14, 'p', [2, 8, 18, 32, 32, 18, 4], 200, 380, 14, null, 143, 823.9, '1999', 'JINR Dubna', 'Russia', true, '1.9 seconds (Fl-289)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [115, 'Mc', 'Moscovium', 'মস্কোভিয়াম', 'Moscovium', 290, 'Post-Transition', 7, 15, 'p', [2, 8, 18, 32, 32, 18, 5], 670, 1400, 13.5, null, 162, 538.4, '2003', 'JINR / LLNL', 'Russia / USA', true, '0.65 seconds (Mc-290)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [116, 'Lv', 'Livermorium', 'লিভারমোরিয়াম', 'Livermorium', 293, 'Post-Transition', 7, 16, 'p', [2, 8, 18, 32, 32, 18, 6], 709, 1085, 12.9, null, 175, 663.9, '2000', 'JINR / LLNL', 'Russia / USA', true, '53 ms (Lv-293)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [117, 'Ts', 'Tennessine', 'টেনেসিন', 'Tennessine', 294, 'Halogen', 7, 17, 'p', [2, 8, 18, 32, 32, 18, 7], 723, 883, 7.17, null, 165, 742.9, '2010', 'JINR / ORNL', 'Russia / USA', true, '51 ms (Ts-294)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
  [118, 'Og', 'Oganesson', 'ওগানেসন', 'Oganesson', 294, 'Noble Gas', 7, 18, 'p', [2, 8, 18, 32, 32, 18, 8], 325, 450, 7.2, null, 157, 860, '2002', 'JINR / LLNL', 'Russia / USA', true, '0.7 ms (Og-294)', { health: 4, flammability: 0, reactivity: 0 }, 0, 0, 0],
];

export const ELEMENTS_DATA: ChemicalElement[] = RAW_ELEMENTS.map((row) => {
  const [
    number,
    symbol,
    nameEn,
    nameBn,
    latinName,
    atomicMass,
    category,
    period,
    group,
    block,
    shells,
    meltingPointK,
    boilingPointK,
    density,
    electronegativity,
    atomicRadiusPm,
    ionizationEnergy,
    discoveredYear,
    discoveredBy,
    countryOfDiscovery,
    radioactive,
    halfLife,
    nfpa704,
    universePercent,
    sunPercent,
    earthCrustPercent,
  ] = row;

  const electronConfig = computeElectronConfig(number);
  const nobleConfig = computeNobleConfig(number, electronConfig);
  const phaseAtSTP = inferPhaseAtSTP(meltingPointK, boilingPointK, category);

  return {
    number,
    symbol,
    nameEn,
    nameBn,
    latinName,
    atomicMass,
    category,
    period,
    group,
    block,
    shells,
    electronConfig,
    nobleConfig,
    phaseAtSTP,
    meltingPointK,
    boilingPointK,
    density,
    electronegativity,
    atomicRadiusPm,
    ionizationEnergy,
    discoveredYear,
    discoveredBy,
    countryOfDiscovery,
    radioactive,
    halfLife,
    nfpa704,
    universePercent,
    sunPercent,
    earthCrustPercent,
  };
});

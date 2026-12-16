/**
 * 2D & 3D Geometry Lab — Parametric Shapes, Formulas, and 3D/2D Canvas Geometry Builders.
 * Inline bilingual English + Bangla labels throughout.
 */

export type ShapeDimensionCategory = '3d' | '2d';

export type ShapeId =
  | 'cube'
  | 'cuboid'
  | 'sphere'
  | 'hemisphere'
  | 'cylinder'
  | 'cone'
  | 'frustum'
  | 'square_pyramid'
  | 'triangular_prism'
  | 'torus'
  | 'circle'
  | 'triangle'
  | 'right_triangle'
  | 'rectangle'
  | 'trapezium'
  | 'regular_polygon';

export type GeometryUnitId = 'unit' | 'cm' | 'm' | 'ft' | 'in';

export interface GeometryUnitOption {
  id: GeometryUnitId;
  label: string;
  linear: string;
  area: string;
  volume: string;
}

export const GEOMETRY_UNITS: Record<GeometryUnitId, GeometryUnitOption> = {
  unit: {
    id: 'unit',
    label: 'unit (একক)',
    linear: 'unit (একক)',
    area: 'sq. unit (বর্গ একক)',
    volume: 'cubic unit (ঘন একক)',
  },
  cm: {
    id: 'cm',
    label: 'cm (সেমি)',
    linear: 'cm (সেমি)',
    area: 'sq. cm (বর্গ সেমি)',
    volume: 'cubic cm (ঘন সেমি)',
  },
  m: {
    id: 'm',
    label: 'm (মিটার)',
    linear: 'm (মিটার)',
    area: 'sq. m (বর্গ মিটার)',
    volume: 'cubic m (ঘন মিটার)',
  },
  ft: {
    id: 'ft',
    label: 'ft (ফুট)',
    linear: 'ft (ফুট)',
    area: 'sq. ft (বর্গ ফুট)',
    volume: 'cubic ft (ঘন ফুট)',
  },
  in: {
    id: 'in',
    label: 'in (ইঞ্চি)',
    linear: 'in (ইঞ্চি)',
    area: 'sq. in (বর্গ ইঞ্চি)',
    volume: 'cubic in (ঘন ইঞ্চি)',
  },
};

export interface ShapeParameterDef {
  key: string;
  symbol: string;
  label: string;
  color: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  isInteger?: boolean;
}

export type FormulaUnitKind = 'linear' | 'area' | 'volume' | 'degree' | 'ratio';

export interface FormulaResultItem {
  id: string;
  title: string;
  symbolic: string;
  substituted: string;
  value: number;
  unitKind: FormulaUnitKind;
  highlight?: boolean;
}

export interface GeometryAnalysis {
  isValid: boolean;
  warningMessage?: string;
  formulas: FormulaResultItem[];
}

export interface GeometryShapeDefinition {
  id: ShapeId;
  category: ShapeDimensionCategory;
  name: string;
  descriptionBangla: string;
  keyConceptBangla: string;
  parameters: ShapeParameterDef[];
  analyze: (
    params: Record<string, number>,
    formatNum: (n: number) => string
  ) => GeometryAnalysis;
}

// ---------------------------------------------------------------------------
// 3D & 2D Render Scene Primitives
// ---------------------------------------------------------------------------

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Face3D {
  points: Vec3[];
  color: string;
  opacity?: number;
  strokeEdge?: boolean;
}

export interface LineGuide3D {
  from: Vec3;
  to: Vec3;
  color: string;
  dashed?: boolean;
  label?: string;
  width?: number;
}

export interface VertexLabel3D {
  pos: Vec3;
  text: string;
  color?: string;
}

export interface Scene3D {
  faces: Face3D[];
  edges: LineGuide3D[];
  guides: LineGuide3D[];
  vertices: VertexLabel3D[];
  boundingRadius: number;
}

export interface LineGuide2D {
  from: Vec2;
  to: Vec2;
  color: string;
  dashed?: boolean;
  label?: string;
  width?: number;
}

export interface AngleArc2D {
  vertex: Vec2;
  startAngle: number;
  endAngle: number;
  radius: number;
  label: string;
  color: string;
}

export interface Scene2D {
  polygon?: Vec2[];
  circle?: { center: Vec2; radius: number };
  fillColor: string;
  strokeColor: string;
  guides: LineGuide2D[];
  angles: AngleArc2D[];
  vertices: Array<{ pos: Vec2; text: string; offsetX?: number; offsetY?: number }>;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

// ---------------------------------------------------------------------------
// Formatting Helpers
// ---------------------------------------------------------------------------

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(input: string): string {
  return input.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatGeometryNumber(value: number, useBengaliDigits = false): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(4));
  const raw = rounded.toLocaleString('en-US', {
    maximumFractionDigits: 4,
  });
  return useBengaliDigits ? toBengaliDigits(raw) : raw;
}

export function formatUnitText(
  unitKind: FormulaUnitKind,
  unitId: GeometryUnitId
): string {
  const unit = GEOMETRY_UNITS[unitId] ?? GEOMETRY_UNITS.unit;
  switch (unitKind) {
    case 'linear':
      return unit.linear;
    case 'area':
      return unit.area;
    case 'volume':
      return unit.volume;
    case 'degree':
      return '° (ডিগ্রি)';
    case 'ratio':
      return '';
  }
}

function getParam(
  params: Record<string, number>,
  key: string,
  fallback: number
): number {
  const v = params[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

// ---------------------------------------------------------------------------
// 16 Shape Definitions (10 3D + 6 2D)
// ---------------------------------------------------------------------------

export const GEOMETRY_SHAPES: GeometryShapeDefinition[] = [
  // 1. Cube
  {
    id: 'cube',
    category: '3d',
    name: 'Cube (ঘনক)',
    descriptionBangla:
      'যে ত্রিমাত্রিক ঘনবস্তুর ৬টি তলই সমান বর্গক্ষেত্র (Square), তাকে ঘনক বা Cube বলে।',
    keyConceptBangla:
      'মনে রাখো: ঘনকের সব বাহু (a) সমান। এর ৬টি তল, ১২টি ধার (Edges) এবং ৮টি শীর্ষবিন্দু (Vertices) থাকে।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Edge Length (ধারের দৈর্ঘ্য)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 4));
      const volume = a ** 3;
      const tsa = 6 * a * a;
      const lsa = 4 * a * a;
      const faceDiag = Math.SQRT2 * a;
      const spaceDiag = Math.sqrt(3) * a;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = a³',
            substituted: `${fmt(a)}³`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = 6a²',
            substituted: `6 × ${fmt(a)}²`,
            value: tsa,
            unitKind: 'area',
          },
          {
            id: 'lsa',
            title: 'Lateral Surface Area (পার্শ্বতলের ক্ষেত্রফল)',
            symbolic: 'LSA = 4a²',
            substituted: `4 × ${fmt(a)}²`,
            value: lsa,
            unitKind: 'area',
          },
          {
            id: 'space_diag',
            title: 'Space Diagonal (ঘনকের কর্ণ)',
            symbolic: 'd = √3 · a',
            substituted: `1.7321 × ${fmt(a)}`,
            value: spaceDiag,
            unitKind: 'linear',
          },
          {
            id: 'face_diag',
            title: 'Face Diagonal (পৃষ্ঠতলের কর্ণ)',
            symbolic: 'df = √2 · a',
            substituted: `1.4142 × ${fmt(a)}`,
            value: faceDiag,
            unitKind: 'linear',
          },
        ],
      };
    },
  },

  // 2. Cuboid
  {
    id: 'cuboid',
    category: '3d',
    name: 'Cuboid (আয়তাকার ঘনবস্তু)',
    descriptionBangla:
      '৬টি আয়তাকার (Rectangular) তল দ্বারা আবদ্ধ ত্রিমাত্রিক বস্তুকে আয়তাকার ঘনবস্তু বা Cuboid বলে।',
    keyConceptBangla:
      'মনে রাখো: এর বিপরীত তলগুলো সমান। দৈর্ঘ্য (a), প্রস্থ (b) ও উচ্চতা (c) ভিন্ন হতে পারে।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Length (দৈর্ঘ্য)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 6,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Width (প্রস্থ)',
        color: '#3b82f6',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
      {
        key: 'c',
        symbol: 'c',
        label: 'Height (উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 3,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 6));
      const b = Math.max(0.01, getParam(params, 'b', 4));
      const c = Math.max(0.01, getParam(params, 'c', 3));
      const volume = a * b * c;
      const tsa = 2 * (a * b + b * c + c * a);
      const lsa = 2 * c * (a + b);
      const spaceDiag = Math.sqrt(a * a + b * b + c * c);
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = a × b × c',
            substituted: `${fmt(a)} × ${fmt(b)} × ${fmt(c)}`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = 2(ab + bc + ca)',
            substituted: `2 × (${fmt(a)}×${fmt(b)} + ${fmt(b)}×${fmt(c)} + ${fmt(c)}×${fmt(a)})`,
            value: tsa,
            unitKind: 'area',
          },
          {
            id: 'lsa',
            title: 'Lateral Surface Area (চার দেয়ালের ক্ষেত্রফল)',
            symbolic: 'LSA = 2c(a + b)',
            substituted: `2 × ${fmt(c)} × (${fmt(a)} + ${fmt(b)})`,
            value: lsa,
            unitKind: 'area',
          },
          {
            id: 'diag',
            title: 'Space Diagonal (কর্ণ)',
            symbolic: 'd = √(a² + b² + c²)',
            substituted: `√(${fmt(a)}² + ${fmt(b)}² + ${fmt(c)}²)`,
            value: spaceDiag,
            unitKind: 'linear',
          },
        ],
      };
    },
  },

  // 3. Sphere
  {
    id: 'sphere',
    category: '3d',
    name: 'Sphere (গোলক)',
    descriptionBangla:
      'একটি নির্দিষ্ট বিন্দু (Center) থেকে সমদূরত্বে অবস্থিত সব বিন্দু নিয়ে গঠিত সুষম বৃত্তাকার ঘনবস্তুকে গোলক বলে।',
    keyConceptBangla:
      'মনে রাখো: গোলকের শুধু একটি বক্রতল থাকে এবং ব্যাস (d) = 2 × ব্যাসার্ধ (r)।',
    parameters: [
      {
        key: 'r',
        symbol: 'r',
        label: 'Radius (ব্যাসার্ধ)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
    ],
    analyze: (params, fmt) => {
      const r = Math.max(0.01, getParam(params, 'r', 4));
      const volume = (4 / 3) * Math.PI * r ** 3;
      const sa = 4 * Math.PI * r * r;
      const diameter = 2 * r;
      const greatCirc = 2 * Math.PI * r;
      const greatArea = Math.PI * r * r;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = (4/3) π r³',
            substituted: `(4/3) × 3.1416 × ${fmt(r)}³`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'sa',
            title: 'Surface Area (পৃষ্ঠতলের ক্ষেত্রফল)',
            symbolic: 'A = 4 π r²',
            substituted: `4 × 3.1416 × ${fmt(r)}²`,
            value: sa,
            unitKind: 'area',
          },
          {
            id: 'diameter',
            title: 'Diameter (ব্যাস)',
            symbolic: 'd = 2r',
            substituted: `2 × ${fmt(r)}`,
            value: diameter,
            unitKind: 'linear',
          },
          {
            id: 'great_circ',
            title: 'Great Circle Circumference (মহা-বৃত্তের পরিধি)',
            symbolic: 'C = 2 π r',
            substituted: `2 × 3.1416 × ${fmt(r)}`,
            value: greatCirc,
            unitKind: 'linear',
          },
          {
            id: 'great_area',
            title: 'Great Circle Area (মহা-বৃত্তের ক্ষেত্রফল)',
            symbolic: 'Ag = π r²',
            substituted: `3.1416 × ${fmt(r)}²`,
            value: greatArea,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 4. Hemisphere
  {
    id: 'hemisphere',
    category: '3d',
    name: 'Hemisphere (অর্ধগোলক)',
    descriptionBangla:
      'একটি গোলককে সমান দুই ভাগে কাটলে যে আকৃতি পাওয়া যায়, তাকে অর্ধগোলক বা Hemisphere বলে।',
    keyConceptBangla:
      'মনে রাখো: নিরেট অর্ধগোলকের বক্রতল 2πr² এবং নিচের বৃত্তাকার ভূমি πr² মিলে সমগ্র তল 3πr² হয়।',
    parameters: [
      {
        key: 'r',
        symbol: 'r',
        label: 'Radius (ব্যাসার্ধ)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
    ],
    analyze: (params, fmt) => {
      const r = Math.max(0.01, getParam(params, 'r', 4));
      const volume = (2 / 3) * Math.PI * r ** 3;
      const csa = 2 * Math.PI * r * r;
      const baseArea = Math.PI * r * r;
      const tsa = 3 * Math.PI * r * r;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = (2/3) π r³',
            substituted: `(2/3) × 3.1416 × ${fmt(r)}³`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'csa',
            title: 'Curved Surface Area (বক্রতলের ক্ষেত্রফল)',
            symbolic: 'CSA = 2 π r²',
            substituted: `2 × 3.1416 × ${fmt(r)}²`,
            value: csa,
            unitKind: 'area',
          },
          {
            id: 'base',
            title: 'Base Area (ভূমির ক্ষেত্রফল)',
            symbolic: 'Ab = π r²',
            substituted: `3.1416 × ${fmt(r)}²`,
            value: baseArea,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = 3 π r²',
            substituted: `3 × 3.1416 × ${fmt(r)}²`,
            value: tsa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 5. Cylinder
  {
    id: 'cylinder',
    category: '3d',
    name: 'Cylinder (সিলিন্ডার / বেলন)',
    descriptionBangla:
      'দুটি সমান্তরাল সমান বৃত্তাকার (Circular) তল এবং একটি বক্রতল দ্বারা গঠিত ঘনবস্তুকে সিলিন্ডার বলে।',
    keyConceptBangla:
      'মনে রাখো: আয়তন = ভূমির ক্ষেত্রফল (πr²) × উচ্চতা (h), আর বক্রতলের ক্ষেত্রফল = পরিধি (2πr) × h।',
    parameters: [
      {
        key: 'r',
        symbol: 'r',
        label: 'Radius (ব্যাসার্ধ)',
        color: '#10b981',
        min: 0.5,
        max: 15,
        step: 0.5,
        defaultValue: 3,
      },
      {
        key: 'h',
        symbol: 'h',
        label: 'Height (উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 6,
      },
    ],
    analyze: (params, fmt) => {
      const r = Math.max(0.01, getParam(params, 'r', 3));
      const h = Math.max(0.01, getParam(params, 'h', 6));
      const volume = Math.PI * r * r * h;
      const csa = 2 * Math.PI * r * h;
      const tsa = 2 * Math.PI * r * (r + h);
      const baseArea = Math.PI * r * r;
      const circ = 2 * Math.PI * r;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = π r² h',
            substituted: `3.1416 × ${fmt(r)}² × ${fmt(h)}`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'csa',
            title: 'Curved Surface Area (বক্রতলের ক্ষেত্রফল)',
            symbolic: 'CSA = 2 π r h',
            substituted: `2 × 3.1416 × ${fmt(r)} × ${fmt(h)}`,
            value: csa,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = 2 π r (r + h)',
            substituted: `2 × 3.1416 × ${fmt(r)} × (${fmt(r)} + ${fmt(h)})`,
            value: tsa,
            unitKind: 'area',
          },
          {
            id: 'base',
            title: 'Base Area (ভূমির ক্ষেত্রফল)',
            symbolic: 'Ab = π r²',
            substituted: `3.1416 × ${fmt(r)}²`,
            value: baseArea,
            unitKind: 'area',
          },
          {
            id: 'circ',
            title: 'Base Circumference (ভূমির পরিধি)',
            symbolic: 'C = 2 π r',
            substituted: `2 × 3.1416 × ${fmt(r)}`,
            value: circ,
            unitKind: 'linear',
          },
        ],
      };
    },
  },

  // 6. Cone
  {
    id: 'cone',
    category: '3d',
    name: 'Cone (শঙ্কু)',
    descriptionBangla:
      'একটি বৃত্তাকার ভূমি থেকে উপরের একটি শীর্ষবিন্দুতে (Apex) সরু হয়ে মিশে যাওয়া ঘনবস্তুকে শঙ্কু বা Cone বলে।',
    keyConceptBangla:
      'মনে রাখো: শঙ্কুর আয়তন একই ভূমি ও উচ্চতার সিলিন্ডারের ৩ ভাগের ১ ভাগ (⅓ πr²h), এবং হেলানো উচ্চতা l = √(r² + h²)।',
    parameters: [
      {
        key: 'r',
        symbol: 'r',
        label: 'Radius (ব্যাসার্ধ)',
        color: '#10b981',
        min: 0.5,
        max: 15,
        step: 0.5,
        defaultValue: 3,
      },
      {
        key: 'h',
        symbol: 'h',
        label: 'Perpendicular Height (উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 5,
      },
    ],
    analyze: (params, fmt) => {
      const r = Math.max(0.01, getParam(params, 'r', 3));
      const h = Math.max(0.01, getParam(params, 'h', 5));
      const l = Math.sqrt(r * r + h * h);
      const volume = (1 / 3) * Math.PI * r * r * h;
      const csa = Math.PI * r * l;
      const tsa = Math.PI * r * (r + l);
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = ⅓ π r² h',
            substituted: `⅓ × 3.1416 × ${fmt(r)}² × ${fmt(h)}`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'slant',
            title: 'Slant Height (হেলানো উচ্চতা)',
            symbolic: 'l = √(r² + h²)',
            substituted: `√(${fmt(r)}² + ${fmt(h)}²)`,
            value: l,
            unitKind: 'linear',
          },
          {
            id: 'csa',
            title: 'Curved Surface Area (বক্রতলের ক্ষেত্রফল)',
            symbolic: 'CSA = π r l',
            substituted: `3.1416 × ${fmt(r)} × ${fmt(l)}`,
            value: csa,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = π r (r + l)',
            substituted: `3.1416 × ${fmt(r)} × (${fmt(r)} + ${fmt(l)})`,
            value: tsa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 7. Frustum of a Cone
  {
    id: 'frustum',
    category: '3d',
    name: 'Frustum of a Cone (শঙ্কুর ছিন্নক)',
    descriptionBangla:
      'একটি শঙ্কুকে ভূমির সমান্তরাল করে ওপরের অংশ কেটে বাদ দিলে নিচের বালতি আকৃতির অংশকে ছিন্নক (Frustum) বলে।',
    keyConceptBangla:
      'মনে রাখো: ছিন্নকের হেলানো উচ্চতা l = √((R − r)² + h²), যেখানে R নিচের এবং r উপরের ব্যাসার্ধ।',
    parameters: [
      {
        key: 'R',
        symbol: 'R',
        label: 'Bottom Radius (নিচের ব্যাসার্ধ)',
        color: '#10b981',
        min: 1,
        max: 16,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'r',
        symbol: 'r',
        label: 'Top Radius (উপরের ব্যাসার্ধ)',
        color: '#3b82f6',
        min: 0.5,
        max: 14,
        step: 0.5,
        defaultValue: 2.5,
      },
      {
        key: 'h',
        symbol: 'h',
        label: 'Height (উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 24,
        step: 0.5,
        defaultValue: 5,
      },
    ],
    analyze: (params, fmt) => {
      const R = Math.max(0.01, getParam(params, 'R', 5));
      const r = Math.max(0.01, getParam(params, 'r', 2.5));
      const h = Math.max(0.01, getParam(params, 'h', 5));
      const l = Math.sqrt((R - r) ** 2 + h * h);
      const volume = (1 / 3) * Math.PI * h * (R * R + R * r + r * r);
      const csa = Math.PI * (R + r) * l;
      const tsa = csa + Math.PI * (R * R + r * r);
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = ⅓ π h (R² + Rr + r²)',
            substituted: `⅓ × 3.1416 × ${fmt(h)} × (${fmt(R)}² + ${fmt(R)}×${fmt(r)} + ${fmt(r)}²)`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'slant',
            title: 'Slant Height (হেলানো উচ্চতা)',
            symbolic: 'l = √((R − r)² + h²)',
            substituted: `√((${fmt(R)} − ${fmt(r)})² + ${fmt(h)}²)`,
            value: l,
            unitKind: 'linear',
          },
          {
            id: 'csa',
            title: 'Curved Surface Area (বক্রতলের ক্ষেত্রফল)',
            symbolic: 'CSA = π (R + r) l',
            substituted: `3.1416 × (${fmt(R)} + ${fmt(r)}) × ${fmt(l)}`,
            value: csa,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = π(R+r)l + π(R²+r²)',
            substituted: `${fmt(csa)} + 3.1416 × (${fmt(R)}² + ${fmt(r)}²)`,
            value: tsa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 8. Square Pyramid
  {
    id: 'square_pyramid',
    category: '3d',
    name: 'Square Pyramid (বর্গভূমি পিরামিড)',
    descriptionBangla:
      'একটি বর্গাকার ভূমির ওপর ৪টি ত্রিভুজাকার পার্শ্বতল শীর্ষবিন্দুতে মিলিত হয়ে যে ঘনবস্তু তৈরি করে, তাকে পিরামিড বলে।',
    keyConceptBangla:
      'মনে রাখো: পিরামিডের হেলানো উচ্চতা l = √((a/2)² + h²) এবং আয়তন = ⅓ × ভূমির ক্ষেত্রফল × উচ্চতা।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Base Side (ভূমির বাহু)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'h',
        symbol: 'h',
        label: 'Height (লম্ব উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 6,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 5));
      const h = Math.max(0.01, getParam(params, 'h', 6));
      const l = Math.sqrt((a / 2) ** 2 + h * h);
      const volume = (1 / 3) * a * a * h;
      const lsa = 2 * a * l;
      const tsa = a * a + lsa;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = ⅓ a² h',
            substituted: `⅓ × ${fmt(a)}² × ${fmt(h)}`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'slant',
            title: 'Slant Height (হেলানো উচ্চতা)',
            symbolic: 'l = √((a/2)² + h²)',
            substituted: `√((${fmt(a)}/2)² + ${fmt(h)}²)`,
            value: l,
            unitKind: 'linear',
          },
          {
            id: 'lsa',
            title: 'Lateral Surface Area (পার্শ্বতলের ক্ষেত্রফল)',
            symbolic: 'LSA = 2 a l',
            substituted: `2 × ${fmt(a)} × ${fmt(l)}`,
            value: lsa,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = a² + 2 a l',
            substituted: `${fmt(a)}² + 2 × ${fmt(a)} × ${fmt(l)}`,
            value: tsa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 9. Triangular Prism
  {
    id: 'triangular_prism',
    category: '3d',
    name: 'Triangular Prism (ত্রিভুজাকার প্রিজম)',
    descriptionBangla:
      'দুটি সমান্তরাল ত্রিভুজাকার ভূমি এবং তিনটি আয়তাকার পার্শ্বতল দ্বারা গঠিত ঘনবস্তুকে ত্রিভুজাকার প্রিজম বলে।',
    keyConceptBangla:
      'মনে রাখো: প্রিজমের আয়তন = ভূমির ত্রিভুজের ক্ষেত্রফল × প্রিজমের দৈর্ঘ্য (L)। ত্রিভুজ গঠনে যেকোনো দুই বাহুর যোগফল তৃতীয় বাহু থেকে বড় হতে হবে।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Base Side a (ভূমির বাহু a)',
        color: '#10b981',
        min: 1,
        max: 16,
        step: 0.5,
        defaultValue: 4,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Base Side b (ভূমির বাহু b)',
        color: '#3b82f6',
        min: 1,
        max: 16,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'c',
        symbol: 'c',
        label: 'Base Side c (ভূমির বাহু c)',
        color: '#8b5cf6',
        min: 1,
        max: 16,
        step: 0.5,
        defaultValue: 6,
      },
      {
        key: 'L',
        symbol: 'L',
        label: 'Prism Length (প্রিজমের দৈর্ঘ্য)',
        color: '#f59e0b',
        min: 1,
        max: 24,
        step: 0.5,
        defaultValue: 7,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 4));
      const b = Math.max(0.01, getParam(params, 'b', 5));
      const c = Math.max(0.01, getParam(params, 'c', 6));
      const L = Math.max(0.01, getParam(params, 'L', 7));

      const isValidTriangle = a + b > c && a + c > b && b + c > a;
      if (!isValidTriangle) {
        return {
          isValid: false,
          warningMessage:
            'অবৈধ ত্রিভুজ ভূমি (Invalid Triangle): যেকোনো দুই বাহুর যোগফল তৃতীয় বাহু থেকে বড় হতে হবে (a + b > c)।',
          formulas: [],
        };
      }

      const s = (a + b + c) / 2;
      const baseArea = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
      const volume = baseArea * L;
      const lsa = (a + b + c) * L;
      const tsa = lsa + 2 * baseArea;

      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = Base Area × L',
            substituted: `${fmt(baseArea)} × ${fmt(L)}`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'base_area',
            title: 'Base Triangle Area (ভূমির ক্ষেত্রফল)',
            symbolic: 'Ab = √(s(s−a)(s−b)(s−c))',
            substituted: `√(${fmt(s)}(${fmt(s - a)})(${fmt(s - b)})(${fmt(s - c)}))`,
            value: baseArea,
            unitKind: 'area',
          },
          {
            id: 'lsa',
            title: 'Lateral Surface Area (পার্শ্বতলের ক্ষেত্রফল)',
            symbolic: 'LSA = (a + b + c) × L',
            substituted: `(${fmt(a)} + ${fmt(b)} + ${fmt(c)}) × ${fmt(L)}`,
            value: lsa,
            unitKind: 'area',
          },
          {
            id: 'tsa',
            title: 'Total Surface Area (সমগ্র তলের ক্ষেত্রফল)',
            symbolic: 'TSA = LSA + 2 × Base Area',
            substituted: `${fmt(lsa)} + 2 × ${fmt(baseArea)}`,
            value: tsa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 10. Torus / Ring
  {
    id: 'torus',
    category: '3d',
    name: 'Torus / Ring (টরাস / বলয়)',
    descriptionBangla:
      'একটি বৃত্তকে তার সমতলের বাইরের কোনো অক্ষের চারদিকে ঘোরালে ডোনাট বা রিং আকৃতির যে ঘনবস্তু হয়, তাকে টরাস বলে।',
    keyConceptBangla:
      'মনে রাখো: বড় ব্যাসার্ধ R কেন্দ্র থেকে টিউবের মধ্যবিন্দু পর্যন্ত, আর r হলো টিউবের নিজস্ব ব্যাসার্ধ (সাধারণত R > r)।',
    parameters: [
      {
        key: 'R',
        symbol: 'R',
        label: 'Major Radius (প্রধান ব্যাসার্ধ)',
        color: '#10b981',
        min: 2,
        max: 16,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'r',
        symbol: 'r',
        label: 'Minor Tube Radius (টিউব ব্যাসার্ধ)',
        color: '#3b82f6',
        min: 0.5,
        max: 8,
        step: 0.25,
        defaultValue: 1.5,
      },
    ],
    analyze: (params, fmt) => {
      const R = Math.max(0.01, getParam(params, 'R', 5));
      const r = Math.max(0.01, getParam(params, 'r', 1.5));
      if (r >= R) {
        return {
          isValid: false,
          warningMessage:
            'স্ট্যান্ডার্ড রিং টরাসের জন্য প্রধান ব্যাসার্ধ (R) অবশ্যই টিউব ব্যাসার্ধ (r) থেকে বড় হতে হবে (R > r)।',
          formulas: [],
        };
      }

      const volume = 2 * Math.PI * Math.PI * R * r * r;
      const sa = 4 * Math.PI * Math.PI * R * r;
      return {
        isValid: true,
        formulas: [
          {
            id: 'volume',
            title: 'Volume (আয়তন)',
            symbolic: 'V = 2 π² R r²',
            substituted: `2 × (3.1416)² × ${fmt(R)} × ${fmt(r)}²`,
            value: volume,
            unitKind: 'volume',
            highlight: true,
          },
          {
            id: 'sa',
            title: 'Surface Area (পৃষ্ঠতলের ক্ষেত্রফল)',
            symbolic: 'A = 4 π² R r',
            substituted: `4 × (3.1416)² × ${fmt(R)} × ${fmt(r)}`,
            value: sa,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 11. Circle (2D)
  {
    id: 'circle',
    category: '2d',
    name: 'Circle (বৃত্ত)',
    descriptionBangla:
      'একটি নির্দিষ্ট কেন্দ্র (Center) থেকে সমান দূরত্ব বজায় রেখে চলা বক্ররেখা দ্বারা আবদ্ধ দ্বিমাত্রিক ক্ষেত্রকে বৃত্ত বলে।',
    keyConceptBangla:
      'মনে রাখো: বৃত্তের পরিধি C = 2πr এবং ক্ষেত্রফল A = πr²। অর্ধবৃত্তের ক্ষেত্রফল পুরো বৃত্তের অর্ধেক।',
    parameters: [
      {
        key: 'r',
        symbol: 'r',
        label: 'Radius (ব্যাসার্ধ)',
        color: '#10b981',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 5,
      },
    ],
    analyze: (params, fmt) => {
      const r = Math.max(0.01, getParam(params, 'r', 5));
      const area = Math.PI * r * r;
      const circ = 2 * Math.PI * r;
      const diameter = 2 * r;
      const semiArea = area / 2;
      return {
        isValid: true,
        formulas: [
          {
            id: 'area',
            title: 'Area (ক্ষেত্রফল)',
            symbolic: 'A = π r²',
            substituted: `3.1416 × ${fmt(r)}²`,
            value: area,
            unitKind: 'area',
            highlight: true,
          },
          {
            id: 'circ',
            title: 'Circumference (পরিধি)',
            symbolic: 'C = 2 π r',
            substituted: `2 × 3.1416 × ${fmt(r)}`,
            value: circ,
            unitKind: 'linear',
          },
          {
            id: 'diameter',
            title: 'Diameter (ব্যাস)',
            symbolic: 'd = 2 r',
            substituted: `2 × ${fmt(r)}`,
            value: diameter,
            unitKind: 'linear',
          },
          {
            id: 'semi',
            title: 'Semicircle Area (অর্ধবৃত্তের ক্ষেত্রফল)',
            symbolic: 'As = ½ π r²',
            substituted: `0.5 × 3.1416 × ${fmt(r)}²`,
            value: semiArea,
            unitKind: 'area',
          },
        ],
      };
    },
  },

  // 12. Triangle — Heron's Formula (2D)
  {
    id: 'triangle',
    category: '2d',
    name: 'Triangle (ত্রিভুজ — Heron)',
    descriptionBangla:
      'তিনটি সরলরেখা দ্বারা আবদ্ধ ক্ষেত্রকে ত্রিভুজ বলে। তিন বাহুর দৈর্ঘ্য জানা থাকলে হেরনের সূত্রে ক্ষেত্রফল নির্ণয় করা যায়।',
    keyConceptBangla:
      'মনে রাখো: অর্ধ-পরিসীমা s = (a+b+c)/2 এবং তিন কোণের সমষ্টি সর্বদা ১৮০°। যেকোনো দুই বাহু > তৃতীয় বাহু।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Base Side a (ভূমি a)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 6,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Side b (বাহু b)',
        color: '#3b82f6',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'c',
        symbol: 'c',
        label: 'Side c (বাহু c)',
        color: '#8b5cf6',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 7,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 6));
      const b = Math.max(0.01, getParam(params, 'b', 5));
      const c = Math.max(0.01, getParam(params, 'c', 7));

      if (!(a + b > c && a + c > b && b + c > a)) {
        return {
          isValid: false,
          warningMessage:
            'অবৈধ ত্রিভুজ (Triangle Inequality): ত্রিভুজ গঠনের জন্য যেকোনো দুই বাহুর যোগফল তৃতীয় বাহু থেকে বড় হতে হবে।',
          formulas: [],
        };
      }

      const perimeter = a + b + c;
      const s = perimeter / 2;
      const area = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
      const heightOnA = (2 * area) / a;
      const cosA = Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)));
      const cosB = Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)));
      const angA = (Math.acos(cosA) * 180) / Math.PI;
      const angB = (Math.acos(cosB) * 180) / Math.PI;
      const angC = Math.max(0, 180 - angA - angB);

      return {
        isValid: true,
        formulas: [
          {
            id: 'area',
            title: "Area — Heron's Formula (ক্ষেত্রফল)",
            symbolic: 'A = √(s(s−a)(s−b)(s−c))',
            substituted: `√(${fmt(s)}×(${fmt(s - a)})×(${fmt(s - b)})×(${fmt(s - c)}))`,
            value: area,
            unitKind: 'area',
            highlight: true,
          },
          {
            id: 'height',
            title: 'Height on Base a (ভূমি a-এর উপর উচ্চতা h)',
            symbolic: 'h = 2A / a',
            substituted: `(2 × ${fmt(area)}) / ${fmt(a)}`,
            value: heightOnA,
            unitKind: 'linear',
          },
          {
            id: 'perimeter',
            title: 'Perimeter (পরিসীমা)',
            symbolic: 'P = a + b + c',
            substituted: `${fmt(a)} + ${fmt(b)} + ${fmt(c)}`,
            value: perimeter,
            unitKind: 'linear',
          },
          {
            id: 'semi',
            title: 'Semi-perimeter (অর্ধ-পরিসীমা)',
            symbolic: 's = (a + b + c) / 2',
            substituted: `${fmt(perimeter)} / 2`,
            value: s,
            unitKind: 'linear',
          },
          {
            id: 'angles',
            title: 'Interior Angle ∠A (কোণ A)',
            symbolic: '∠A = cos⁻¹((b²+c²−a²)/2bc)',
            substituted: `∠B = ${fmt(angB)}°, ∠C = ${fmt(angC)}°`,
            value: angA,
            unitKind: 'degree',
          },
        ],
      };
    },
  },

  // 13. Right-Angled Triangle (2D)
  {
    id: 'right_triangle',
    category: '2d',
    name: 'Right-Angled Triangle (সমকোণী ত্রিভুজ)',
    descriptionBangla:
      'যে ত্রিভুজের একটি কোণ ৯০° (সমকোণ), তাকে সমকোণী ত্রিভুজ বলে। এর সমকোণের বিপরীত বাহু হলো অতিভুজ (Hypotenuse)।',
    keyConceptBangla:
      'মনে রাখো: পিথাগোরাসের উপপাদ্য অনুযায়ী অতিভুজ c² = a² + b², এবং ক্ষেত্রফল = ½ × ভূমি × লম্ব।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Base (ভূমি)',
        color: '#10b981',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 4,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Perpendicular (লম্ব)',
        color: '#f59e0b',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 3,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 4));
      const b = Math.max(0.01, getParam(params, 'b', 3));
      const c = Math.sqrt(a * a + b * b);
      const area = 0.5 * a * b;
      const perimeter = a + b + c;
      const angleA = (Math.atan2(b, a) * 180) / Math.PI;
      const angleB = 90 - angleA;
      return {
        isValid: true,
        formulas: [
          {
            id: 'hyp',
            title: 'Hypotenuse (অতিভুজ c)',
            symbolic: 'c = √(a² + b²)',
            substituted: `√(${fmt(a)}² + ${fmt(b)}²)`,
            value: c,
            unitKind: 'linear',
            highlight: true,
          },
          {
            id: 'area',
            title: 'Area (ক্ষেত্রফল)',
            symbolic: 'A = ½ × a × b',
            substituted: `0.5 × ${fmt(a)} × ${fmt(b)}`,
            value: area,
            unitKind: 'area',
          },
          {
            id: 'perimeter',
            title: 'Perimeter (পরিসীমা)',
            symbolic: 'P = a + b + c',
            substituted: `${fmt(a)} + ${fmt(b)} + ${fmt(c)}`,
            value: perimeter,
            unitKind: 'linear',
          },
          {
            id: 'angleA',
            title: 'Acute Angle ∠A (কোণ A)',
            symbolic: '∠A = tan⁻¹(b / a)',
            substituted: `tan⁻¹(${fmt(b)} / ${fmt(a)}) · ∠B = ${fmt(angleB)}°`,
            value: angleA,
            unitKind: 'degree',
          },
        ],
      };
    },
  },

  // 14. Rectangle (2D)
  {
    id: 'rectangle',
    category: '2d',
    name: 'Rectangle (আয়তক্ষেত্র)',
    descriptionBangla:
      'যে চতুর্ভুজের বিপরীত বাহুগুলো পরস্পর সমান ও সমান্তরাল এবং প্রতিটি কোণ ৯০°, তাকে আয়তক্ষেত্র বলে।',
    keyConceptBangla:
      'মনে রাখো: আয়তক্ষেত্রের কর্ণদ্বয় সমান এবং পিথাগোরাসের সূত্রে d = √(a² + b²)।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Length (দৈর্ঘ্য)',
        color: '#10b981',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 8,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Width (প্রস্থ)',
        color: '#3b82f6',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 5,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 8));
      const b = Math.max(0.01, getParam(params, 'b', 5));
      const area = a * b;
      const perimeter = 2 * (a + b);
      const diag = Math.sqrt(a * a + b * b);
      return {
        isValid: true,
        formulas: [
          {
            id: 'area',
            title: 'Area (ক্ষেত্রফল)',
            symbolic: 'A = a × b',
            substituted: `${fmt(a)} × ${fmt(b)}`,
            value: area,
            unitKind: 'area',
            highlight: true,
          },
          {
            id: 'perimeter',
            title: 'Perimeter (পরিসীমা)',
            symbolic: 'P = 2(a + b)',
            substituted: `2 × (${fmt(a)} + ${fmt(b)})`,
            value: perimeter,
            unitKind: 'linear',
          },
          {
            id: 'diag',
            title: 'Diagonal (কর্ণ)',
            symbolic: 'd = √(a² + b²)',
            substituted: `√(${fmt(a)}² + ${fmt(b)}²)`,
            value: diag,
            unitKind: 'linear',
          },
        ],
      };
    },
  },

  // 15. Trapezium (2D)
  {
    id: 'trapezium',
    category: '2d',
    name: 'Trapezium / Trapezoid (ট্রাপিজিয়াম)',
    descriptionBangla:
      'যে চতুর্ভুজের কেবল এক জোড়া বিপরীত বাহু পরস্পর সমান্তরাল, তাকে ট্রাপিজিয়াম বা Trapezoid বলে।',
    keyConceptBangla:
      'মনে রাখো: ক্ষেত্রফল = সমান্তরাল বাহুদ্বয়ের গড় [(a + b)/2] × লম্ব দূরত্ব (h)।',
    parameters: [
      {
        key: 'a',
        symbol: 'a',
        label: 'Bottom Parallel Side (নিচের সমান্তরাল বাহু)',
        color: '#10b981',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 9,
      },
      {
        key: 'b',
        symbol: 'b',
        label: 'Top Parallel Side (উপরের সমান্তরাল বাহু)',
        color: '#3b82f6',
        min: 1,
        max: 25,
        step: 0.5,
        defaultValue: 5,
      },
      {
        key: 'h',
        symbol: 'h',
        label: 'Height (উচ্চতা)',
        color: '#f59e0b',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
    ],
    analyze: (params, fmt) => {
      const a = Math.max(0.01, getParam(params, 'a', 9));
      const b = Math.max(0.01, getParam(params, 'b', 5));
      const h = Math.max(0.01, getParam(params, 'h', 4));
      const area = 0.5 * (a + b) * h;
      const median = 0.5 * (a + b);
      const leg = Math.sqrt(((a - b) / 2) ** 2 + h * h);
      const isoscelesPerimeter = a + b + 2 * leg;
      return {
        isValid: true,
        formulas: [
          {
            id: 'area',
            title: 'Area (ক্ষেত্রফল)',
            symbolic: 'A = ½ (a + b) h',
            substituted: `0.5 × (${fmt(a)} + ${fmt(b)}) × ${fmt(h)}`,
            value: area,
            unitKind: 'area',
            highlight: true,
          },
          {
            id: 'median',
            title: 'Midsegment / Median (মধ্যরেখা)',
            symbolic: 'm = (a + b) / 2',
            substituted: `(${fmt(a)} + ${fmt(b)}) / 2`,
            value: median,
            unitKind: 'linear',
          },
          {
            id: 'perimeter',
            title: 'Isosceles Perimeter (সমদ্বিবাহু পরিসীমা)',
            symbolic: 'P = a + b + 2√(((a−b)/2)² + h²)',
            substituted: `${fmt(a)} + ${fmt(b)} + 2 × ${fmt(leg)}`,
            value: isoscelesPerimeter,
            unitKind: 'linear',
          },
        ],
      };
    },
  },

  // 16. Regular Polygon (2D)
  {
    id: 'regular_polygon',
    category: '2d',
    name: 'Regular Polygon (সুষম বহুভুজ)',
    descriptionBangla:
      'যে বহুভুজের প্রতিটি বাহু ও প্রতিটি অন্তঃকোণ সমান, তাকে সুষম বহুভুজ বা Regular Polygon বলে (যেমন ষড়ভুজ, অষ্টভুজ)।',
    keyConceptBangla:
      'মনে রাখো: n-সংখ্যক বাহু বিশিষ্ট সুষম বহুভুজের প্রতিটি অন্তঃকোণ = (n − 2) × ১৮০° / n এবং অ্যাপোথেম কেন্দ্র থেকে বাহুর লম্ব দূরত্ব।',
    parameters: [
      {
        key: 'n',
        symbol: 'n',
        label: 'Number of Sides (বাহুর সংখ্যা)',
        color: '#8b5cf6',
        min: 3,
        max: 12,
        step: 1,
        defaultValue: 6,
        isInteger: true,
      },
      {
        key: 'a',
        symbol: 'a',
        label: 'Side Length (বাহুর দৈর্ঘ্য)',
        color: '#10b981',
        min: 1,
        max: 20,
        step: 0.5,
        defaultValue: 4,
      },
    ],
    analyze: (params, fmt) => {
      const n = Math.max(3, Math.min(12, Math.round(getParam(params, 'n', 6))));
      const a = Math.max(0.01, getParam(params, 'a', 4));
      const perimeter = n * a;
      const apothem = a / (2 * Math.tan(Math.PI / n));
      const area = 0.5 * perimeter * apothem;
      const interiorAngle = ((n - 2) * 180) / n;
      return {
        isValid: true,
        formulas: [
          {
            id: 'area',
            title: 'Area (ক্ষেত্রফল)',
            symbolic: 'A = (n a²) / (4 tan(π/n))',
            substituted: `0.5 × ${fmt(perimeter)} × ${fmt(apothem)}`,
            value: area,
            unitKind: 'area',
            highlight: true,
          },
          {
            id: 'perimeter',
            title: 'Perimeter (পরিসীমা)',
            symbolic: 'P = n × a',
            substituted: `${fmt(n)} × ${fmt(a)}`,
            value: perimeter,
            unitKind: 'linear',
          },
          {
            id: 'apothem',
            title: 'Apothem (অ্যাপোথেম / অন্তঃব্যাসার্ধ)',
            symbolic: 'r_in = a / (2 tan(π/n))',
            substituted: `${fmt(a)} / (2 × tan(180°/${fmt(n)}))`,
            value: apothem,
            unitKind: 'linear',
          },
          {
            id: 'angle',
            title: 'Each Interior Angle (প্রতিটি অন্তঃকোণ)',
            symbolic: 'θ = (n − 2) × 180° / n',
            substituted: `(${fmt(n)} − 2) × 180° / ${fmt(n)}`,
            value: interiorAngle,
            unitKind: 'degree',
          },
        ],
      };
    },
  },
];

export function getShapeById(id: ShapeId): GeometryShapeDefinition {
  return GEOMETRY_SHAPES.find((s) => s.id === id) ?? GEOMETRY_SHAPES[0];
}

export function getDefaultParamsForShape(
  shape: GeometryShapeDefinition
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of shape.parameters) {
    out[p.key] = p.defaultValue;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3D Mesh Builders for HTML5 Canvas Projection
// ---------------------------------------------------------------------------

function makeBoxFaces(hx: number, hy: number, hz: number, baseColor: string): Face3D[] {
  const v = [
    { x: -hx, y: -hy, z: -hz }, // 0 back-bottom-left
    { x: hx, y: -hy, z: -hz },  // 1 back-bottom-right
    { x: hx, y: hy, z: -hz },   // 2 back-top-right
    { x: -hx, y: hy, z: -hz },  // 3 back-top-left
    { x: -hx, y: -hy, z: hz },  // 4 front-bottom-left
    { x: hx, y: -hy, z: hz },   // 5 front-bottom-right
    { x: hx, y: hy, z: hz },    // 6 front-top-right
    { x: -hx, y: hy, z: hz },   // 7 front-top-left
  ];

  return [
    { points: [v[4], v[5], v[6], v[7]], color: baseColor, strokeEdge: true }, // front
    { points: [v[1], v[0], v[3], v[2]], color: baseColor, strokeEdge: true }, // back
    { points: [v[7], v[6], v[2], v[3]], color: baseColor, strokeEdge: true }, // top
    { points: [v[0], v[1], v[5], v[4]], color: baseColor, strokeEdge: true }, // bottom
    { points: [v[5], v[1], v[2], v[6]], color: baseColor, strokeEdge: true }, // right
    { points: [v[0], v[4], v[7], v[3]], color: baseColor, strokeEdge: true }, // left
  ];
}

function buildLatheSurface(
  profile: Array<{ r: number; y: number }>,
  segments: number,
  color: string,
  closeBottom = false,
  closeTop = false
): Face3D[] {
  const faces: Face3D[] = [];
  const rings: Vec3[][] = profile.map((pt) => {
    const ring: Vec3[] = [];
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      ring.push({
        x: pt.r * Math.cos(theta),
        y: pt.y,
        z: pt.r * Math.sin(theta),
      });
    }
    return ring;
  });

  for (let row = 0; row < rings.length - 1; row++) {
    const r0 = rings[row];
    const r1 = rings[row + 1];
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      faces.push({
        points: [r0[i], r0[next], r1[next], r1[i]],
        color,
        strokeEdge: false,
      });
    }
  }

  if (closeBottom && rings.length > 0 && profile[0].r > 0.001) {
    faces.push({ points: [...rings[0]].reverse(), color, strokeEdge: false });
  }
  if (closeTop && rings.length > 0 && profile[profile.length - 1].r > 0.001) {
    faces.push({ points: rings[rings.length - 1], color, strokeEdge: false });
  }

  return faces;
}

export function buildScene3D(
  shapeId: ShapeId,
  params: Record<string, number>,
  formatNum: (n: number) => string
): Scene3D {
  switch (shapeId) {
    case 'cube': {
      const a = Math.max(0.5, getParam(params, 'a', 4));
      const h = a / 2;
      const faces = makeBoxFaces(h, h, h, '#10b981');
      return {
        faces,
        edges: [],
        guides: [
          {
            from: { x: -h, y: -h, z: h },
            to: { x: h, y: -h, z: h },
            color: '#10b981',
            label: `a=${formatNum(a)}`,
            width: 2.5,
          },
          {
            from: { x: -h, y: -h, z: h },
            to: { x: h, y: h, z: -h },
            color: '#f43f5e',
            dashed: true,
            label: 'd',
            width: 2,
          },
        ],
        vertices: [
          { pos: { x: -h, y: -h, z: h }, text: 'A' },
          { pos: { x: h, y: -h, z: h }, text: 'B' },
          { pos: { x: h, y: h, z: -h }, text: 'C' },
        ],
        boundingRadius: Math.sqrt(3) * h,
      };
    }

    case 'cuboid': {
      const a = Math.max(0.5, getParam(params, 'a', 6));
      const b = Math.max(0.5, getParam(params, 'b', 4));
      const c = Math.max(0.5, getParam(params, 'c', 3));
      const hx = a / 2;
      const hy = c / 2;
      const hz = b / 2;
      return {
        faces: makeBoxFaces(hx, hy, hz, '#10b981'),
        edges: [],
        guides: [
          {
            from: { x: -hx, y: -hy, z: hz },
            to: { x: hx, y: -hy, z: hz },
            color: '#10b981',
            label: `a=${formatNum(a)}`,
            width: 2.5,
          },
          {
            from: { x: hx, y: -hy, z: hz },
            to: { x: hx, y: -hy, z: -hz },
            color: '#3b82f6',
            label: `b=${formatNum(b)}`,
            width: 2.5,
          },
          {
            from: { x: hx, y: -hy, z: -hz },
            to: { x: hx, y: hy, z: -hz },
            color: '#f59e0b',
            label: `c=${formatNum(c)}`,
            width: 2.5,
          },
          {
            from: { x: -hx, y: -hy, z: hz },
            to: { x: hx, y: hy, z: -hz },
            color: '#f43f5e',
            dashed: true,
            label: 'd',
            width: 2,
          },
        ],
        vertices: [
          { pos: { x: -hx, y: -hy, z: hz }, text: 'A' },
          { pos: { x: hx, y: -hy, z: hz }, text: 'B' },
          { pos: { x: hx, y: hy, z: -hz }, text: 'C' },
        ],
        boundingRadius: Math.sqrt(hx * hx + hy * hy + hz * hz),
      };
    }

    case 'sphere': {
      const r = Math.max(0.5, getParam(params, 'r', 4));
      const stacks = 12;
      const profile: Array<{ r: number; y: number }> = [];
      for (let i = 0; i <= stacks; i++) {
        const phi = -Math.PI / 2 + (i / stacks) * Math.PI;
        profile.push({ r: r * Math.cos(phi), y: r * Math.sin(phi) });
      }
      return {
        faces: buildLatheSurface(profile, 22, '#0ea5e9'),
        edges: [],
        guides: [
          {
            from: { x: 0, y: 0, z: 0 },
            to: { x: r, y: 0, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: -r, y: 0, z: 0 },
            to: { x: 0, y: 0, z: 0 },
            color: '#94a3b8',
            dashed: true,
            label: 'd=2r',
            width: 1.5,
          },
        ],
        vertices: [
          { pos: { x: 0, y: 0, z: 0 }, text: 'O' },
          { pos: { x: r, y: 0, z: 0 }, text: 'A' },
        ],
        boundingRadius: r,
      };
    }

    case 'hemisphere': {
      const r = Math.max(0.5, getParam(params, 'r', 4));
      const stacks = 8;
      const profile: Array<{ r: number; y: number }> = [];
      const yOffset = -r * 0.35;
      for (let i = 0; i <= stacks; i++) {
        const phi = (i / stacks) * (Math.PI / 2);
        profile.push({ r: r * Math.cos(phi), y: r * Math.sin(phi) + yOffset });
      }
      return {
        faces: buildLatheSurface(profile, 24, '#0ea5e9', true, false),
        edges: [],
        guides: [
          {
            from: { x: 0, y: yOffset, z: 0 },
            to: { x: r, y: yOffset, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: yOffset, z: 0 },
            to: { x: 0, y: r + yOffset, z: 0 },
            color: '#f59e0b',
            dashed: true,
            label: 'h=r',
            width: 2,
          },
        ],
        vertices: [
          { pos: { x: 0, y: yOffset, z: 0 }, text: 'O' },
          { pos: { x: 0, y: r + yOffset, z: 0 }, text: 'A' },
        ],
        boundingRadius: r,
      };
    }

    case 'cylinder': {
      const r = Math.max(0.4, getParam(params, 'r', 3));
      const h = Math.max(0.5, getParam(params, 'h', 6));
      const hy = h / 2;
      return {
        faces: buildLatheSurface(
          [
            { r, y: -hy },
            { r, y: hy },
          ],
          24,
          '#10b981',
          true,
          true
        ),
        edges: [],
        guides: [
          {
            from: { x: 0, y: hy, z: 0 },
            to: { x: r, y: hy, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: -hy, z: 0 },
            to: { x: 0, y: hy, z: 0 },
            color: '#f59e0b',
            dashed: true,
            label: `h=${formatNum(h)}`,
            width: 2.5,
          },
        ],
        vertices: [
          { pos: { x: 0, y: -hy, z: 0 }, text: 'O' },
          { pos: { x: 0, y: hy, z: 0 }, text: 'A' },
        ],
        boundingRadius: Math.sqrt(r * r + hy * hy),
      };
    }

    case 'cone': {
      const r = Math.max(0.4, getParam(params, 'r', 3));
      const h = Math.max(0.5, getParam(params, 'h', 5));
      const hy = h / 2;
      return {
        faces: buildLatheSurface(
          [
            { r, y: -hy },
            { r: 0.001, y: hy },
          ],
          24,
          '#10b981',
          true,
          false
        ),
        edges: [],
        guides: [
          {
            from: { x: 0, y: -hy, z: 0 },
            to: { x: r, y: -hy, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: -hy, z: 0 },
            to: { x: 0, y: hy, z: 0 },
            color: '#f59e0b',
            dashed: true,
            label: `h=${formatNum(h)}`,
            width: 2.5,
          },
          {
            from: { x: r, y: -hy, z: 0 },
            to: { x: 0, y: hy, z: 0 },
            color: '#ec4899',
            label: 'l',
            width: 2.2,
          },
        ],
        vertices: [
          { pos: { x: 0, y: -hy, z: 0 }, text: 'O' },
          { pos: { x: 0, y: hy, z: 0 }, text: 'A' },
          { pos: { x: r, y: -hy, z: 0 }, text: 'B' },
        ],
        boundingRadius: Math.sqrt(r * r + hy * hy),
      };
    }

    case 'frustum': {
      const R = Math.max(0.5, getParam(params, 'R', 5));
      const r = Math.max(0.3, getParam(params, 'r', 2.5));
      const h = Math.max(0.5, getParam(params, 'h', 5));
      const hy = h / 2;
      return {
        faces: buildLatheSurface(
          [
            { r: R, y: -hy },
            { r, y: hy },
          ],
          24,
          '#14b8a6',
          true,
          true
        ),
        edges: [],
        guides: [
          {
            from: { x: 0, y: -hy, z: 0 },
            to: { x: R, y: -hy, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `R=${formatNum(R)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: hy, z: 0 },
            to: { x: r, y: hy, z: 0 },
            color: '#3b82f6',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: -hy, z: 0 },
            to: { x: 0, y: hy, z: 0 },
            color: '#f59e0b',
            dashed: true,
            label: `h=${formatNum(h)}`,
            width: 2.5,
          },
          {
            from: { x: R, y: -hy, z: 0 },
            to: { x: r, y: hy, z: 0 },
            color: '#ec4899',
            label: 'l',
            width: 2.2,
          },
        ],
        vertices: [
          { pos: { x: 0, y: -hy, z: 0 }, text: 'O' },
          { pos: { x: R, y: -hy, z: 0 }, text: 'A' },
          { pos: { x: r, y: hy, z: 0 }, text: 'B' },
        ],
        boundingRadius: Math.sqrt(Math.max(R, r) ** 2 + hy * hy),
      };
    }

    case 'square_pyramid': {
      const a = Math.max(0.5, getParam(params, 'a', 5));
      const h = Math.max(0.5, getParam(params, 'h', 6));
      const ha = a / 2;
      const hy = h / 2;
      const b0 = { x: -ha, y: -hy, z: ha };
      const b1 = { x: ha, y: -hy, z: ha };
      const b2 = { x: ha, y: -hy, z: -ha };
      const b3 = { x: -ha, y: -hy, z: -ha };
      const apex = { x: 0, y: hy, z: 0 };

      return {
        faces: [
          { points: [b3, b2, b1, b0], color: '#10b981', strokeEdge: true },
          { points: [b0, b1, apex], color: '#10b981', strokeEdge: true },
          { points: [b1, b2, apex], color: '#10b981', strokeEdge: true },
          { points: [b2, b3, apex], color: '#10b981', strokeEdge: true },
          { points: [b3, b0, apex], color: '#10b981', strokeEdge: true },
        ],
        edges: [],
        guides: [
          {
            from: b0,
            to: b1,
            color: '#10b981',
            label: `a=${formatNum(a)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: -hy, z: 0 },
            to: apex,
            color: '#f59e0b',
            dashed: true,
            label: `h=${formatNum(h)}`,
            width: 2.5,
          },
          {
            from: { x: ha, y: -hy, z: 0 },
            to: apex,
            color: '#ec4899',
            dashed: true,
            label: 'l',
            width: 2,
          },
        ],
        vertices: [
          { pos: { x: 0, y: -hy, z: 0 }, text: 'O' },
          { pos: apex, text: 'A' },
          { pos: b0, text: 'B' },
          { pos: b1, text: 'C' },
        ],
        boundingRadius: Math.sqrt(ha * ha * 2 + hy * hy),
      };
    }

    case 'triangular_prism': {
      const a = Math.max(0.5, getParam(params, 'a', 4));
      const b = Math.max(0.5, getParam(params, 'b', 5));
      const c = Math.max(0.5, getParam(params, 'c', 6));
      const L = Math.max(0.5, getParam(params, 'L', 7));

      const valid = a + b > c && a + c > b && b + c > a;
      // Fallback visual proportions if momentarily invalid while dragging sliders
      const va = valid ? a : 4;
      const vb = valid ? b : 5;
      const vc = valid ? c : 6;
      const px = (va * va + vc * vc - vb * vb) / (2 * va);
      const py = Math.sqrt(Math.max(0.2, vc * vc - px * px));
      const cx = (0 + va + px) / 3;
      const cy = py / 3;
      const hz = L / 2;

      const f0 = { x: -cx, y: -cy, z: hz };
      const f1 = { x: va - cx, y: -cy, z: hz };
      const f2 = { x: px - cx, y: py - cy, z: hz };

      const r0 = { x: -cx, y: -cy, z: -hz };
      const r1 = { x: va - cx, y: -cy, z: -hz };
      const r2 = { x: px - cx, y: py - cy, z: -hz };

      return {
        faces: [
          { points: [f0, f1, f2], color: '#3b82f6', strokeEdge: true },
          { points: [r2, r1, r0], color: '#3b82f6', strokeEdge: true },
          { points: [f0, r0, r1, f1], color: '#10b981', strokeEdge: true },
          { points: [f1, r1, r2, f2], color: '#10b981', strokeEdge: true },
          { points: [f2, r2, r0, f0], color: '#10b981', strokeEdge: true },
        ],
        edges: [],
        guides: [
          { from: f0, to: f1, color: '#10b981', label: `a=${formatNum(a)}`, width: 2.5 },
          { from: f1, to: f2, color: '#3b82f6', label: `b=${formatNum(b)}`, width: 2.5 },
          { from: f2, to: f0, color: '#8b5cf6', label: `c=${formatNum(c)}`, width: 2.5 },
          { from: f1, to: r1, color: '#f59e0b', label: `L=${formatNum(L)}`, width: 2.5 },
        ],
        vertices: [
          { pos: f0, text: 'A' },
          { pos: f1, text: 'B' },
          { pos: f2, text: 'C' },
        ],
        boundingRadius: Math.sqrt((Math.max(va, py) / 2) ** 2 + hz * hz) + 0.5,
      };
    }

    case 'torus': {
      const R = Math.max(1, getParam(params, 'R', 5));
      const r = Math.max(0.3, Math.min(R - 0.1, getParam(params, 'r', 1.5)));
      const majorSeg = 24;
      const minorSeg = 12;
      const faces: Face3D[] = [];
      const grid: Vec3[][] = [];

      for (let i = 0; i < majorSeg; i++) {
        const u = (i / majorSeg) * Math.PI * 2;
        const ring: Vec3[] = [];
        for (let j = 0; j < minorSeg; j++) {
          const v = (j / minorSeg) * Math.PI * 2;
          const dist = R + r * Math.cos(v);
          ring.push({
            x: dist * Math.cos(u),
            y: r * Math.sin(v),
            z: dist * Math.sin(u),
          });
        }
        grid.push(ring);
      }

      for (let i = 0; i < majorSeg; i++) {
        const nextI = (i + 1) % majorSeg;
        for (let j = 0; j < minorSeg; j++) {
          const nextJ = (j + 1) % minorSeg;
          faces.push({
            points: [
              grid[i][j],
              grid[nextI][j],
              grid[nextI][nextJ],
              grid[i][nextJ],
            ],
            color: '#6366f1',
            strokeEdge: false,
          });
        }
      }

      return {
        faces,
        edges: [],
        guides: [
          {
            from: { x: 0, y: 0, z: 0 },
            to: { x: R, y: 0, z: 0 },
            color: '#10b981',
            dashed: true,
            label: `R=${formatNum(R)}`,
            width: 2.5,
          },
          {
            from: { x: R, y: 0, z: 0 },
            to: { x: R, y: r, z: 0 },
            color: '#3b82f6',
            dashed: true,
            label: `r=${formatNum(r)}`,
            width: 2.5,
          },
        ],
        vertices: [{ pos: { x: 0, y: 0, z: 0 }, text: 'O' }],
        boundingRadius: R + r,
      };
    }

    default:
      return {
        faces: [],
        edges: [],
        guides: [],
        vertices: [],
        boundingRadius: 1,
      };
  }
}

// ---------------------------------------------------------------------------
// 2D Scene Builder for HTML5 Canvas Vector Rendering
// ---------------------------------------------------------------------------

export function buildScene2D(
  shapeId: ShapeId,
  params: Record<string, number>,
  formatNum: (n: number) => string
): Scene2D {
  switch (shapeId) {
    case 'circle': {
      const r = Math.max(0.5, getParam(params, 'r', 5));
      return {
        circle: { center: { x: 0, y: 0 }, radius: r },
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [
          {
            from: { x: 0, y: 0 },
            to: { x: r, y: 0 },
            color: '#10b981',
            dashed: false,
            label: `r = ${formatNum(r)}`,
            width: 2.5,
          },
          {
            from: { x: -r, y: 0 },
            to: { x: 0, y: 0 },
            color: '#94a3b8',
            dashed: true,
            label: `d = ${formatNum(2 * r)}`,
            width: 1.8,
          },
        ],
        angles: [],
        vertices: [
          { pos: { x: 0, y: 0 }, text: 'O', offsetX: -12, offsetY: -12 },
          { pos: { x: r, y: 0 }, text: 'A', offsetX: 12, offsetY: -10 },
        ],
        bounds: { minX: -r, maxX: r, minY: -r, maxY: r },
      };
    }

    case 'triangle': {
      const a = Math.max(0.5, getParam(params, 'a', 6));
      const b = Math.max(0.5, getParam(params, 'b', 5));
      const c = Math.max(0.5, getParam(params, 'c', 7));
      const valid = a + b > c && a + c > b && b + c > a;
      const va = valid ? a : 6;
      const vb = valid ? b : 5;
      const vc = valid ? c : 7;

      const cx = (va * va + vc * vc - vb * vb) / (2 * va);
      const cy = Math.sqrt(Math.max(0.25, vc * vc - cx * cx));

      const pA = { x: 0, y: 0 };
      const pB = { x: va, y: 0 };
      const pC = { x: cx, y: cy };
      const foot = { x: cx, y: 0 };

      const minX = Math.min(0, va, cx);
      const maxX = Math.max(0, va, cx);

      return {
        polygon: [pA, pB, pC],
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [
          { from: pA, to: pB, color: '#10b981', label: `a = ${formatNum(a)}`, width: 2.5 },
          { from: pB, to: pC, color: '#3b82f6', label: `b = ${formatNum(b)}`, width: 2.5 },
          { from: pC, to: pA, color: '#8b5cf6', label: `c = ${formatNum(c)}`, width: 2.5 },
          { from: pC, to: foot, color: '#f59e0b', dashed: true, label: `h = ${formatNum(cy)}`, width: 2 },
        ],
        angles: [
          {
            vertex: pA,
            startAngle: 0,
            endAngle: Math.atan2(pC.y, pC.x),
            radius: Math.min(va, vc) * 0.22,
            label: '∠A',
            color: '#8b5cf6',
          },
          {
            vertex: pB,
            startAngle: Math.atan2(pC.y, pC.x - va),
            endAngle: Math.PI,
            radius: Math.min(va, vb) * 0.22,
            label: '∠B',
            color: '#3b82f6',
          },
        ],
        vertices: [
          { pos: pA, text: 'A', offsetX: -14, offsetY: 14 },
          { pos: pB, text: 'B', offsetX: 14, offsetY: 14 },
          { pos: pC, text: 'C', offsetX: 0, offsetY: -14 },
        ],
        bounds: { minX, maxX, minY: 0, maxY: cy },
      };
    }

    case 'right_triangle': {
      const a = Math.max(0.5, getParam(params, 'a', 4));
      const b = Math.max(0.5, getParam(params, 'b', 3));
      const c = Math.sqrt(a * a + b * b);
      const pC = { x: 0, y: 0 };
      const pB = { x: a, y: 0 };
      const pA = { x: 0, y: b };

      return {
        polygon: [pC, pB, pA],
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [
          { from: pC, to: pB, color: '#10b981', label: `a = ${formatNum(a)}`, width: 2.5 },
          { from: pC, to: pA, color: '#f59e0b', label: `b = ${formatNum(b)}`, width: 2.5 },
          { from: pB, to: pA, color: '#3b82f6', label: `c = ${formatNum(c)}`, width: 2.5 },
        ],
        angles: [
          {
            vertex: pC,
            startAngle: 0,
            endAngle: Math.PI / 2,
            radius: Math.min(a, b) * 0.22,
            label: '90°',
            color: '#f59e0b',
          },
          {
            vertex: pB,
            startAngle: Math.PI - Math.atan2(b, a),
            endAngle: Math.PI,
            radius: Math.min(a, b) * 0.28,
            label: '∠A',
            color: '#3b82f6',
          },
        ],
        vertices: [
          { pos: pC, text: 'C', offsetX: -14, offsetY: 14 },
          { pos: pB, text: 'B', offsetX: 14, offsetY: 14 },
          { pos: pA, text: 'A', offsetX: -14, offsetY: -12 },
        ],
        bounds: { minX: 0, maxX: a, minY: 0, maxY: b },
      };
    }

    case 'rectangle': {
      const a = Math.max(0.5, getParam(params, 'a', 8));
      const b = Math.max(0.5, getParam(params, 'b', 5));
      const d = Math.sqrt(a * a + b * b);
      const p0 = { x: 0, y: 0 };
      const p1 = { x: a, y: 0 };
      const p2 = { x: a, y: b };
      const p3 = { x: 0, y: b };

      return {
        polygon: [p0, p1, p2, p3],
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [
          { from: p0, to: p1, color: '#10b981', label: `a = ${formatNum(a)}`, width: 2.5 },
          { from: p1, to: p2, color: '#3b82f6', label: `b = ${formatNum(b)}`, width: 2.5 },
          { from: p0, to: p2, color: '#f43f5e', dashed: true, label: `d = ${formatNum(d)}`, width: 2 },
        ],
        angles: [
          { vertex: p0, startAngle: 0, endAngle: Math.PI / 2, radius: Math.min(a, b) * 0.18, label: '90°', color: '#10b981' },
        ],
        vertices: [
          { pos: p0, text: 'A', offsetX: -14, offsetY: 14 },
          { pos: p1, text: 'B', offsetX: 14, offsetY: 14 },
          { pos: p2, text: 'C', offsetX: 14, offsetY: -12 },
          { pos: p3, text: 'D', offsetX: -14, offsetY: -12 },
        ],
        bounds: { minX: 0, maxX: a, minY: 0, maxY: b },
      };
    }

    case 'trapezium': {
      const a = Math.max(0.5, getParam(params, 'a', 9));
      const b = Math.max(0.5, getParam(params, 'b', 5));
      const h = Math.max(0.5, getParam(params, 'h', 4));
      const maxW = Math.max(a, b);
      const xBotLeft = (maxW - a) / 2;
      const xBotRight = xBotLeft + a;
      const xTopLeft = (maxW - b) / 2;
      const xTopRight = xTopLeft + b;

      const p0 = { x: xBotLeft, y: 0 };
      const p1 = { x: xBotRight, y: 0 };
      const p2 = { x: xTopRight, y: h };
      const p3 = { x: xTopLeft, y: h };

      return {
        polygon: [p0, p1, p2, p3],
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [
          { from: p0, to: p1, color: '#10b981', label: `a = ${formatNum(a)}`, width: 2.5 },
          { from: p3, to: p2, color: '#3b82f6', label: `b = ${formatNum(b)}`, width: 2.5 },
          {
            from: { x: xTopLeft, y: 0 },
            to: p3,
            color: '#f59e0b',
            dashed: true,
            label: `h = ${formatNum(h)}`,
            width: 2.2,
          },
        ],
        angles: [],
        vertices: [
          { pos: p0, text: 'A', offsetX: -14, offsetY: 14 },
          { pos: p1, text: 'B', offsetX: 14, offsetY: 14 },
          { pos: p2, text: 'C', offsetX: 14, offsetY: -12 },
          { pos: p3, text: 'D', offsetX: -14, offsetY: -12 },
        ],
        bounds: { minX: 0, maxX: maxW, minY: 0, maxY: h },
      };
    }

    case 'regular_polygon': {
      const n = Math.max(3, Math.min(12, Math.round(getParam(params, 'n', 6))));
      const a = Math.max(0.5, getParam(params, 'a', 4));
      const R = a / (2 * Math.sin(Math.PI / n));
      const apothem = a / (2 * Math.tan(Math.PI / n));
      const pts: Vec2[] = [];
      for (let i = 0; i < n; i++) {
        const theta = -Math.PI / 2 + Math.PI / n + (i * 2 * Math.PI) / n;
        pts.push({ x: R * Math.cos(theta), y: R * Math.sin(theta) });
      }
      const midBottom = {
        x: (pts[0].x + pts[n - 1].x) / 2,
        y: (pts[0].y + pts[n - 1].y) / 2,
      };
      const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

      return {
        polygon: pts,
        fillColor: 'rgba(139, 92, 246, 0.16)',
        strokeColor: '#8b5cf6',
        guides: [
          {
            from: pts[0],
            to: pts[1],
            color: '#10b981',
            label: `a = ${formatNum(a)}`,
            width: 2.5,
          },
          {
            from: { x: 0, y: 0 },
            to: midBottom,
            color: '#f59e0b',
            dashed: true,
            label: `r_in = ${formatNum(apothem)}`,
            width: 2,
          },
        ],
        angles: [],
        vertices: [
          { pos: { x: 0, y: 0 }, text: 'O', offsetX: -12, offsetY: -10 },
          ...pts.slice(0, 4).map((pt, idx) => ({
            pos: pt,
            text: labels[idx],
            offsetX: pt.x >= 0 ? 12 : -12,
            offsetY: pt.y >= 0 ? -10 : 12,
          })),
        ],
        bounds: { minX: -R, maxX: R, minY: -R, maxY: R },
      };
    }

    default:
      return {
        fillColor: 'rgba(16, 185, 129, 0.16)',
        strokeColor: '#10b981',
        guides: [],
        angles: [],
        vertices: [],
        bounds: { minX: -5, maxX: 5, minY: -5, maxY: 5 },
      };
  }
}

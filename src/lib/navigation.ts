import type { LucideIcon } from 'lucide-react';
import {
  Home,
  Bookmark,
  Banknote,
  CalendarClock,
  FileCode2,
  LandPlot,
  FileText,
  QrCode,
  Image as ImageIcon,
  Code2,
  Percent,
  GraduationCap,
  Boxes,
  Files,
  CloudUpload,
  ArrowLeftRight,
  Layers,
  LayoutGrid,
  PenTool,
  Scissors,
  Stamp,
  Barcode,
  ScanLine,
  Braces,
  Binary,
  KeyRound,
  Regex,
  Tag,
  Receipt,
  Calculator,
  Landmark,
  PiggyBank,
  ShieldCheck,
  Ruler,
  Scale,
  Box,
  Thermometer,
  Gauge,
  HardDrive,
  Table2,
  CaseSensitive,
  Palette,
  Film,
  Clapperboard,
  Atom,
  Download,
} from 'lucide-react';

export type NavCategory =
  | 'Overview'
  | 'Bangla & Text'
  | 'Document & Media'
  | 'Finance & Calculators'
  | 'Academic & Labs'
  | 'Developer';

export interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  description: string;
  icon: LucideIcon;
  category: NavCategory;
  badge?: string;
}

export interface NavGroup {
  category: NavCategory;
  items: NavItem[];
}

export interface ToolSearchItem {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  kind: 'tool' | 'tab';
  parentLabel?: string;
  keywords?: string;
}

export const NAV_CATEGORIES: NavCategory[] = [
  'Overview',
  'Bangla & Text',
  'Document & Media',
  'Finance & Calculators',
  'Academic & Labs',
  'Developer',
];

/**
 * Central navigation registry for Biswas Box.
 * Add future tools here with their category to automatically organize desktop & mobile navigation.
 */
export const NAV_ITEMS: NavItem[] = [
  // 1. Overview
  {
    id: 'home',
    label: 'Home Startpage',
    shortLabel: 'Home',
    href: '/',
    description: 'Search, Bengali Panjika & quick notes',
    icon: Home,
    category: 'Overview',
  },
  {
    id: 'bookmarks',
    label: 'Bookmarks',
    shortLabel: 'Bookmarks',
    href: '/tools/bookmarks',
    description: 'Cloud bookmarks, folders, search & quick launch',
    icon: Bookmark,
    category: 'Overview',
  },
  {
    id: 'notepad',
    label: 'Notepad',
    shortLabel: 'Notepad',
    href: '/tools/notepad',
    description: 'Notepad++-style code editor, formatter & cloud notes',
    icon: FileCode2,
    category: 'Overview',
  },

  // 2. Bangla & Text
  {
    id: 'bangla-text-tools',
    label: 'Bangla Text Tools',
    shortLabel: 'Bangla Tools',
    href: '/tools/bangla-text-tools',
    description: 'Text cleaner, word counter & Unicode ⇄ Bijoy converter',
    icon: FileText,
    category: 'Bangla & Text',
  },

  // 3. Document & Media
  {
    id: 'pdf-studio',
    label: 'PDF Studio',
    shortLabel: 'PDF Studio',
    href: '/tools/pdf-studio',
    description: 'Merge, split, images ⇄ PDF, page numbers & watermark',
    icon: Files,
    category: 'Document & Media',
  },
  {
    id: 'image-tools',
    label: 'Image Tools Studio',
    shortLabel: 'Image Studio',
    href: '/tools/image-tools',
    description: 'Single/Batch edit, KB compress, Image to SVG & Collage Maker',
    icon: ImageIcon,
    category: 'Document & Media',
  },
  {
    id: 'qr-barcode-generator',
    label: 'QR & Barcode',
    shortLabel: 'QR / Bar',
    href: '/tools/qr-barcode-generator',
    description: 'QR (Wi-Fi, bKash, vCard) & 1D Barcode generator & scanner',
    icon: QrCode,
    category: 'Document & Media',
  },
  {
    id: 'telegram-share',
    label: 'Cloud Share',
    shortLabel: 'Cloud Share',
    href: '/tools/telegram-share',
    description: 'Telegram cloud file upload, instant preview & share links',
    icon: CloudUpload,
    category: 'Document & Media',
  },
  {
    id: 'data-table',
    label: 'Data Table',
    shortLabel: 'Data Table',
    href: '/tools/data-table',
    description: 'Universal Excel, CSV, TSV & JSON viewer, editor & converter',
    icon: Table2,
    category: 'Document & Media',
  },
  {
    id: 'media-downloader',
    label: 'Media Downloader',
    shortLabel: 'Media DL',
    href: '/tools/media-downloader',
    description: 'Social video downloader & .m3u8 / HLS live stream to MP4',
    icon: Download,
    category: 'Document & Media',
  },
  {
    id: 'motion-maker',
    label: 'Motion Maker',
    shortLabel: 'Motion',
    href: '/tools/motion-maker',
    description: 'Keyframe motion graphics studio & MP4/WebM video exporter',
    icon: Film,
    category: 'Document & Media',
  },
  {
    id: 'cartoon-studio',
    label: '2D Cartoon Studio',
    shortLabel: 'Cartoon',
    href: '/tools/cartoon-studio',
    description: '2D animated story studio with characters, lip-sync & MP4 export',
    icon: Clapperboard,
    category: 'Document & Media',
  },

  // 4. Finance & Calculators
  {
    id: 'percentage-vat-calculator',
    label: 'Finance Toolkit',
    shortLabel: 'Finance',
    href: '/tools/percentage-vat-calculator',
    description: 'Discount, VAT, % math, Bank Loan EMI, DPS & Sanchaypatra',
    icon: Percent,
    category: 'Finance & Calculators',
  },
  {
    id: 'bdt-to-words',
    label: 'BDT to Words',
    shortLabel: 'BDT Words',
    href: '/tools/bdt-to-words',
    description: 'South Asian Crore/Lakh English & Bangla words',
    icon: Banknote,
    category: 'Finance & Calculators',
  },
  {
    id: 'land-converter',
    label: 'Unit Converter',
    shortLabel: 'Units',
    href: '/tools/land-converter',
    description: 'Land area (Decimal/Katha), Length, Weight/Vori, Volume/CFT',
    icon: LandPlot,
    category: 'Finance & Calculators',
  },
  {
    id: 'age-calculator',
    label: 'Age Calculator',
    shortLabel: 'Age',
    href: '/tools/age-calculator',
    description: 'Bangladeshi Govt. job age & eligibility check',
    icon: CalendarClock,
    category: 'Finance & Calculators',
  },

  // 5. Academic & Labs
  {
    id: 'cgpa-calculator',
    label: 'GPA & CGPA Calc',
    shortLabel: 'GPA/CGPA',
    href: '/tools/cgpa-calculator',
    description: 'SSC/HSC GPA, NU Honours, BD university CGPA & planner',
    icon: GraduationCap,
    category: 'Academic & Labs',
  },
  {
    id: 'geometry-lab',
    label: 'Geometry Lab',
    shortLabel: 'Geometry',
    href: '/tools/geometry-lab',
    description: 'Interactive 2D/3D shapes, formulas & canvas',
    icon: Boxes,
    category: 'Academic & Labs',
  },
  {
    id: 'scientific-calculator',
    label: 'Scientific Calc',
    shortLabel: 'Sci Calc',
    href: '/tools/scientific-calculator',
    description: 'Casio fx-991EX ClassWiz scientific, complex, matrix & equation solver',
    icon: Calculator,
    category: 'Academic & Labs',
  },
  {
    id: 'periodic-table',
    label: 'Periodic Table',
    shortLabel: 'Periodic',
    href: '/tools/periodic-table',
    description: '118 elements, Bohr atom model, Bangla/English names, NFPA hazard & molar mass',
    icon: Atom,
    category: 'Academic & Labs',
  },

  // 6. Developer
  {
    id: 'dev-toolkit',
    label: 'Dev Toolkit',
    shortLabel: 'Dev Tools',
    href: '/tools/dev-toolkit',
    description: 'JSON, Base64/URL, JWT decoder, Regex & Password',
    icon: Code2,
    category: 'Developer',
  },
];

/**
 * Direct sub-tool and tab shortcuts exposed in Tool Search alongside main tools.
 */
export const TOOL_SUB_ITEMS: ToolSearchItem[] = [
  // Bangla Text & Bijoy Tabs
  {
    id: 'tab-bangla-cleaner',
    label: 'Text Cleaner & Counter',
    description: 'Word count, fix line breaks, spaces, Bangla digits & dari',
    href: '/tools/bangla-text-tools?tab=cleaner',
    icon: FileText,
    kind: 'tab',
    parentLabel: 'Bangla Text & Bijoy',
    keywords: 'word counter character count clean spaces pdf line break',
  },
  {
    id: 'tab-unicode-bijoy',
    label: 'Unicode ⇄ Bijoy Converter',
    description: 'SutonnyMJ ANSI ⇄ Unicode with built-in UniJoy & Avro phonetic',
    href: '/tools/bangla-text-tools?tab=bijoy',
    icon: ArrowLeftRight,
    kind: 'tab',
    parentLabel: 'Bangla Text & Bijoy',
    keywords: 'unicode to bijoy bijoy to unicode sutonnymj avro unijoy',
  },

  // Image Tools Studio Tabs
  {
    id: 'tab-image-single',
    label: 'Single Image Editor',
    description: '300×300 / 300×80 Teletalk presets, KB compression & crop',
    href: '/tools/image-tools?mode=single',
    icon: ImageIcon,
    kind: 'tab',
    parentLabel: 'Image Studio',
    keywords: 'resize compress kb crop rotate passport signature png jpg webp',
  },
  {
    id: 'tab-image-batch',
    label: 'Batch Image Edit',
    description: 'Bulk resize, directional 9-point crop, compress KB & ZIP export',
    href: '/tools/image-tools?mode=batch',
    icon: Layers,
    kind: 'tab',
    parentLabel: 'Image Studio',
    keywords: 'batch image multiple resize bulk compress zip crop anchor',
  },
  {
    id: 'tab-image-to-svg',
    label: 'Image to SVG Vectorizer',
    description: 'Convert raster JPG, PNG & WebP into pure editable SVG paths',
    href: '/tools/image-tools?mode=svg',
    icon: PenTool,
    kind: 'tab',
    parentLabel: 'Image Studio',
    keywords: 'image to svg vectorize raster trace logo png to svg jpg to svg',
  },
  {
    id: 'tab-image-collage',
    label: 'Collage Maker (কোলাজ মেকার)',
    description: 'Multi-photo grid collage maker, bento layouts, aspect ratios & captions',
    href: '/tools/image-tools?tab=collage',
    icon: LayoutGrid,
    kind: 'tab',
    parentLabel: 'Image Studio',
    keywords: 'collage maker photo grid bento layout frame merge photos instagram',
  },

  // PDF Studio Tabs
  {
    id: 'tab-pdf-organize',
    label: 'Organize & Merge PDF',
    description: 'Reorder pages, rotate, duplicate and merge multiple PDFs',
    href: '/tools/pdf-studio?mode=organize',
    icon: Layers,
    kind: 'tab',
    parentLabel: 'PDF Studio',
    keywords: 'merge pdf combine reorder rotate pages',
  },
  {
    id: 'tab-pdf-split',
    label: 'Split & Extract PDF',
    description: 'Extract selected pages or split PDF into separate ZIP files',
    href: '/tools/pdf-studio?mode=split',
    icon: Scissors,
    kind: 'tab',
    parentLabel: 'PDF Studio',
    keywords: 'split pdf extract pages interval',
  },
  {
    id: 'tab-pdf-convert',
    label: 'Images ⇄ PDF Converter',
    description: 'Convert JPG/PNG to PDF or export PDF pages to PNG/JPG',
    href: '/tools/pdf-studio?mode=convert',
    icon: Files,
    kind: 'tab',
    parentLabel: 'PDF Studio',
    keywords: 'jpg to pdf png to pdf pdf to image',
  },
  {
    id: 'tab-pdf-watermark',
    label: 'PDF Page Numbers & Watermark',
    description: 'Stamp custom text watermarks and automatic page numbers',
    href: '/tools/pdf-studio?mode=watermark',
    icon: Stamp,
    kind: 'tab',
    parentLabel: 'PDF Studio',
    keywords: 'watermark page numbers pdf stamp',
  },

  // QR & Barcode Tabs
  {
    id: 'tab-qr-generator',
    label: 'QR Code Generator',
    description: 'Create QR codes for URLs, Wi-Fi, bKash/Nagad & vCard contacts',
    href: '/tools/qr-barcode-generator?mode=qr',
    icon: QrCode,
    kind: 'tab',
    parentLabel: 'QR & Barcode',
    keywords: 'qr code wifi bkash nagad vcard png svg',
  },
  {
    id: 'tab-barcode-generator',
    label: 'Barcode Generator',
    description: 'Generate 1D CODE128, EAN-13, UPC & CODE39 barcodes',
    href: '/tools/qr-barcode-generator?mode=barcode',
    icon: Barcode,
    kind: 'tab',
    parentLabel: 'QR & Barcode',
    keywords: 'barcode ean13 upc code128 code39',
  },
  {
    id: 'tab-qr-barcode-scan',
    label: 'Scan QR / Barcode',
    description: 'Full-screen camera scanner and image file decoder for QR & Barcodes',
    href: '/tools/qr-barcode-generator?mode=scan',
    icon: ScanLine,
    kind: 'tab',
    parentLabel: 'QR & Barcode',
    keywords: 'barcode scan qr scan camera scanner decode image reader',
  },

  // Finance, VAT & EMI Tabs
  {
    id: 'tab-finance-discount',
    label: 'Discount & Promo Calculator',
    description: 'Calculate sequential discounts, savings & final payable price',
    href: '/tools/percentage-vat-calculator?tab=discount',
    icon: Tag,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'discount sale price coupon offer',
  },
  {
    id: 'tab-finance-vat',
    label: 'VAT / Tax Calculator',
    description: 'Add or extract 5%, 7.5%, 10% & 15% Bangladesh VAT',
    href: '/tools/percentage-vat-calculator?tab=vat',
    icon: Receipt,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'vat tax exclusive inclusive bangladesh',
  },
  {
    id: 'tab-finance-percentage',
    label: 'Percentage Math',
    description: 'Quick % of X, % change, and reverse percentage calculators',
    href: '/tools/percentage-vat-calculator?tab=percentage',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'percentage increase decrease reverse',
  },
  {
    id: 'tab-finance-loan',
    label: 'Bank Loan / EMI Calculator',
    description: 'Monthly EMI installment, total interest & amortization chart',
    href: '/tools/percentage-vat-calculator?tab=loan',
    icon: Landmark,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'bank loan emi installment interest rate',
  },
  {
    id: 'tab-finance-dps',
    label: 'Monthly DPS Calculator',
    description: 'Calculate DPS maturity amount and year-by-year profit growth',
    href: '/tools/percentage-vat-calculator?tab=dps',
    icon: PiggyBank,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'dps deposit pension scheme savings bank',
  },
  {
    id: 'tab-finance-sanchaypatra',
    label: 'Sanchaypatra Calculator',
    description: 'Bangladesh Sanchaypatra profit & tax breakdown',
    href: '/tools/percentage-vat-calculator?tab=sanchaypatra',
    icon: ShieldCheck,
    kind: 'tab',
    parentLabel: 'Finance & EMI',
    keywords: 'sanchaypatra savings certificate bangladesh profit',
  },

  // Unit Converter Tabs
  {
    id: 'tab-unit-land',
    label: 'Land Area Converter (জমি)',
    description: 'Decimal (শতাংশ), Katha, Bigha, Acre, Gonda & sq. ft.',
    href: '/tools/land-converter?tab=land',
    icon: LandPlot,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'land decimal katha bigha acre ojutangsho gonda shotok',
  },
  {
    id: 'tab-unit-length',
    label: 'Length Converter (দৈর্ঘ্য)',
    description: 'Meter, Foot, Inch, Yard, Kilometer, Mile & Haat',
    href: '/tools/land-converter?tab=length',
    icon: Ruler,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'length meter feet inch cm km mile',
  },
  {
    id: 'tab-unit-weight',
    label: 'Weight & Gold / Vori (ওজন)',
    description: 'KG, Gram, Mon, Vori (ভরি), Ana, Rotti & Pound',
    href: '/tools/land-converter?tab=weight',
    icon: Scale,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'weight gold vori bhori ana rotti kg gram mon',
  },
  {
    id: 'tab-unit-volume',
    label: 'Volume & CFT Converter (আয়তন)',
    description: 'Cubic Feet (CFT), Liter, Gallon & Cubic Meter calculator',
    href: '/tools/land-converter?tab=volume',
    icon: Box,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'volume cft liter cubic feet gallon wood',
  },
  {
    id: 'tab-unit-temperature',
    label: 'Temperature Converter',
    description: 'Celsius (°C), Fahrenheit (°F) & Kelvin (K)',
    href: '/tools/land-converter?tab=temperature',
    icon: Thermometer,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'temperature celsius fahrenheit kelvin',
  },
  {
    id: 'tab-unit-speed',
    label: 'Speed Converter',
    description: 'km/h, mph, m/s & knots',
    href: '/tools/land-converter?tab=speed',
    icon: Gauge,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'speed kmh mph velocity',
  },
  {
    id: 'tab-unit-data',
    label: 'Digital Data Converter',
    description: 'Byte, KB, MB, GB & TB storage units',
    href: '/tools/land-converter?tab=data',
    icon: HardDrive,
    kind: 'tab',
    parentLabel: 'Unit Converter',
    keywords: 'data storage kb mb gb tb',
  },

  // GPA & CGPA Tabs
  {
    id: 'tab-cgpa-gpa',
    label: 'SSC / HSC GPA Calculator',
    description: 'Bangladesh Board GPA with 4th subject optional bonus',
    href: '/tools/cgpa-calculator?tab=gpa',
    icon: GraduationCap,
    kind: 'tab',
    parentLabel: 'GPA & CGPA',
    keywords: 'ssc hsc dakhil alim gpa 5.00 board calculator',
  },
  {
    id: 'tab-cgpa-courses',
    label: 'Course-by-Course SGPA',
    description: 'NU, UGC, NSU, BRAC, UIU & AIUB course grade/marks SGPA',
    href: '/tools/cgpa-calculator?tab=courses',
    icon: GraduationCap,
    kind: 'tab',
    parentLabel: 'GPA & CGPA',
    keywords: 'sgpa semester gpa course credits',
  },
  {
    id: 'tab-cgpa-cumulative',
    label: 'NU Honours / Cumulative CGPA',
    description: 'Combine 4-Year Honours or multiple semesters into final CGPA',
    href: '/tools/cgpa-calculator?tab=cumulative',
    icon: GraduationCap,
    kind: 'tab',
    parentLabel: 'GPA & CGPA',
    keywords: 'nu honours national university cumulative cgpa',
  },
  {
    id: 'tab-cgpa-planner',
    label: 'Target CGPA Planner',
    description: 'Calculate required GPA in remaining credits to reach your goal',
    href: '/tools/cgpa-calculator?tab=planner',
    icon: GraduationCap,
    kind: 'tab',
    parentLabel: 'GPA & CGPA',
    keywords: 'target cgpa planner goal required gpa',
  },

  // Dev Toolkit Tabs
  {
    id: 'tab-dev-json',
    label: 'JSON Formatter & Validator',
    description: 'Prettify, minify, sort keys, escape/unescape & validate JSON',
    href: '/tools/dev-toolkit?tab=json',
    icon: Braces,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'json format prettify minify validate sort',
  },
  {
    id: 'tab-dev-encoding',
    label: 'Base64 & URL Encoder / Decoder',
    description: 'UTF-8 Base64 text, Image-to-Base64 Data URI & URL query parser',
    href: '/tools/dev-toolkit?tab=encoding',
    icon: Binary,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'base64 url encode decode image data uri',
  },
  {
    id: 'tab-dev-jwt',
    label: 'JWT Token Decoder',
    description: 'Inspect JWT header, payload claims & expiry locally in browser',
    href: '/tools/dev-toolkit?tab=jwt',
    icon: KeyRound,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'jwt json web token decode claims',
  },
  {
    id: 'tab-dev-regex',
    label: 'Regex Tester & Password Generator',
    description: 'Live regex match highlighter & secure crypto password generator',
    href: '/tools/dev-toolkit?tab=regex-password',
    icon: Regex,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'regex regular expression password generator random',
  },
  {
    id: 'tab-dev-case-converter',
    label: 'Case Converter & Text Inspector',
    description: '14 case styles, line sorting, cleanup & live word/char distribution',
    href: '/tools/dev-toolkit?tab=case-converter',
    icon: CaseSensitive,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'case converter camelCase snake_case kebab-case pascal sentence title sort lines',
  },
  {
    id: 'tab-dev-color-studio',
    label: 'Color Studio & Palette Generator',
    description: 'Coolors-style palette generator, HEX/RGB/HSL/OKLCH/CMYK & WCAG CSS tester',
    href: '/tools/dev-toolkit?tab=color-studio',
    icon: Palette,
    kind: 'tab',
    parentLabel: 'Dev Toolkit',
    keywords: 'color palette generator hex rgb hsl oklch cmyk contrast wcag css',
  },

  // Scientific Calculator (fx-991EX) Modes
  {
    id: 'tab-scicalc-complex',
    label: 'Complex Numbers (a+bi ⇄ r∠θ)',
    description: 'Rectangular & polar complex arithmetic, conjugate, arg & modulus',
    href: '/tools/scientific-calculator?mode=complex',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'complex phasor polar rectangular casio fx-991ex',
  },
  {
    id: 'tab-scicalc-basen',
    label: 'Base-N Converter (DEC/HEX/BIN/OCT)',
    description: 'Programmer base conversions and 32-bit AND/OR/XOR/NOT logic',
    href: '/tools/scientific-calculator?mode=basen',
    icon: Layers,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'binary hex octal decimal base-n bitwise programmer',
  },
  {
    id: 'tab-scicalc-matrix',
    label: 'Matrix Calculator (Det, Inv, A×B)',
    description: '2×2 to 4×4 matrix determinant, inverse, transpose, trace & multiply',
    href: '/tools/scientific-calculator?mode=matrix',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'matrix determinant inverse transpose multiply linear algebra',
  },
  {
    id: 'tab-scicalc-vector',
    label: 'Vector Calculator (2D & 3D)',
    description: 'Dot product, cross product, magnitude, unit vector & angle',
    href: '/tools/scientific-calculator?mode=vector',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'vector dot product cross product angle unit vector',
  },
  {
    id: 'tab-scicalc-equation',
    label: 'Equation & Polynomial Solver',
    description: 'Solve quadratic, cubic & 2×2 / 3×3 simultaneous linear equations',
    href: '/tools/scientific-calculator?mode=equation',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'quadratic cubic simultaneous linear equation solver roots',
  },
  {
    id: 'tab-scicalc-stats',
    label: 'Statistics & Linear Regression',
    description: 'Mean, SD, variance, quartiles, median & 2-var regression (y=a+bx)',
    href: '/tools/scientific-calculator?mode=stats',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'statistics mean standard deviation variance regression correlation',
  },
  {
    id: 'tab-scicalc-table',
    label: 'Function Table f(x) & Plot',
    description: 'Generate tabulated f(x), g(x) values with sparkline curve',
    href: '/tools/scientific-calculator?mode=table',
    icon: Calculator,
    kind: 'tab',
    parentLabel: 'Scientific Calc',
    keywords: 'table fx gx function graph curve',
  },
];

export const TOOL_SEARCH_ITEMS: ToolSearchItem[] = [
  ...NAV_ITEMS.map((item) => ({
    id: item.id,
    label: item.label,
    description: item.description,
    href: item.href,
    icon: item.icon,
    kind: 'tool' as const,
    keywords: `${item.shortLabel} ${item.category}`,
  })),
  ...TOOL_SUB_ITEMS,
];

/**
 * Grouped navigation items ready to render with category headers in Sidebar/Drawer.
 */
export const NAV_GROUPS: NavGroup[] = NAV_CATEGORIES.map((category) => ({
  category,
  items: NAV_ITEMS.filter((item) => item.category === category),
}));

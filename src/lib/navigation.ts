import type { LucideIcon } from 'lucide-react';
import {
  Home,
  Bookmark,
  ArrowLeftRight,
  Banknote,
  CalendarClock,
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
  PenTool,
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

  // 2. Bangla & Text
  {
    id: 'unicode-bijoy',
    label: 'Unicode ⇄ Bijoy',
    shortLabel: 'Bijoy',
    href: '/tools/unicode-bijoy',
    description: 'Bidirectional Bangla converter & UniJoy/Avro',
    icon: ArrowLeftRight,
    category: 'Bangla & Text',
  },
  {
    id: 'bangla-text-tools',
    label: 'Bangla Text Tools',
    shortLabel: 'Text Tools',
    href: '/tools/bangla-text-tools',
    description: 'Word counter, space cleaner & digit converter',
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
    description: 'Resize, KB compress, crop, rotate & WebP/PNG/JPG',
    icon: ImageIcon,
    category: 'Document & Media',
  },
  {
    id: 'image-to-svg',
    label: 'Image to SVG',
    shortLabel: 'Img to SVG',
    href: '/tools/image-to-svg',
    description: 'Client-side raster JPG/PNG/WebP to pure vector SVG tracer',
    icon: PenTool,
    category: 'Document & Media',
  },
  {
    id: 'qr-barcode-generator',
    label: 'QR & Barcode',
    shortLabel: 'QR / Bar',
    href: '/tools/qr-barcode-generator',
    description: 'QR (Wi-Fi, bKash, vCard) & 1D Barcode generator',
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

  // 4. Finance & Calculators
  {
    id: 'percentage-vat-calculator',
    label: 'Finance, VAT & EMI',
    shortLabel: 'VAT & EMI',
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
    label: 'GPA & CGPA Calculator',
    shortLabel: 'CGPA',
    href: '/tools/cgpa-calculator',
    description: 'NU Honours, BD university GPA & target planner',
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
 * Grouped navigation items ready to render with category headers in Sidebar/Drawer.
 */
export const NAV_GROUPS: NavGroup[] = NAV_CATEGORIES.map((category) => ({
  category,
  items: NAV_ITEMS.filter((item) => item.category === category),
}));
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
} from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  description: string;
  icon: LucideIcon;
  badge?: string;
}

/**
 * Central navigation registry for Biswas Box.
 * Add future tools here to automatically surface them in both desktop and mobile navigation.
 */
export const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Home Startpage',
    shortLabel: 'Home',
    href: '/',
    description: 'Search, Bengali Panjika & quick notes',
    icon: Home,
  },
  {
    id: 'bookmarks',
    label: 'Bookmarks',
    shortLabel: 'Bookmarks',
    href: '/tools/bookmarks',
    description: 'Cloud bookmarks, folders, search & quick launch',
    icon: Bookmark,
  },
  {
    id: 'unicode-bijoy',
    label: 'Unicode ⇄ Bijoy',
    shortLabel: 'Bijoy',
    href: '/tools/unicode-bijoy',
    description: 'Bidirectional Bangla converter & UniJoy/Avro',
    icon: ArrowLeftRight,
  },
  {
    id: 'bdt-to-words',
    label: 'BDT to Words',
    shortLabel: 'BDT Words',
    href: '/tools/bdt-to-words',
    description: 'South Asian Crore/Lakh English & Bangla words',
    icon: Banknote,
  },
  {
    id: 'age-calculator',
    label: 'Age Calculator',
    shortLabel: 'Age',
    href: '/tools/age-calculator',
    description: 'Bangladeshi Govt. job age & eligibility check',
    icon: CalendarClock,
  },
  {
    id: 'land-converter',
    label: 'Unit Converter',
    shortLabel: 'Units',
    href: '/tools/land-converter',
    description: 'Land area (Decimal/Katha), Length, Weight/Vori, Volume/CFT',
    icon: LandPlot,
  },
  {
    id: 'bangla-text-tools',
    label: 'Bangla Text Tools',
    shortLabel: 'Text Tools',
    href: '/tools/bangla-text-tools',
    description: 'Word counter, space cleaner & digit converter',
    icon: FileText,
  },
  {
    id: 'qr-barcode-generator',
    label: 'QR & Barcode',
    shortLabel: 'QR / Bar',
    href: '/tools/qr-barcode-generator',
    description: 'QR (Wi-Fi, bKash, vCard) & 1D Barcode generator',
    icon: QrCode,
  },
  {
    id: 'image-tools',
    label: 'Image Tools Studio',
    shortLabel: 'Image Studio',
    href: '/tools/image-tools',
    description: 'Resize, KB compress, crop, rotate & WebP/PNG/JPG',
    icon: ImageIcon,
  },
  {
    id: 'dev-toolkit',
    label: 'Dev Toolkit',
    shortLabel: 'Dev Tools',
    href: '/tools/dev-toolkit',
    description: 'JSON, Base64/URL, JWT decoder, Regex & Password',
    icon: Code2,
  },
  {
    id: 'percentage-vat-calculator',
    label: 'Finance, VAT & EMI',
    shortLabel: 'VAT & EMI',
    href: '/tools/percentage-vat-calculator',
    description: 'Discount, VAT, % math, Bank Loan EMI, DPS & Sanchaypatra',
    icon: Percent,
  },
  {
    id: 'cgpa-calculator',
    label: 'GPA & CGPA Calculator',
    shortLabel: 'CGPA',
    href: '/tools/cgpa-calculator',
    description: 'NU Honours, BD university GPA & target planner',
    icon: GraduationCap,
  },
  {
    id: 'geometry-lab',
    label: 'Geometry Lab',
    shortLabel: 'Geometry',
    href: '/tools/geometry-lab',
    description: 'Interactive 2D/3D shapes, formulas & canvas',
    icon: Boxes,
  },
  {
    id: 'pdf-studio',
    label: 'PDF Studio',
    shortLabel: 'PDF Studio',
    href: '/tools/pdf-studio',
    description: 'Merge, split, images ⇄ PDF, page numbers & watermark',
    icon: Files,
  },
];

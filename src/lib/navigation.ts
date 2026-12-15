import type { LucideIcon } from 'lucide-react';
import {
  Home,
  ArrowLeftRight,
  Banknote,
  CalendarClock,
  LandPlot,
  FileText,
  QrCode,
  Image as ImageIcon,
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
    description: 'Search, Bengali Panjika, bookmarks & notes',
    icon: Home,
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
    label: 'Exact Age Calculator',
    shortLabel: 'Age',
    href: '/tools/age-calculator',
    description: 'Bangladeshi Govt. job age & eligibility check',
    icon: CalendarClock,
  },
  {
    id: 'land-converter',
    label: 'Land Area Converter',
    shortLabel: 'Land',
    href: '/tools/land-converter',
    description: 'Decimal, Katha, Bigha, Acre, Gonda & sq. ft.',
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
];

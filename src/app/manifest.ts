import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Biswas Box',
    short_name: 'Biswas Box',
    description:
      'Personal browser startpage and daily utility toolkit with multi-engine search, Bengali Panjika date, Unicode ⇄ Bijoy, BDT to Words, Age Calculator, Land Converter, Bangla Text Tools, and QR/Barcode Generator.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#f8fafc',
    theme_color: '#10b981',
    categories: ['productivity', 'utilities'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Unicode ⇄ Bijoy',
        short_name: 'Bijoy',
        url: '/tools/bangla-text-tools?tab=bijoy',
      },
      {
        name: 'BDT to Words',
        short_name: 'BDT Words',
        url: '/tools/bdt-to-words',
      },
      {
        name: 'QR & Barcode',
        short_name: 'QR / Bar',
        url: '/tools/qr-barcode-generator',
      },
    ],
  };
}

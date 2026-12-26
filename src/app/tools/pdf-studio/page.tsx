'use client';

import React, { Suspense, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Layers,
  Scissors,
  Stamp,
} from 'lucide-react';
import { ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';
import { TabQuerySync } from '@/components/ui/TabQuerySync';
import { OrganizeMergeTab } from '@/components/pdf-studio/OrganizeMergeTab';
import { SplitExtractTab } from '@/components/pdf-studio/SplitExtractTab';
import { ImagesPdfConverterTab } from '@/components/pdf-studio/ImagesPdfConverterTab';
import { WatermarkNumbersTab } from '@/components/pdf-studio/WatermarkNumbersTab';
import { DocsToPdfTab } from '@/components/pdf-studio/DocsToPdfTab';

type PdfStudioMode = 'organize' | 'split' | 'convert' | 'docs' | 'watermark';

const PDF_MODES: readonly PdfStudioMode[] = [
  'organize',
  'split',
  'convert',
  'docs',
  'watermark',
];

const STUDIO_TABS: Array<{
  id: PdfStudioMode;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'organize',
    label: 'Organize & Merge',
    shortLabel: 'Merge',
    icon: Layers,
  },
  {
    id: 'split',
    label: 'Split & Extract',
    shortLabel: 'Split',
    icon: Scissors,
  },
  {
    id: 'convert',
    label: 'Images ⇄ PDF',
    shortLabel: 'Images ⇄ PDF',
    icon: ImageIcon,
  },
  {
    id: 'docs',
    label: 'Docs / PPT → PDF',
    shortLabel: 'Docs → PDF',
    icon: FileText,
  },
  {
    id: 'watermark',
    label: 'Numbers & Watermark',
    shortLabel: 'Watermark',
    icon: Stamp,
  },
];

export default function PdfStudioPage() {
  const [activeMode, setActiveMode] = useState<PdfStudioMode>('organize');

  return (
    <ToolPageContainer>
      <Suspense fallback={null}>
        <TabQuerySync
          paramKey="mode"
          validValues={PDF_MODES}
          onSync={setActiveMode}
        />
      </Suspense>
      <ToolPageHeader
        title="PDF Studio"
        description="Merge, organize, split, convert images ⇄ PDF, and add page numbers or watermarks locally in your browser."
      />

      {/* 5-Mode Switcher Bar */}
      <nav
        aria-label="PDF Studio Modes"
        className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs"
      >
        {STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMode(tab.id)}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline truncate">{tab.label}</span>
              <span className="md:hidden truncate">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Workspace */}
      {activeMode === 'organize' && <OrganizeMergeTab />}
      {activeMode === 'split' && <SplitExtractTab />}
      {activeMode === 'convert' && <ImagesPdfConverterTab />}
      {activeMode === 'docs' && <DocsToPdfTab />}
      {activeMode === 'watermark' && <WatermarkNumbersTab />}
    </ToolPageContainer>
  );
}

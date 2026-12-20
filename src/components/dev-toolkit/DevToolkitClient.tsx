'use client';

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Binary, Braces, CaseSensitive, KeyRound, Palette, Regex } from 'lucide-react';
import type { DevToolkitTabId } from '@/utils/devTools';
import {
  ToolPageContainer,
  ToolPageHeader,
} from '@/components/ui/ToolUI';
import { JsonToolkitTab } from './JsonToolkitTab';
import { EncodingToolkitTab } from './EncodingToolkitTab';
import { JwtDecoderTab } from './JwtDecoderTab';
import { RegexPasswordTab } from './RegexPasswordTab';
import { CaseConverterTab } from '@/components/dev/CaseConverterTab';
import { ColorStudioTab } from '@/components/dev/ColorStudioTab';

const TABS: Array<{
  id: DevToolkitTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'json', label: 'JSON Formatter', shortLabel: 'JSON', icon: Braces },
  { id: 'encoding', label: 'Base64 & URL', shortLabel: 'Base64 / URL', icon: Binary },
  { id: 'jwt', label: 'JWT Decoder', shortLabel: 'JWT', icon: KeyRound },
  {
    id: 'regex-password',
    label: 'Regex & Password',
    shortLabel: 'Regex / Pass',
    icon: Regex,
  },
  {
    id: 'case-converter',
    label: 'Case Converter',
    shortLabel: 'Case',
    icon: CaseSensitive,
  },
  {
    id: 'color-studio',
    label: 'Color Studio',
    shortLabel: 'Colors',
    icon: Palette,
  },
];

function normalizeTabParam(raw: string | null): DevToolkitTabId {
  if (
    raw === 'encoding' ||
    raw === 'jwt' ||
    raw === 'regex-password' ||
    raw === 'case-converter' ||
    raw === 'color-studio' ||
    raw === 'json'
  ) {
    return raw;
  }
  return 'json';
}

export function DevToolkitClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = normalizeTabParam(searchParams.get('tab'));

  const handleTabChange = (tabId: DevToolkitTabId) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tabId);
    router.replace(`/tools/dev-toolkit?${params.toString()}`, { scroll: false });
  };

  return (
    <ToolPageContainer>
      <ToolPageHeader
        title="All-in-One Dev Toolkit"
        description="100% browser-based JSON formatter, Base64/URL tools, JWT decoder, Regex tester, Case Converter & Color Studio"
      />

      {/* Top Horizontal Tab Switcher (URL-synced) */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 p-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs w-full"
        role="tablist"
        aria-label="Developer Toolkit Utilities"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab.id)}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/80'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline">{tab.label}</span>
              <span className="md:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'json' && <JsonToolkitTab />}
      {activeTab === 'encoding' && <EncodingToolkitTab />}
      {activeTab === 'jwt' && <JwtDecoderTab />}
      {activeTab === 'regex-password' && <RegexPasswordTab />}
      {activeTab === 'case-converter' && <CaseConverterTab />}
      {activeTab === 'color-studio' && <ColorStudioTab />}
    </ToolPageContainer>
  );
}

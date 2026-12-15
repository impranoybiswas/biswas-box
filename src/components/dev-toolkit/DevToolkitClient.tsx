'use client';

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Binary, Braces, Code2, KeyRound, Regex } from 'lucide-react';
import type { DevToolkitTabId } from '@/utils/devTools';
import { JsonToolkitTab } from './JsonToolkitTab';
import { EncodingToolkitTab } from './EncodingToolkitTab';
import { JwtDecoderTab } from './JwtDecoderTab';
import { RegexPasswordTab } from './RegexPasswordTab';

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
];

function normalizeTabParam(raw: string | null): DevToolkitTabId {
  if (raw === 'encoding' || raw === 'jwt' || raw === 'regex-password' || raw === 'json') {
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20 shrink-0">
          <Code2 className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
            All-in-One Dev Toolkit
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
            100% browser-based JSON formatter, Base64/URL tools, JWT decoder, Regex tester &amp; CSPRNG passwords
          </p>
        </div>
      </div>

      {/* Top Horizontal Tab Switcher (URL-synced) */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 shadow-xs w-full"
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
    </div>
  );
}

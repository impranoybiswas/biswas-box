'use client';

import React, { useCallback, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftRight, FileText } from 'lucide-react';
import { ToolPageContainer, ToolPageHeader } from '@/components/ui/ToolUI';
import { TextCleanerPanel } from '@/components/bangla-tools/TextCleanerPanel';
import { UnicodeBijoyPanel } from '@/components/bangla-tools/UnicodeBijoyPanel';

type BanglaToolTab = 'cleaner' | 'bijoy';

function normalizeTabParam(raw: string | null): BanglaToolTab {
  if (raw === 'bijoy' || raw === 'cleaner') return raw;
  return 'cleaner';
}

export function BanglaTextToolsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = normalizeTabParam(searchParams.get('tab'));

  const nonceRef = useRef(0);
  const [bijoyTransfer, setBijoyTransfer] = useState<{
    text: string;
    nonce: number;
  } | null>(null);
  const [cleanerTransfer, setCleanerTransfer] = useState<{
    text: string;
    nonce: number;
  } | null>(null);

  const handleTabChange = useCallback(
    (tab: BanglaToolTab) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      router.replace(`/tools/bangla-text-tools?${params.toString()}`, {
        scroll: false,
      });
    },
    [router, searchParams]
  );

  const handleSendToBijoy = useCallback(
    (text: string) => {
      nonceRef.current += 1;
      setBijoyTransfer({ text, nonce: nonceRef.current });
      handleTabChange('bijoy');
    },
    [handleTabChange]
  );

  const handleSendToCleaner = useCallback(
    (text: string) => {
      nonceRef.current += 1;
      setCleanerTransfer({ text, nonce: nonceRef.current });
      handleTabChange('cleaner');
    },
    [handleTabChange]
  );

  return (
    <ToolPageContainer>
      <ToolPageHeader
        title="Bangla Text Tools"
        description="Word analytics, space cleaner, digit & punctuation tools, plus high-precision Unicode ⇄ Bijoy (SutonnyMJ) converter"
      />

      {/* Mode Switcher Bar */}
      <nav
        aria-label="Bangla Text Tool Modes"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-900/90 p-1.5 shadow-xs max-w-md"
      >
        {(
          [
            {
              id: 'cleaner',
              label: 'Text Cleaner & Counter',
              shortLabel: 'Text Cleaner',
              icon: FileText,
            },
            {
              id: 'bijoy',
              label: 'Unicode ⇄ Bijoy',
              shortLabel: 'Unicode ⇄ Bijoy',
              icon: ArrowLeftRight,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 hover:text-slate-900 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline truncate">{tab.label}</span>
              <span className="sm:hidden truncate">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <div className={activeTab === 'cleaner' ? 'block' : 'hidden'}>
        <TextCleanerPanel
          incomingText={cleanerTransfer}
          onSendToBijoy={handleSendToBijoy}
        />
      </div>

      <div className={activeTab === 'bijoy' ? 'block' : 'hidden'}>
        <UnicodeBijoyPanel
          incomingText={bijoyTransfer}
          onSendToCleaner={handleSendToCleaner}
        />
      </div>
    </ToolPageContainer>
  );
}

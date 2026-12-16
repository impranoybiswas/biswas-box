'use client';

import React, { useState } from 'react';
import { Cloud, Lock } from 'lucide-react';
import { signIn, useSession } from '@/lib/auth-client';
import { DateTimeWidgets } from '@/components/home/DateTimeWidgets';
import { TodayObservance } from '@/components/TodayObservance';
import { NewsTicker } from '@/components/NewsTicker';
import { SearchHero } from '@/components/home/SearchHero';
import { QuickScratchpad } from '@/components/home/QuickScratchpad';

export default function HomePage() {
  const { data: session, isPending } = useSession();
  const [signingIn, setSigningIn] = useState(false);

  const handleSignIn = async () => {
    try {
      setSigningIn(true);
      await signIn.social({ provider: 'google', callbackURL: '/' });
    } catch {
      setSigningIn(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-5 sm:space-y-6">
      {/* Borderless Bengali Date Header */}
      <DateTimeWidgets />

      {/* Today's Observance / Special Day Badge */}
      <TodayObservance />

      {/* Live Bangladeshi News Ticker */}
      <NewsTicker />

      {/* Borderless Multi-Engine Search Box */}
      <SearchHero />

      {/* Auth-Gated Cloud Quick Scratchpad */}
      {isPending ? (
        <div className="h-40 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/90 animate-pulse" />
      ) : session?.user ? (
        <QuickScratchpad />
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-900/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300">
              Sign in with Google to unlock your cloud-synced <strong>Quick Scratchpad</strong>, <strong>Bookmarks</strong> &amp; <strong>Preferences</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition cursor-pointer shrink-0 disabled:opacity-60"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{signingIn ? 'Redirecting...' : 'Sign in with Google'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

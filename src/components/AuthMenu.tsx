'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { signIn, signOut, useSession } from '@/lib/auth-client';

function GoogleGIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthMenu({ compact = false }: { compact?: boolean }) {
  const { data: session, isPending } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };

    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleGoogleSignIn = async () => {
    try {
      setSigningIn(true);
      await signIn.social({
        provider: 'google',
        callbackURL: '/',
      });
    } catch {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setSigningOut(true);
      setMenuOpen(false);
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (isPending) {
    return (
      <div
        className={`h-9 rounded-xl bg-slate-200/70 dark:bg-zinc-800/70 animate-pulse ${
          compact ? 'w-24' : 'w-40'
        }`}
        aria-hidden="true"
      />
    );
  }

  if (!session?.user) {
    return (
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={signingIn}
        className="inline-flex items-center gap-2 h-9 px-3 sm:px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-100 shadow-2xs transition cursor-pointer disabled:opacity-60"
      >
        <GoogleGIcon className="w-4 h-4 shrink-0" />
        <span className={compact ? 'hidden xs:inline sm:inline' : ''}>
          {signingIn ? 'Redirecting...' : compact ? 'Sign in' : 'Sign in with Google'}
        </span>
      </button>
    );
  }

  const user = session.user;
  const initials = (user.name || user.email || 'U').charAt(0).toUpperCase();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800/80 transition cursor-pointer shadow-2xs"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt={user.name || 'Profile avatar'}
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-lg object-cover shrink-0"
          />
        ) : (
          <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </span>
        )}
        {!compact && (
          <span className="text-xs font-medium text-slate-800 dark:text-zinc-100 max-w-[140px] truncate">
            {user.name || user.email}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl p-2 z-50"
        >
          <div className="px-3 py-2 border-b border-slate-100 dark:border-zinc-800 mb-1.5">
            <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
              {user.name || 'Signed in user'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
              {user.email}
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4" />
            <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

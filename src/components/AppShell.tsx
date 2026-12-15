'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { NAV_ITEMS } from '@/lib/navigation';
import { useLocalStorageState } from '@/hooks/useClientStorage';
import { ThemeToggle } from './ThemeToggle';
import { AuthMenu } from './AuthMenu';

const SIDEBAR_STORAGE_KEY = 'biswas-box-sidebar-collapsed';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useLocalStorageState<boolean>(SIDEBAR_STORAGE_KEY, false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useEffect(() => {
    if (!mobileDrawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  const isActiveRoute = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeNavItem = NAV_ITEMS.find((item) => isActiveRoute(item.href)) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-900/75 backdrop-blur-md transition-all duration-200 z-30 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className="h-15 px-4 flex items-center justify-between border-b border-slate-200/70 dark:border-zinc-800/70">
          <Link
            href="/"
            className={`flex items-center gap-2.5 overflow-hidden ${
              collapsed ? 'justify-center w-full' : ''
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Box className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-semibold text-base tracking-tight text-slate-900 dark:text-zinc-100 leading-tight truncate">
                  Biswas Box
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  Daily Utility Hub
                </div>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto" aria-label="Primary Navigation">
          {!collapsed && (
            <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Workspace & Tools
            </div>
          )}
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActiveRoute(item.href);
            return (
              <Link
                key={item.id}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  collapsed ? 'justify-center px-2' : ''
                } ${
                  active
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/70 hover:text-slate-900 dark:hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    active
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-zinc-500 group-hover:text-slate-700 dark:group-hover:text-zinc-200'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}

          {collapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="w-full flex items-center justify-center p-2 mt-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-slate-200/70 dark:border-zinc-800/70 space-y-2.5">
          {!collapsed && (
            <div className="px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-zinc-800/50 border border-slate-200/60 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-zinc-400 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                Quick search
              </span>
              <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-mono text-[10px] text-slate-600 dark:text-zinc-300">
                Ctrl+K
              </kbd>
            </div>
          )}
          <ThemeToggle compact={collapsed} />
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 h-15 px-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open tools menu"
            aria-expanded={mobileDrawerOpen}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer shadow-2xs"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs">
              <Box className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm tracking-tight leading-none">
              Biswas Box
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle compact />
          <AuthMenu compact />
        </div>
      </header>

      {/* Mobile Smooth Slide-In Drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileDrawerOpen}
      >
        <div
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
          onClick={() => setMobileDrawerOpen(false)}
        />

        <aside
          className={`fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-white dark:bg-zinc-900 shadow-2xl border-r border-slate-200 dark:border-zinc-800 flex flex-col p-4 z-10 transform transition-transform duration-300 ease-out ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-zinc-800/80">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs">
                <Box className="w-4.5 h-4.5" />
              </div>
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100">
                  Biswas Box
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  All Tools & Utilities
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <nav
            className="flex-1 py-4 space-y-1.5 overflow-y-auto"
            aria-label="Mobile Drawer Navigation"
          >
            <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Navigation
            </div>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActiveRoute(item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
                    active
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shadow-2xs'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/70 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 mt-0.5 shrink-0 ${
                      active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-snug">{item.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">
                      {item.description}
                    </div>
                  </div>
                </Link>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-800/80">
            <ThemeToggle />
          </div>
        </aside>
      </div>

      {/* Right Column: Desktop Top Bar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="hidden md:flex sticky top-0 z-20 h-15 px-6 items-center justify-between border-b border-slate-200/70 dark:border-zinc-800/70 bg-white/80 dark:bg-zinc-900/75 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-medium text-slate-800 dark:text-zinc-200 truncate">
              {activeNavItem.label}
            </span>
            <span className="text-xs text-slate-400 dark:text-zinc-500 hidden lg:inline truncate">
              · {activeNavItem.description}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <AuthMenu />
          </div>
        </header>

        <main className="flex-1 min-w-0 pb-8">{children}</main>
      </div>
    </div>
  );
}

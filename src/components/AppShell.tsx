'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Box,
  Code2,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import { NAV_ITEMS } from '@/lib/navigation';
import { useLocalStorageState } from '@/hooks/useClientStorage';
import { ThemeToggle } from './ThemeToggle';
import { AuthMenu } from './AuthMenu';
import { ToolSearchButton } from './ToolSearchButton';

const SIDEBAR_STORAGE_KEY = 'biswas-box-sidebar-collapsed';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useLocalStorageState<boolean>(SIDEBAR_STORAGE_KEY, false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onCustomFullscreen = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      setIsFullscreen(Boolean(detail));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('biswas-fullscreen-change', onCustomFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('biswas-fullscreen-change', onCustomFullscreen);
    };
  }, []);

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

  // Public no-login share viewer routes use their own lightweight full-width shell
  if (pathname?.startsWith('/share/')) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
        {children}
      </div>
    );
  }

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  const isActiveRoute = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside
        className={`${
          isFullscreen ? 'hidden' : 'hidden md:flex'
        } flex-col shrink-0 sticky top-0 h-screen border-r border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/80 backdrop-blur-xl transition-all duration-200 ease-out z-30 print:hidden ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {/* Top Hamburger + Brand Header (matches clean collapsible icon-rail pattern) */}
        <div
          className={`h-15 flex items-center border-b border-slate-200/70 dark:border-zinc-800/70 ${
            collapsed ? 'justify-center px-2' : 'gap-2.5 px-3.5'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800/80 active:scale-95 transition cursor-pointer"
          >
            <Menu className="w-4.5 h-4.5" />
          </button>

          {!collapsed && (
            <Link
              href="/"
              className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden group"
            >
              <div className="w-8 h-8 rounded-xl bg-linear-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <Box className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm tracking-tight text-slate-900 dark:text-zinc-100 leading-tight truncate">
                  Biswas Box
                </div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                  Daily Utility Hub
                </div>
              </div>
            </Link>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          className={`flex-1 overflow-y-auto ${
            collapsed ? 'px-2 py-3 space-y-1.5 flex flex-col items-center' : 'p-3 space-y-1'
          }`}
          aria-label="Primary Navigation"
        >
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
                aria-label={item.label}
                className={`group flex items-center transition-all duration-150 ${
                  collapsed
                    ? 'w-10 h-10 justify-center rounded-xl'
                    : 'w-full gap-3 rounded-xl px-3 py-2.5 text-sm font-medium'
                } ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/90 dark:hover:bg-zinc-800/75 hover:text-slate-900 dark:hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                    active
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-zinc-500 group-hover:text-slate-700 dark:group-hover:text-zinc-200'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer — About Developer */}
        <div className="p-3 border-t border-slate-200/70 dark:border-zinc-800/70">
          <a
            href="https://impranoybiswas.vercel.app/en"
            target="_blank"
            rel="noopener noreferrer"
            title="About Developer — Pranoy Biswas Bappa"
            aria-label="About Developer — Pranoy Biswas Bappa"
            className={`group flex items-center rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 hover:border-emerald-400/70 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-all duration-200 ${
              collapsed ? 'h-10 w-full justify-center px-0' : 'justify-between gap-2.5 px-3 py-2.5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Code2 className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition">
                    About Developer
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                    Pranoy Biswas Bappa
                  </div>
                </div>
              )}
            </div>
            {!collapsed && (
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition" />
            )}
          </a>
        </div>
      </aside>

      {/* Mobile Top Header (Logo Only + Clean Right Action Cluster) */}
      <header
        className={`${
          isFullscreen ? 'hidden' : 'md:hidden'
        } sticky top-0 z-30 h-15 px-3.5 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md print:hidden`}
      >
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open tools menu"
            aria-expanded={mobileDrawerOpen}
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer shadow-2xs"
          >
            <Menu className="w-4 h-4" />
          </button>

          <Link
            href="/"
            aria-label="Biswas Box Home"
            title="Biswas Box"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-linear-to-br from-emerald-500 to-teal-600 text-white shadow-xs active:scale-95 transition"
          >
            <Box className="w-4.5 h-4.5" />
          </Link>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ToolSearchButton compact />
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
              <div className="w-9 h-9 rounded-xl bg-linear-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs">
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
            <a
              href="https://impranoybiswas.vercel.app/en"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileDrawerOpen(false)}
              className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-3 py-2.5 hover:border-emerald-400/70 transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Code2 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                    About Developer
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                    Pranoy Biswas Bappa
                  </div>
                </div>
              </div>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </a>
          </div>
        </aside>
      </div>

      {/* Right Column: Desktop Top Bar + Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`${
            isFullscreen ? 'hidden' : 'hidden md:flex'
          } sticky top-0 z-20 h-15 px-5 lg:px-6 items-center justify-between gap-4 border-b border-slate-200/70 dark:border-zinc-800/70 bg-white/85 dark:bg-zinc-900/80 backdrop-blur-xl print:hidden`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {collapsed && (
              <Link
                href="/"
                className="flex items-center gap-2.5 min-w-0 group"
              >
                <div className="w-8 h-8 rounded-xl bg-linear-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                  <Box className="w-4.5 h-4.5" />
                </div>
                <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-zinc-100 truncate">
                  Biswas Box
                </span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ToolSearchButton />
            <ThemeToggle compact />
            <AuthMenu />
          </div>
        </header>

        <main className="flex-1 min-w-0 pb-8">{children}</main>
      </div>
    </div>
  );
}

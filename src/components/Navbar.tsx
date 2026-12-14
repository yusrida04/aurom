'use client';

import React from 'react';
import { UserSession } from '@/types/aurum';

interface NavbarProps {
  dark: boolean;
  onToggleDark: () => void;
  user: UserSession | null;
  undoCount: number;
  inVault: boolean;
  onGoLanding: () => void;
  onEnterVault: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({
  dark,
  onToggleDark,
  user,
  undoCount,
  inVault,
  onGoLanding,
  onEnterVault,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-amber-500/25 bg-black/85 backdrop-blur px-4 py-3">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onGoLanding} className="flex items-center gap-2.5 text-left">
          <span className="w-7 h-7 rounded bg-amber-500 text-black font-bold text-xs flex items-center justify-center">
            &gt;_
          </span>
          <span className="font-bold tracking-wide text-sm sm:text-base text-white">
            AURUM<span className="text-amber-400">-OS</span>
          </span>
        </button>

        {!inVault && (
          <nav className="hidden md:flex items-center gap-6 text-xs text-zinc-300">
            <a href="#fitur" className="hover:text-amber-400">Fitur</a>
            <a href="#cara-kerja" className="hover:text-amber-400">Cara Kerja</a>
            <a href="#perintah" className="hover:text-amber-400">Perintah</a>
            <a href="#arsitektur" className="hover:text-amber-400">Arsitektur</a>
          </nav>
        )}

        <div className="flex items-center gap-2 text-xs">
          {inVault && (
            <span className="px-2 py-1 rounded border border-amber-500/30 text-amber-300">
              Undo: {undoCount}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleDark}
            className="px-2.5 py-1.5 rounded border border-amber-500/35 text-zinc-200 hover:bg-amber-500/15"
          >
            {dark ? 'Terang' : 'Gelap'}
          </button>

          {user ? (
            <>
              {!inVault && (
                <button
                  type="button"
                  onClick={onEnterVault}
                  className="px-3 py-1.5 rounded font-semibold bg-amber-500 text-black hover:bg-amber-400"
                >
                  Buka Vault →
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 rounded border border-red-500/40 text-red-300 hover:bg-red-500/15"
              >
                Keluar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3.5 py-1.5 rounded font-semibold bg-amber-500 text-black hover:bg-amber-400"
            >
              Masuk / Mulai Gratis →
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
'use client';

import React, { useState } from 'react';
import { UserSession } from '@/types/aurum';

export function AuthModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  onSuccess: (s: UserSession) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded border border-amber-500/40 bg-zinc-950 text-zinc-100 p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
          <span className="font-bold text-amber-400 text-sm">AURUM Cloud Sync</span>
          <button type="button" onClick={onClose} className="px-2 py-0.5 border border-zinc-700 rounded">
            Tutup
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) return;
            onSuccess({ name: email.split('@')[0], email: email.trim(), mode: 'cloud' });
            onClose();
          }}
          className="space-y-3"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@kampus.ac.id"
            className="w-full px-3 py-2 rounded bg-zinc-900 border border-zinc-700 outline-none focus:border-amber-400"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password"
            className="w-full px-3 py-2 rounded bg-zinc-900 border border-zinc-700 outline-none focus:border-amber-400"
          />
          <button type="submit" className="w-full py-2 rounded font-semibold bg-amber-500 text-black">
            Masuk
          </button>
        </form>
      </div>
    </div>
  );
}
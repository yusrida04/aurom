'use client';

import React from 'react';

interface LandingViewProps {
  onOpenRegister: () => void;
  onEnterGuestDemo: () => void;
}

export function LandingView({ onOpenRegister, onEnterGuestDemo }: LandingViewProps) {
  return (
    <main className="relative overflow-hidden">
      {/* Hero */}
      <section className="max-w-5xl mx-auto px-4 pt-16 pb-20 text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 text-xs text-amber-200">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          Obsidian + Notion versi Terminal • Keyboard-First Second Brain
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-tight text-white">
          Second Brain dalam Genggaman Terminal.
          <span className="block text-amber-400 mt-2">
            Cepat seperti CMD, Rapi seperti Obsidian, Kaya Media seperti Notion.
          </span>
        </h1>

        <p className="max-w-2xl mx-auto text-sm sm:text-base text-zinc-400 leading-relaxed">
          Catat materi kuliah, snippet kode, gambar diagram, video referensi, hingga tautan penting
          tanpa melepas tangan dari keyboard. Dilengkapi{' '}
          <strong className="text-zinc-200">sinkronisasi cloud</strong>,{' '}
          <strong className="text-zinc-200">timestamp otomatis</strong>,{' '}
          <strong className="text-zinc-200">dry-run preview</strong>, dan proteksi{' '}
          <code className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">UNDO</code>.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-6 py-3 rounded-lg font-semibold text-sm bg-amber-500 text-black hover:bg-amber-400"
          >
            Buat Vault Gratis Sekarang
          </button>
          <button
            type="button"
            onClick={onEnterGuestDemo}
            className="px-6 py-3 rounded-lg font-semibold text-sm border border-zinc-700 bg-zinc-900/90 text-zinc-100 hover:border-amber-400/60"
          >
            &gt;_ Masuk sebagai Tamu / Demo
          </button>
        </div>

        <div className="pt-6">
          <a
            href="#fitur"
            aria-label="Scroll ke fitur"
            className="inline-flex w-9 h-9 rounded-full border border-zinc-700 items-center justify-center text-zinc-400 hover:text-amber-400 hover:border-amber-400/50"
          >
            ↓
          </a>
        </div>
      </section>

      {/* Fitur */}
      <section id="fitur" className="max-w-6xl mx-auto px-4 py-12 border-t border-amber-500/20 space-y-6">
        <div className="text-xs uppercase tracking-widest text-amber-400">Fitur Utama</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="p-5 rounded-lg border border-amber-500/25 bg-zinc-950/80 space-y-2">
            <h2 className="font-bold text-amber-300">Query & Multi-View (Notion)</h2>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Atur status, tag, dan deadline lewat <code className="text-amber-200">PROP</code>, lalu
              pindah panel kanan ke <code className="text-amber-200">table</code> atau{' '}
              <code className="text-amber-200">board</code>.
            </p>
          </div>
          <div className="p-5 rounded-lg border border-amber-500/25 bg-zinc-950/80 space-y-2">
            <h2 className="font-bold text-amber-300">Backlinks & Graph (Obsidian)</h2>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Hubungkan catatan dengan <code className="text-amber-200">[[catatan.md]]</code>, cek
              linked mentions, dan pantau relasi via <code className="text-amber-200">GRAPH</code>.
            </p>
          </div>
          <div className="p-5 rounded-lg border border-amber-500/25 bg-zinc-950/80 space-y-2">
            <h2 className="font-bold text-amber-300">Media & Safe Undo</h2>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Lampiran gambar, video, dan link langsung di catatan, ditambah pratinjau sebelum Enter
              serta <code className="text-amber-200">UNDO</code>.
            </p>
          </div>
        </div>
      </section>

      {/* Cara Kerja */}
      <section id="cara-kerja" className="max-w-6xl mx-auto px-4 py-12 border-t border-amber-500/20 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 rounded border border-zinc-800">
          <div className="text-amber-400 font-bold mb-1">1. Capture Cepat</div>
          <p className="text-zinc-400">Ketik <code className="text-zinc-200">TODAY</code> atau <code className="text-zinc-200">CAPTURE</code> tanpa buka menu.</p>
        </div>
        <div className="p-4 rounded border border-zinc-800">
          <div className="text-amber-400 font-bold mb-1">2. Pratinjau & Relasi</div>
          <p className="text-zinc-400">Target tersorot di workspace kanan sebelum perintah dijalankan.</p>
        </div>
        <div className="p-4 rounded border border-zinc-800">
          <div className="text-amber-400 font-bold mb-1">3. Simpan & Sync</div>
          <p className="text-zinc-400">Tersimpan otomatis di browser, siap disambung ke database cloud.</p>
        </div>
      </section>

      {/* Perintah & Arsitektur */}
      <section id="perintah" className="max-w-6xl mx-auto px-4 py-12 border-t border-amber-500/20 flex flex-wrap gap-2 text-xs">
        {['TODAY', 'CAPTURE', 'NOTE', 'WRITE', 'PROP', 'QUERY status=doing', 'VIEW board', 'GRAPH', 'IMG', 'UNDO'].map((cmd) => (
          <code key={cmd} className="px-3 py-1.5 rounded border border-amber-500/30 bg-amber-500/5 text-amber-300">
            {cmd}
          </code>
        ))}
      </section>

      <section id="arsitektur" className="max-w-6xl mx-auto px-4 pb-16 text-xs text-zinc-400 flex flex-wrap items-center justify-between gap-3">
        <span>Next.js App Router • TypeScript • Tailwind • VFS Snapshot + LocalStorage (Ready for Postgres/Supabase)</span>
        <button
          type="button"
          onClick={onEnterGuestDemo}
          className="px-4 py-2 rounded bg-amber-500 text-black font-semibold hover:bg-amber-400"
        >
          Buka Workspace Sekarang →
        </button>
      </section>
    </main>
  );
}
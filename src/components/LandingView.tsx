'use client';

import React, { useRef, useState } from 'react';

interface LandingViewProps {
  onOpenRegister: () => void;
  onEnterGuestDemo: () => void;
}

type WorkflowTab = 'notes' | 'media' | 'graph';

const WORKFLOWS: Record<
  WorkflowTab,
  {
    label: string;
    title: string;
    description: string;
    commands: { prompt: string; output?: string; tone?: 'ok' | 'info' | 'muted' }[];
  }
> = {
  notes: {
    label: '1. Catat',
    title: 'Bikin, Nambah, Edit, Selesai',
    description:
      'TODAY bikin file harian lalu nambah baris kalau filenya sudah ada. Pakai EDIT kalau mau ganti/edit isi.',
    commands: [
      {
        prompt:
          'C:\\Vault> TODAY "Kuliah Graf: BFS pakai antrean (queue), DFS pakai tumpukan (stack) — lanjut ke [[skripsi.md]]"',
        output: '✓ 2026-12-13.md dibuat & diisi',
        tone: 'ok',
      },
      {
        prompt:
          'C:\\Vault> TODAY "Kompleksitas O(V + E), cocok buat cari jalur terpendek di [[algoritma.md]]"',
        output: '✓ File sudah ada, baris baru ditambahkan',
        tone: 'ok',
      },
      {
        prompt:
          'C:\\Vault> EDIT 2026-12-13.md "Revisi kuis: fokus BFS & DFS + [[skripsi.md]]"',
        output: '✓ Isi catatan diedit (bisa UNDO)',
        tone: 'ok',
      },
      {
        prompt: 'C:\\Vault> FIND "skripsi"',
        output: '→ Ketemu di 2026-12-13.md',
        tone: 'info',
      },
    ],
  },
  media: {
    label: '2. Foto & Video',
    title: 'Foto Papan Tulis dan Video Kelas, Satu Tempat',
    description: 'Tempel ke catatan, buka lagi kapan saja.',
    commands: [
      {
        prompt: 'C:\\Vault> IMG algoritma.md https://example.com/bfs-tree.png',
        output: '✓ Gambar ditambahkan',
        tone: 'ok',
      },
      {
        prompt: 'C:\\Vault> VID algoritma.md https://youtu.be/example',
        output: '✓ Video ditambahkan',
        tone: 'ok',
      },
      {
        prompt: 'C:\\Vault> TYPE algoritma.md',
        output: '✓ Catatan dibuka',
        tone: 'info',
      },
    ],
  },
  graph: {
    label: '3. Hubungkan',
    title: 'Semua Materimu Saling Nyambung',
    description: 'Tulis [[nama_file]] di catatan, garisnya muncul sendiri.',
    commands: [
      {
        prompt: 'C:\\Vault> WRITE algoritma.md "Materi lanjut: [[struktur-data.md]]"',
        output: 'Catatan "algoritma.md" diperbarui.',
        tone: 'ok',
      },
      {
        prompt: 'C:\\Vault> LINKTO algoritma.md skripsi.md',
        output: '✓ algoritma.md terhubung ke skripsi.md',
        tone: 'ok',
      },
      {
        prompt: 'C:\\Vault> GRAPH',
        output: 'algoritma.md -> [struktur-data.md, skripsi.md] <- (2026-12-13.md, catatan-ujian.md)',
        tone: 'info',
      },
    ],
  },
};

const FEATURES = [
  { icon: '>_', title: 'Cepat Diketik', body: 'Bikin dan buka catatan cuma pakai perintah pendek.' },
  { icon: '[[ ]]', title: 'Saling Nyambung', body: 'Tulis [[catatan]] otomatis nyambung, atau pakai LINKTO.' },
  { icon: '◎', title: 'Kelihatan Alurnya', body: 'Lihat urutan materi biar nggak lupa belajar apa.' },
];

const COMMANDS: [string, string][] = [
  ['TODAY', 'catatan hari ini'],
  ['EDIT', 'edit / ganti isi'],
  ['WRITE', 'tambah baris'],
  ['TYPE', 'buka catatan'],
  ['IMG', 'tempel gambar'],
  ['VID', 'tempel video'],
  ['LINKTO', 'shortcut [[tautan]]'],
  ['GRAPH', 'lihat sambungan'],
  ['NEXT', 'materi berikutnya'],
  ['FIND', 'cari kata'],
  ['QUERY', 'filter catatan'],
  ['UNDO', 'batalkan'],
];

const TONE_CLASS: Record<'ok' | 'info' | 'muted', string> = {
  ok: 'text-emerald-400',
  info: 'text-amber-300',
  muted: 'text-zinc-400',
};

type GraphNodeId = 'today' | 'ujian' | 'algoritma' | 'struktur' | 'skripsi' | 'lama' | 'mulai';

interface GraphNode {
  id: GraphNodeId;
  label: string;
  x: number;
  y: number;
  r: number;
  fill: string;
  stroke: string;
  textFill: string;
  focus?: boolean;
}

const INITIAL_GRAPH_NODES: GraphNode[] = [
  { id: 'today', label: '2026-12-13.md', x: 120, y: 92, r: 8, fill: '#000', stroke: '#fbbf24', textFill: '#e4e4e7' },
  { id: 'ujian', label: 'catatan-ujian.md', x: 165, y: 205, r: 7.5, fill: '#000', stroke: '#fbbf24', textFill: '#fde68a' },
  { id: 'algoritma', label: 'algoritma.md', x: 350, y: 78, r: 10, fill: '#f59e0b', stroke: '#fef3c7', textFill: '#fbbf24', focus: true },
  { id: 'struktur', label: 'struktur-data.md', x: 395, y: 212, r: 8, fill: '#000', stroke: '#34d399', textFill: '#a7f3d0' },
  { id: 'skripsi', label: 'skripsi.md', x: 595, y: 104, r: 8.5, fill: '#000', stroke: '#34d399', textFill: '#6ee7b7' },
  { id: 'lama', label: 'catatan-lama.txt', x: 605, y: 204, r: 6.5, fill: '#000', stroke: '#34d399', textFill: '#a7f3d0' },
  { id: 'mulai', label: 'mulai.md', x: 760, y: 155, r: 6, fill: '#000', stroke: '#71717a', textFill: '#a1a1aa' },
];

const GRAPH_EDGES: { from: GraphNodeId; to: GraphNodeId; dashed?: boolean }[] = [
  { from: 'today', to: 'algoritma' },
  { from: 'today', to: 'ujian' },
  { from: 'ujian', to: 'algoritma' },
  { from: 'ujian', to: 'struktur' },
  { from: 'algoritma', to: 'struktur' },
  { from: 'algoritma', to: 'skripsi' },
  { from: 'struktur', to: 'skripsi' },
  { from: 'skripsi', to: 'lama', dashed: true },
  { from: 'struktur', to: 'lama', dashed: true },
];

function TerminalBlock({
  lines,
}: {
  lines: { prompt: string; output?: string; tone?: 'ok' | 'info' | 'muted' }[];
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-black p-4 space-y-2 text-xs sm:text-sm font-mono wrap-break-word">
      {lines.map((line, i) => (
        <div key={i} className="space-y-0.5">
          <div className="text-zinc-100">{line.prompt}</div>
          {line.output && <div className={TONE_CLASS[line.tone ?? 'muted']}>{line.output}</div>}
        </div>
      ))}
    </div>
  );
}

// Ilustrasi hasil TYPE algoritma.md (bukan file asli pengguna)
function MediaPreview() {
  const nodes: [number, number, string][] = [
    [160, 30, 'A'],
    [90, 90, 'B'],
    [230, 90, 'C'],
    [55, 150, 'D'],
    [125, 150, 'E'],
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <figure className="rounded-xl border border-zinc-800 bg-black p-3">
        <svg viewBox="0 0 320 180" className="w-full aspect-video" role="img" aria-label="Diagram pohon BFS">
          <path d="M160 30L90 90M160 30L230 90M90 90L55 150M90 90L125 150" stroke="#71717a" strokeWidth="2" />
          {nodes.map(([x, y, t]) => (
            <g key={t}>
              <circle cx={x} cy={y} r="17" fill="#f59e0b" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#000">
                {t}
              </text>
            </g>
          ))}
        </svg>
        <figcaption className="pt-2 text-xs text-zinc-400">bfs-tree.png: urutan kunjungan A, B, C, D, E</figcaption>
      </figure>

      <figure className="rounded-xl border border-zinc-800 bg-black p-3">
        <div className="relative aspect-video rounded-lg bg-zinc-900 flex items-center justify-center">
          <span
            className="w-14 h-14 rounded-full bg-amber-500 text-black flex items-center justify-center text-xl"
            aria-hidden="true"
          >
            ▶
          </span>
          <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-[11px] text-white">
            12:34
          </span>
        </div>
        <figcaption className="pt-2 text-xs text-zinc-400">Video: penjelasan BFS dan DFS</figcaption>
      </figure>
    </div>
  );
}

function GraphOutputPreview() {
  const [nodes, setNodes] = useState<GraphNode[]>(INITIAL_GRAPH_NODES);
  const [draggingId, setDraggingId] = useState<GraphNodeId | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n])) as Record<GraphNodeId, GraphNode>;

  function toSvgCoords(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 880;
    const y = ((e.clientY - rect.top) / rect.height) * 265;
    return {
      x: Math.max(48, Math.min(832, x)),
      y: Math.max(36, Math.min(238, y)),
    };
  }

  return (
    <div className="rounded-lg border border-amber-500/30 bg-black p-4 space-y-3 text-xs font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-amber-400">Peta Catatanmu</span>
        <span className="text-[11px] text-zinc-400">Coba geser titiknya</span>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 880 265"
        onPointerMove={(e) => {
          if (!draggingId) return;
          const pt = toSvgCoords(e);
          setNodes((prev) =>
            prev.map((n) => (n.id === draggingId ? { ...n, x: pt.x, y: pt.y } : n))
          );
        }}
        onPointerUp={() => setDraggingId(null)}
        onPointerLeave={() => setDraggingId(null)}
        className="w-full h-64 sm:h-72 rounded border border-zinc-800 bg-zinc-950 touch-none select-none"
        role="img"
        aria-label="Peta relasi catatan lintas folder"
      >
        {GRAPH_EDGES.map((edge) => {
          const a = byId[edge.from];
          const b = byId[edge.to];
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={edge.dashed ? '#34d399' : '#f59e0b'}
              strokeWidth={edge.dashed ? 1.8 : 2.1}
              strokeDasharray={edge.dashed ? '5 5' : undefined}
              opacity={edge.dashed ? 0.9 : 0.85}
            />
          );
        })}

        {nodes.map((node) => (
          <g
            key={node.id}
            transform={`translate(${node.x}, ${node.y})`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingId(node.id);
            }}
            className="cursor-grab active:cursor-grabbing"
          >
            <circle
              r={node.r}
              fill={node.fill}
              stroke={node.stroke}
              strokeWidth={node.focus ? 2.5 : 2}
            />
            <text
              y={node.y < 140 ? -16 : 24}
              textAnchor="middle"
              fill={node.textFill}
              fontSize="12"
              fontWeight={node.focus ? '700' : '500'}
            >
              {node.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="text-[11px] text-zinc-400 font-sans">
        Garis utuh: tautanmu • Putus-putus: saran
      </div>
    </div>
  );
}

export function LandingView({ onOpenRegister, onEnterGuestDemo }: LandingViewProps) {
  const [activeTab, setActiveTab] = useState<WorkflowTab>('notes');
  const current = WORKFLOWS[activeTab];

  return (
    <main className="max-w-6xl mx-auto px-4">
      <section className="py-16 text-center space-y-5">
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          Ketik Sekali, Ketemu Kapan Saja.
          <span className="block text-amber-400 mt-2">Tempat nyatet kuliah ala terminal.</span>
        </h1>
        <p className="max-w-xl mx-auto text-sm sm:text-base text-zinc-400">
          Simpan catatan, foto, video, dan sambungan materinya di satu tempat.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-amber-500 text-black hover:bg-amber-400"
          >
            Buat Akun Gratis
          </button>
          <button
            type="button"
            onClick={onEnterGuestDemo}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold border border-zinc-700 text-zinc-100 hover:border-amber-400/60"
          >
            Coba Langsung
          </button>
        </div>
      </section>

      <section id="fitur" className="scroll-mt-20 py-12 border-t border-zinc-800/80 space-y-6">
        <h2 className="text-xl sm:text-2xl font-bold text-white">Kenapa Pakai Ini?</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <article key={f.title} className="rounded-lg border border-zinc-800 bg-zinc-950 p-5 space-y-2">
              <div className="text-xs font-bold text-amber-400">{f.icon}</div>
              <h3 className="text-base font-bold text-white">{f.title}</h3>
              <p className="text-xs sm:text-sm text-zinc-400">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="cara-kerja" className="scroll-mt-20 py-12 border-t border-zinc-800/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold text-white">Cara Pakainya</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(WORKFLOWS) as WorkflowTab[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={activeTab === key}
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeTab === key
                    ? 'bg-amber-500 text-black'
                    : 'border border-zinc-800 text-zinc-300 hover:border-amber-500/40'
                }`}
              >
                {WORKFLOWS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">{current.title}</h3>
            <p className="text-xs sm:text-sm text-zinc-400">{current.description}</p>
          </div>

          <TerminalBlock lines={current.commands} />

          {activeTab === 'media' && <MediaPreview />}
          {activeTab === 'graph' && <GraphOutputPreview />}
        </div>
      </section>

      <section id="perintah" className="scroll-mt-20 py-12 border-t border-zinc-800/80 space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-white">Perintah yang Sering Dipakai</h2>
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
          {COMMANDS.map(([cmd, desc]) => (
            <li key={cmd} className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2">
              <code className="block text-amber-300">{cmd}</code>
              <span className="text-zinc-400">{desc}</span>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="arsitektur"
        className="scroll-mt-20 py-12 border-t border-zinc-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <button
          type="button"
          onClick={onEnterGuestDemo}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-amber-500 text-black hover:bg-amber-400"
        >
          Masuk ke Terminal →
        </button>
      </section>
    </main>
  );
}
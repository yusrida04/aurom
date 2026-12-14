'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GraphEdge, IndexedNote } from '@/types/aurum';

interface SimNode {
  id: string; // displayPath
  label: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pinned?: boolean;
}

interface ForceGraphCanvasProps {
  notes: IndexedNote[];
  edges: GraphEdge[];
  anchorPath?: string;
  onSelectNote: (note: IndexedNote) => void;
}

export function ForceGraphCanvas({
  notes,
  edges,
  anchorPath,
  onSelectNote,
}: ForceGraphCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodesRef = useRef<SimNode[]>([]);
  const dragIdRef = useRef<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const width = 460;
    const height = 270;
    const prevMap = new Map(nodesRef.current.map((n) => [n.id, n]));

    nodesRef.current = notes.map((n, idx) => {
      const existing = prevMap.get(n.displayPath);
      if (existing) return existing;
      const angle = (idx / Math.max(1, notes.length)) * Math.PI * 2;
      const radius = 65;
      return {
        id: n.displayPath,
        label: n.file.name,
        x: width / 2 + Math.cos(angle) * radius,
        y: height / 2 + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
      };
    });
  }, [notes]);

  useEffect(() => {
    let rafId = 0;
    const width = 460;
    const height = 270;

    const step = () => {
      const nodes = nodesRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (nodes.length > 0) {
        // 1. Tolak-menolak antar node
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy + 0.01;
            const force = 1600 / distSq;
            const dist = Math.sqrt(distSq);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (!a.pinned) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (!b.pinned) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }

        // 2. Tarikan pegas pada edge ([[link]] & saran AI)
        const byId = new Map(nodes.map((n) => [n.id, n]));
        for (const edge of edges) {
          const a = byId.get(edge.from);
          const b = byId.get(edge.to);
          if (!a || !b) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const targetLen = edge.kind === 'link' ? 88 : 122;
          const k = edge.kind === 'link' ? 0.025 : 0.012;
          const pull = (dist - targetLen) * k;
          const fx = (dx / dist) * pull;
          const fy = (dy / dist) * pull;
          if (!a.pinned) {
            a.vx += fx;
            a.vy += fy;
          }
          if (!b.pinned) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }

        // 3. Gaya pusat + damping
        for (const n of nodes) {
          if (n.pinned) continue;
          n.vx += (width / 2 - n.x) * 0.008;
          n.vy += (height / 2 - n.y) * 0.008;
          n.vx *= 0.84;
          n.vy *= 0.84;
          n.x = Math.max(36, Math.min(width - 36, n.x + n.vx));
          n.y = Math.max(24, Math.min(height - 24, n.y + n.vy));
        }
      }

      if (ctx) {
        ctx.clearRect(0, 0, width, height);

        // Gambar edge
        const byId = new Map(nodes.map((n) => [n.id, n]));
        for (const edge of edges) {
          const a = byId.get(edge.from);
          const b = byId.get(edge.to);
          if (!a || !b) continue;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          if (edge.kind === 'ai-suggestion') {
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
            ctx.lineWidth = 1.4;
          } else {
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
            ctx.lineWidth = 2;
          }
          ctx.stroke();
          ctx.restore();
        }

        // Gambar node
        for (const n of nodes) {
          const isAnchor = n.id === anchorPath;
          const isHover = n.id === hoveredId;

          ctx.beginPath();
          ctx.arc(n.x, n.y, isAnchor ? 10 : 7, 0, Math.PI * 2);
          ctx.fillStyle = isAnchor ? '#f59e0b' : isHover ? '#fde68a' : '#27272a';
          ctx.fill();
          ctx.lineWidth = isAnchor ? 2.5 : 1.5;
          ctx.strokeStyle = isAnchor ? '#fef08a' : '#f59e0b';
          ctx.stroke();

          ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = isAnchor ? '#fbbf24' : '#e4e4e7';
          ctx.textAlign = 'center';
          ctx.fillText(n.label, n.x, n.y - 13);
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [edges, anchorPath, hoveredId]);

  function getCanvasCoords(e: React.MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 460 / rect.width;
    const scaleY = 270 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function findHitNode(x: number, y: number): SimNode | undefined {
    return nodesRef.current.find((n) => Math.hypot(n.x - x, n.y - y) <= 14);
  }

  return (
    <div className="rounded border border-amber-500/25 bg-black/70 p-2 space-y-1.5">
      <canvas
        ref={canvasRef}
        width={460}
        height={270}
        className="w-full h-56 rounded cursor-grab active:cursor-grabbing"
        onMouseDown={(e) => {
          const { x, y } = getCanvasCoords(e);
          const hit = findHitNode(x, y);
          if (hit) {
            dragIdRef.current = hit.id;
            hit.pinned = true;
          }
        }}
        onMouseMove={(e) => {
          const { x, y } = getCanvasCoords(e);
          const hit = findHitNode(x, y);
          setHoveredId(hit?.id ?? null);
          if (dragIdRef.current) {
            const target = nodesRef.current.find((n) => n.id === dragIdRef.current);
            if (target) {
              target.x = x;
              target.y = y;
              target.vx = 0;
              target.vy = 0;
            }
          }
        }}
        onMouseUp={() => {
          if (dragIdRef.current) {
            const target = nodesRef.current.find((n) => n.id === dragIdRef.current);
            if (target) target.pinned = false;
            dragIdRef.current = null;
          }
        }}
        onClick={(e) => {
          const { x, y } = getCanvasCoords(e);
          const hit = findHitNode(x, y);
          if (!hit) return;
          const note = notes.find((n) => n.displayPath === hit.id);
          if (note) onSelectNote(note);
        }}
      />
      <div className="flex items-center justify-between text-[10px] opacity-65 px-1">
        <span>Solid = [[link]] • Putus = saran AI/lokal</span>
        <span>Drag node • Klik = buka catatan</span>
      </div>
    </div>
  );
}
'use client';

import React, { useMemo, useState } from 'react';
import {
  DryRunPreview,
  GraphEdge,
  GraphFocusState,
  IndexedNote,
  NoteStatus,
  RightViewMode,
  VfsNode,
  VfsState,
} from '@/types/aurum';
import { ForceGraphCanvas } from '@/components/ForceGraphCanvas';

export function getRelativeTarget(cwd: string[], targetPath: string[]): string {
  if (targetPath.length === 0) {
    return cwd.length === 0 ? '.' : Array(cwd.length).fill('..').join('\\');
  }
  let common = 0;
  while (
    common < cwd.length &&
    common < targetPath.length &&
    cwd[common].toLowerCase() === targetPath[common].toLowerCase()
  ) {
    common++;
  }
  const up = cwd.length - common;
  const down = targetPath.slice(common);
  if (up === 0 && down.length === 0) return '.';
  return [...Array(up).fill('..'), ...down].join('\\');
}

function formatShortDate(ts?: string): string {
  if (!ts) return '';
  // Mengambil bagian tanggal (mis. "2026-12-13" dari "2026-12-13 00:00")
  return ts.split(' ')[0] || ts;
}

function TreeNode({
  node,
  path,
  cwd,
  preview,
  depth = 0,
  onPick,
}: {
  node: VfsNode;
  path: string[];
  cwd: string[];
  preview: DryRunPreview;
  depth?: number;
  onPick: (nodePath: string[], isDir: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  const nodePath = path.slice(1);
  const isCwd =
    node.type === 'dir' &&
    nodePath.length === cwd.length &&
    nodePath.every((s, i) => s.toLowerCase() === cwd[i]?.toLowerCase());

  const isTarget =
    preview.targetPath &&
    preview.targetPath.length === nodePath.length &&
    preview.targetPath.every((s, i) => s.toLowerCase() === nodePath[i]?.toLowerCase());

  const hl = isTarget
    ? preview.isDestructive
      ? 'text-red-400 underline'
      : 'text-amber-300 underline'
    : '';

  if (node.type === 'file') {
    const fileDate = formatShortDate(node.updatedAt || node.createdAt);
    return (
      <button
        type="button"
        onClick={() => onPick(nodePath, false)}
        className={`w-full flex items-center justify-between py-1 pl-5 pr-1 text-left text-xs rounded hover:bg-amber-500/10 hover:text-amber-300 ${hl}`}
      >
        <span className="truncate flex items-center gap-1.5">
          <span className="text-amber-500/45 select-none">└</span>
          <span>📄 {node.name}</span>
        </span>
        {fileDate && (
          <span className="opacity-55 text-[10px] ml-2 shrink-0 tabular-nums">
            {fileDate}
          </span>
        )}
      </button>
    );
  }

  const children = Object.values(node.children);

  return (
    <div className={depth === 0 ? '' : 'ml-2.5 pl-4 border-l border-amber-500/25'}>
      <div className="flex items-center gap-1.5 py-1">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="text-xs text-amber-400 w-4 shrink-0 hover:text-amber-200"
          aria-label={open ? `Tutup ${node.name}` : `Buka ${node.name}`}
        >
          {open ? '▾' : '▸'}
        </button>
        <button
          type="button"
          onClick={() => onPick(nodePath, true)}
          className={`text-xs font-medium hover:text-amber-300 flex items-center gap-1.5 min-w-0 ${hl}`}
        >
          <span className="truncate">📁 {node.name}</span>
          {isCwd && (
            <span className="text-[10px] px-1.5 py-0.2 rounded border border-amber-400/50 text-amber-300 shrink-0">
              CWD
            </span>
          )}
        </button>
      </div>

      {open && children.length > 0 && (
        <div className="mt-0.5 space-y-0.5">
          {children.map((child) => (
            <TreeNode
              key={child.name}
              node={child}
              path={[...path, child.name]}
              cwd={cwd}
              preview={preview}
              depth={depth + 1}
              onPick={onPick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface RightWorkspacePaneProps {
  vfs: VfsState;
  notesIndex: IndexedNote[];
  preview: DryRunPreview;
  viewMode: RightViewMode;
  queryFilter: string;
  graphFocus: GraphFocusState;
  onChangeView: (m: RightViewMode) => void;
  onPickNode: (nodePath: string[], isDir: boolean) => void;
  onOpenNoteFile: (n: IndexedNote) => void;
  onLinkSuggestion: (anchorName: string, targetName: string) => void;
}

export function RightWorkspacePane({
  vfs,
  notesIndex,
  preview,
  viewMode,
  queryFilter,
  graphFocus,
  onChangeView,
  onPickNode,
  onOpenNoteFile,
  onLinkSuggestion,
}: RightWorkspacePaneProps) {
  const cwdPrefix = vfs.cwd.join('\\').toLowerCase();

  const folderNotes = useMemo(() => {
    if (!cwdPrefix) return notesIndex;
    const matched = notesIndex.filter((n) => {
      const parent = n.path.slice(0, -1).join('\\').toLowerCase();
      return parent === cwdPrefix || parent.startsWith(`${cwdPrefix}\\`);
    });
    return matched.length > 0 ? matched : notesIndex;
  }, [notesIndex, cwdPrefix]);

  const filteredNotes = useMemo(() => {
    return notesIndex.filter((n) => {
      if (!queryFilter || queryFilter === 'all') return true;
      const [k, v] = queryFilter.toLowerCase().split('=');
      if (k === 'status') return n.file.props.status === v;
      if (k === 'tag') {
        return n.file.props.tags.some((t) => t.toLowerCase() === v?.replace(/^#/, ''));
      }
      return n.file.name.toLowerCase().includes(queryFilter.toLowerCase());
    });
  }, [notesIndex, queryFilter]);

  const graphEdges = useMemo<GraphEdge[]>(() => {
    const edges: GraphEdge[] = [];
    const byKey = new Map<string, IndexedNote>();
    for (const n of notesIndex) {
      byKey.set(n.file.name.toLowerCase(), n);
      byKey.set(n.file.name.replace(/\.md$/i, '').toLowerCase(), n);
    }

    for (const n of folderNotes) {
      for (const link of n.outgoingLinks) {
        const target = byKey.get(link.replace(/\.md$/i, '').toLowerCase());
        if (target && target.displayPath !== n.displayPath) {
          edges.push({ from: n.displayPath, to: target.displayPath, kind: 'link', weight: 1 });
        }
      }
    }

    if (graphFocus.anchorDisplayPath) {
      for (const s of graphFocus.suggestions) {
        const target = notesIndex.find(
          (n) => n.displayPath === s.targetPath || n.file.name === s.targetName
        );
        if (target && target.displayPath !== graphFocus.anchorDisplayPath) {
          edges.push({
            from: graphFocus.anchorDisplayPath,
            to: target.displayPath,
            kind: 'ai-suggestion',
            weight: s.score,
          });
        }
      }
    }

    return edges;
  }, [folderNotes, notesIndex, graphFocus]);

  const statuses: NoteStatus[] = ['inbox', 'doing', 'done'];
  const anchorName = graphFocus.anchorDisplayPath?.split('\\').pop();

  return (
    <aside className="order-1 md:order-2 border border-amber-500/30 rounded p-3 overflow-y-auto h-[44vh] md:h-[75vh] flex flex-col gap-3 scrollbar-thin [scrollbar-color:rgba(245,158,11,0.35)_transparent]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2">
        <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
          {viewMode === 'tree' && 'POHON FILE LIVE'}
          {viewMode === 'table' && `DATABASE QUERY (${queryFilter || 'all'})`}
          {viewMode === 'board' && 'KANBAN BOARD'}
          {viewMode === 'graph' && `RELASI FOLDER (${vfs.cwd.join('\\') || 'C:'})`}
        </span>

        {viewMode !== 'tree' ? (
          <button
            type="button"
            onClick={() => onChangeView('tree')}
            className="text-[11px] px-2 py-0.5 rounded border border-amber-500/35 text-amber-300 hover:bg-amber-500/15"
          >
            Kembali ke Pohon
          </button>
        ) : (
          <span className="text-[11px] opacity-60">Klik = CD / TYPE</span>
        )}
      </div>

      {viewMode === 'tree' && (
        <div className="pr-1">
          <TreeNode
            node={vfs.root}
            path={['C:']}
            cwd={vfs.cwd}
            preview={preview}
            depth={0}
            onPick={onPickNode}
          />
        </div>
      )}

      {viewMode === 'table' && (
        <div className="overflow-x-auto text-xs">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-amber-500/30 text-amber-300 text-left">
                <th className="py-1.5 pr-2">Catatan</th>
                <th className="py-1.5 pr-2">Status</th>
                <th className="py-1.5 pr-2">Tags</th>
                <th className="py-1.5">Diubah</th>
              </tr>
            </thead>
            <tbody>
              {filteredNotes.map((n) => (
                <tr key={n.displayPath} className="border-b border-amber-500/15 hover:bg-amber-500/10">
                  <td className="py-1.5 pr-2">
                    <button
                      type="button"
                      onClick={() => onOpenNoteFile(n)}
                      className="underline text-left"
                    >
                      {n.file.name}
                    </button>
                  </td>
                  <td className="py-1.5 pr-2">{n.file.props.status}</td>
                  <td className="py-1.5 pr-2">{n.file.props.tags.join(', ') || '-'}</td>
                  <td className="py-1.5 tabular-nums">
                    {formatShortDate(n.file.updatedAt || n.file.createdAt) || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === 'board' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {statuses.map((st) => (
            <div key={st} className="border border-amber-500/25 rounded p-2 space-y-1.5">
              <div className="uppercase font-bold text-amber-300">{st}</div>
              {notesIndex
                .filter((n) => n.file.props.status === st)
                .map((n) => (
                  <button
                    key={n.displayPath}
                    type="button"
                    onClick={() => onOpenNoteFile(n)}
                    className="w-full text-left p-2 rounded border border-amber-500/20 hover:bg-amber-500/10"
                  >
                    <div className="font-semibold">{n.file.name}</div>
                    <div className="text-[10px] opacity-65">{n.displayPath}</div>
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}

      {viewMode === 'graph' && (
        <div className="space-y-3 text-xs">
          <ForceGraphCanvas
            notes={folderNotes}
            edges={graphEdges}
            anchorPath={graphFocus.anchorDisplayPath}
            onSelectNote={onOpenNoteFile}
          />

          {graphFocus.suggestions.length > 0 && anchorName && (
            <div className="rounded border border-amber-500/30 bg-amber-500/5 p-2.5 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                Setelah Materi Ini ({anchorName})
              </div>
              <div className="space-y-1.5">
                {graphFocus.suggestions.map((s) => (
                  <div
                    key={s.targetPath}
                    className="flex items-center justify-between gap-2 rounded border border-amber-500/20 p-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-amber-200 truncate">
                        {s.targetName}{' '}
                        <span className="text-[10px] opacity-70">
                          ({Math.round(s.score * 100)}% • {s.source.toUpperCase()})
                        </span>
                      </div>
                      <div className="text-[11px] opacity-75 truncate">{s.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLinkSuggestion(anchorName, s.targetName)}
                      className="px-2.5 py-1 rounded bg-amber-500 text-black font-semibold shrink-0 hover:bg-amber-400"
                    >
                      Hubungkan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
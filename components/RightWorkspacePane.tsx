'use client';

import React, { useState } from 'react';
import { DryRunPreview, IndexedNote, NoteStatus, RightViewMode, VfsNode, VfsState } from '@/types/aurum';

export function getRelativeTarget(cwd: string[], targetPath: string[]): string {
  if (targetPath.length === 0) return cwd.length === 0 ? '.' : Array(cwd.length).fill('..').join('\\');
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

function TreeNode({
  node,
  path,
  cwd,
  preview,
  onPick,
}: {
  node: VfsNode;
  path: string[];
  cwd: string[];
  preview: DryRunPreview;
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

  const hl = isTarget ? (preview.isDestructive ? 'text-red-400 underline' : 'text-amber-300 underline') : '';

  if (node.type === 'file') {
    return (
      <button
        type="button"
        onClick={() => onPick(nodePath, false)}
        className={`w-full flex items-center justify-between py-0.5 text-left text-xs hover:text-amber-300 ${hl}`}
      >
        <span className="truncate">📄 {node.name}</span>
        <span className="opacity-60 text-[10px]">{node.props.status}</span>
      </button>
    );
  }

  const children = Object.values(node.children);
  return (
    <div className="pl-3 border-l border-amber-500/20">
      <div className="flex items-center gap-1 py-0.5">
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs text-amber-400 w-4">
          {open ? '▾' : '▸'}
        </button>
        <button
          type="button"
          onClick={() => onPick(nodePath, true)}
          className={`text-xs font-medium hover:text-amber-300 flex items-center gap-1.5 ${hl}`}
        >
          <span>📁 {node.name}</span>
          {isCwd && <span className="text-[10px] px-1 rounded border border-amber-400/50 text-amber-300">CWD</span>}
        </button>
      </div>
      {open &&
        children.map((child) => (
          <TreeNode
            key={child.name}
            node={child}
            path={[...path, child.name]}
            cwd={cwd}
            preview={preview}
            onPick={onPick}
          />
        ))}
    </div>
  );
}

export function RightWorkspacePane({
  vfs,
  notesIndex,
  preview,
  viewMode,
  queryFilter,
  onChangeView,
  onPickNode,
  onOpenNoteFile,
}: {
  vfs: VfsState;
  notesIndex: IndexedNote[];
  preview: DryRunPreview;
  viewMode: RightViewMode;
  queryFilter: string;
  onChangeView: (m: RightViewMode) => void;
  onPickNode: (nodePath: string[], isDir: boolean) => void;
  onOpenNoteFile: (n: IndexedNote) => void;
}) {
  const filteredNotes = notesIndex.filter((n) => {
    if (!queryFilter || queryFilter === 'all') return true;
    const [k, v] = queryFilter.toLowerCase().split('=');
    if (k === 'status') return n.file.props.status === v;
    if (k === 'tag') return n.file.props.tags.some((t) => t.toLowerCase() === v?.replace(/^#/, ''));
    return n.file.name.toLowerCase().includes(queryFilter.toLowerCase());
  });

  const statuses: NoteStatus[] = ['inbox', 'doing', 'done'];

  return (
    <aside className="order-1 md:order-2 border border-amber-500/30 rounded p-3 overflow-y-auto h-[44vh] md:h-[75vh] flex flex-col gap-3 scrollbar-thin [scrollbar-color:rgba(245,158,11,0.35)_transparent]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-2">
        <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
          {viewMode === 'tree' && 'POHON FILE LIVE'}
          {viewMode === 'table' && `DATABASE QUERY (${queryFilter || 'all'})`}
          {viewMode === 'board' && 'KANBAN BOARD'}
          {viewMode === 'graph' && 'BACKLINK GRAPH'}
        </span>
        <div className="flex gap-1 text-[11px]">
          {(['tree', 'table', 'board', 'graph'] as RightViewMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeView(m)}
              className={`px-2 py-0.5 rounded border uppercase ${
                viewMode === m ? 'bg-amber-500 text-black border-amber-500 font-bold' : 'border-amber-500/30'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'tree' && (
        <TreeNode node={vfs.root} path={['C:']} cwd={vfs.cwd} preview={preview} onPick={onPickNode} />
      )}

      {viewMode === 'table' && (
        <div className="overflow-x-auto text-xs">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-amber-500/30 text-amber-300 text-left">
                <th className="py-1.5 pr-2">Catatan</th>
                <th className="py-1.5 pr-2">Status</th>
                <th className="py-1.5 pr-2">Tags</th>
                <th className="py-1.5">Due</th>
              </tr>
            </thead>
            <tbody>
              {filteredNotes.map((n) => (
                <tr key={n.displayPath} className="border-b border-amber-500/15 hover:bg-amber-500/10">
                  <td className="py-1.5 pr-2">
                    <button type="button" onClick={() => onOpenNoteFile(n)} className="underline text-left">
                      {n.file.name}
                    </button>
                  </td>
                  <td className="py-1.5 pr-2">{n.file.props.status}</td>
                  <td className="py-1.5 pr-2">{n.file.props.tags.join(', ') || '-'}</td>
                  <td className="py-1.5">{n.file.props.due || '-'}</td>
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
        <div className="space-y-2 text-xs">
          {notesIndex.map((n) => (
            <div key={n.displayPath} className="border border-amber-500/25 rounded p-2.5 space-y-1">
              <button
                type="button"
                onClick={() => onOpenNoteFile(n)}
                className="font-bold text-amber-300 underline"
              >
                {n.file.name}
              </button>
              <div className="opacity-75">
                Links: {n.outgoingLinks.length ? n.outgoingLinks.map((l) => `[[${l}]]`).join(', ') : '-'}
              </div>
              <div className="opacity-75">
                Backlinks: {n.backlinks.length ? n.backlinks.join(', ') : '-'}
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
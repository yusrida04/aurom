'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DryRunPreview, IndexedNote, VfsFile, VfsState } from '@/types/aurum';
import { COMMANDS, formatPrompt, getDirByPath } from '@/lib/vaultEngine';

interface TerminalPaneProps {
  vfs: VfsState;
  notesIndex: IndexedNote[];
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  history: string[];
  preview: DryRunPreview;
  openedFile: VfsFile | null;
  onCloseFile: () => void;
  onOpenWikiNote: (name: string) => void;
  onRunCommand: (raw: string) => void;
  onUploadImage: (file: File) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

const CHIPS = [
  'QUERY status=doing',
  'VIEW board',
  'GRAPH',
  'TODAY',
  'CAPTURE "Ide riset" skripsi',
  'UNDO',
];

export function TerminalPane({
  vfs,
  notesIndex,
  input,
  setInput,
  history,
  preview,
  openedFile,
  onCloseFile,
  onOpenWikiNote,
  onRunCommand,
  onUploadImage,
  inputRef,
}: TerminalPaneProps) {
  const [cmdHist, setCmdHist] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [history, openedFile]);

  const completions = useMemo(() => {
    const endsSpace = /\s$/.test(input);
    const trimmed = input.trimStart();
    if (!trimmed) return [];
    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (parts.length === 1 && !endsSpace) {
      return COMMANDS.filter((c) => c.startsWith(cmd) && c !== cmd).map((c) => c.toUpperCase());
    }
    if (['help', 'cls', 'undo', 'dir', 'ls', 'today', 'find', 'graph', 'capture'].includes(cmd)) return [];
    if (cmd === 'view') return ['TREE', 'TABLE', 'BOARD', 'GRAPH'];

    const prefix = endsSpace ? '' : parts[parts.length - 1].toLowerCase();
    const curr = getDirByPath(vfs.root, vfs.cwd);
    if (!curr) return [];
    return Object.keys(curr.children).filter(
      (n) => n.toLowerCase().startsWith(prefix) && n.toLowerCase() !== prefix
    );
  }, [input, vfs]);

  const activeIndexed = useMemo(
    () => (openedFile ? notesIndex.find((n) => n.file.name === openedFile.name) : undefined),
    [openedFile, notesIndex]
  );

  function renderContentWithLinks(text: string) {
    const parts = text.split(/(\[\[[^\]]+\]\])/g);
    return parts.map((part, idx) => {
      const m = part.match(/^\[\[([^\]]+)\]\]$/);
      if (!m) return <React.Fragment key={idx}>{part}</React.Fragment>;
      const target = m[1];
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onOpenWikiNote(target)}
          className="underline text-amber-300 hover:text-amber-200 mx-0.5"
        >
          [[{target}]]
        </button>
      );
    });
  }

  return (
    <section className="order-2 md:order-1 border border-amber-500/30 rounded p-3 flex flex-col gap-2.5 h-[75vh]">
      <div className="flex-1 overflow-y-auto space-y-2 text-sm pr-1 scrollbar-thin [scrollbar-color:rgba(245,158,11,0.35)_transparent]">
        {history.slice(-120).map((line, i) => (
          <div key={i} className="whitespace-pre-wrap wrap-break-word leading-relaxed">
            {line}
          </div>
        ))}

        {openedFile && (
          <div className="my-2 rounded border border-amber-400/50 bg-amber-500/5 p-3 space-y-2.5">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-amber-400 text-sm">📄 {openedFile.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  {openedFile.props.status}
                </span>
                {openedFile.props.tags.map((t) => (
                  <span key={t} className="opacity-75">#{t}</span>
                ))}
                {openedFile.props.due && <span className="opacity-65">due:{openedFile.props.due}</span>}
              </div>
              <button
                type="button"
                onClick={onCloseFile}
                className="text-xs px-2 py-0.5 rounded border border-amber-500/30"
              >
                Tutup
              </button>
            </div>

            <div className="text-xs whitespace-pre-wrap leading-relaxed">
              {renderContentWithLinks(openedFile.content)}
            </div>

            {activeIndexed && activeIndexed.backlinks.length > 0 && (
              <div className="text-xs border-t border-amber-500/20 pt-1.5 flex flex-wrap gap-1.5 items-center">
                <span className="opacity-70">Linked mentions:</span>
                {activeIndexed.backlinks.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => onOpenWikiNote(b)}
                    className="px-1.5 py-0.5 rounded border border-amber-500/35 text-amber-300"
                  >
                    {b}
                  </button>
                ))}
              </div>
            )}

            {openedFile.attachments.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {openedFile.attachments.map((att) => (
                  <div key={att.id} className="rounded border border-amber-500/25 p-2 text-xs space-y-1">
                    <div className="opacity-65 text-[10px]">{att.type.toUpperCase()} • {att.addedAt}</div>
                    {att.type === 'image' && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={att.url} alt={att.title} className="w-full h-28 object-cover rounded" />
                    )}
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-amber-300 underline truncate"
                    >
                      {att.title}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {completions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-xs border-t border-amber-500/20 pt-1.5">
          <span className="opacity-60">Tab:</span>
          {completions.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setInput(`${c} `);
                inputRef.current?.focus();
              }}
              className="px-2 py-0.5 rounded border border-amber-500/35 hover:bg-amber-500/15"
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {input.trim() && (
        <div className="text-xs border-t border-amber-500/20 pt-1.5 flex items-center justify-between gap-2">
          <span className={preview.isDestructive ? 'text-red-400' : 'text-amber-300'}>
            Pratinjau: {preview.summary}
          </span>
          {preview.suggestion && (
            <button
              type="button"
              onClick={() => {
                setInput(`${preview.suggestion!.toUpperCase()} `);
                inputRef.current?.focus();
              }}
              className="underline text-amber-400 shrink-0"
            >
              {preview.suggestion.toUpperCase()}?
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = input.trim();
          if (!t) return;
          setCmdHist((p) => [...p, t]);
          setHistIdx(-1);
          onRunCommand(t);
        }}
        className="flex items-center gap-2 border-t border-amber-500/20 pt-2"
      >
        <span className="text-xs text-amber-400 shrink-0">{formatPrompt(vfs.cwd)}</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab' && completions.length > 0) {
              e.preventDefault();
              const parts = input.trimStart().split(/\s+/);
              if (parts.length === 1 && !/\s$/.test(input)) setInput(`${completions[0]} `);
              else {
                parts[parts.length - 1] = completions[0];
                setInput(parts.join(' '));
              }
            } else if (e.key === 'ArrowUp' && cmdHist.length > 0) {
              e.preventDefault();
              const next = histIdx === -1 ? cmdHist.length - 1 : Math.max(0, histIdx - 1);
              setHistIdx(next);
              setInput(cmdHist[next]);
            } else if (e.key === 'ArrowDown' && histIdx !== -1) {
              e.preventDefault();
              const next = histIdx + 1;
              if (next >= cmdHist.length) {
                setHistIdx(-1);
                setInput('');
              } else {
                setHistIdx(next);
                setInput(cmdHist[next]);
              }
            }
          }}
          placeholder="Ketik QUERY, VIEW board, PROP, CAPTURE, atau HELP..."
          className="w-full bg-transparent outline-none text-sm"
          autoComplete="off"
          spellCheck={false}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadImage(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="text-xs px-2 py-1 rounded border border-amber-500/35 hover:bg-amber-500/15 shrink-0"
        >
          + Foto
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5 border-t border-amber-500/20 pt-2 text-[11px]">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onRunCommand(c)}
            className="px-2 py-0.5 rounded border border-amber-500/30 hover:bg-amber-500/15"
          >
            {c}
          </button>
        ))}
      </div>
    </section>
  );
}
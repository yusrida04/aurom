'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RightViewMode, UserSession, VfsFile, VfsState } from '@/types/aurum';
import {
  createInitialVault,
  loadUser,
  loadVault,
  nowTs,
  saveUser,
  saveVault,
  todayName,
} from '@/lib/storage';
import {
  cloneVault,
  executeCommand,
  formatPrompt,
  getDirByPath,
  indexVaultNotes,
  parsePreview,
} from '@/lib/vaultEngine';
import { Navbar } from '@/components/Navbar';
import { LandingView } from '@/components/LandingView';
import { AuthModal } from '@/components/AuthModal';
import { TerminalPane } from '@/components/TerminalPane';
import { getRelativeTarget, RightWorkspacePane } from '@/components/RightWorkspacePane';

export default function Page() {
  const [vfs, setVfs] = useState<VfsState>(() => createInitialVault());
  const [undoStack, setUndoStack] = useState<VfsState[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([
    'AURUM-OS Vault siap. Coba: QUERY status=doing, VIEW board, GRAPH, PROP graf.md status=done',
  ]);
  const [openedFile, setOpenedFile] = useState<VfsFile | null>(null);
  const [viewMode, setViewMode] = useState<RightViewMode>('tree');
  const [queryFilter, setQueryFilter] = useState('all');
  const [dark, setDark] = useState(true);
  const [user, setUser] = useState<UserSession | null>(null);
  const [inVault, setInVault] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const savedVault = loadVault();
    const savedUser = loadUser();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVfs(savedVault);
    setUser(savedUser);
    if (savedUser) {
      setInVault(true);
    }
  }, []);

  useEffect(() => {
    saveVault(vfs);
  }, [vfs]);

  const preview = useMemo(() => parsePreview(input, vfs.cwd), [input, vfs.cwd]);
  const notesIndex = useMemo(() => indexVaultNotes(vfs.root), [vfs.root]);

  function runCommand(raw: string) {
    const line = `${formatPrompt(vfs.cwd)} ${raw}`;
    if (raw.trim().toLowerCase() === 'undo') {
      if (!undoStack.length) {
        setHistory((p) => [...p, line, 'Undo stack kosong.']);
      } else {
        const prev = undoStack[undoStack.length - 1];
        setUndoStack((s) => s.slice(0, -1));
        setVfs(prev);
        setOpenedFile(null);
        setHistory((p) => [...p, line, 'UNDO berhasil.']);
      }
      setInput('');
      return;
    }

    const res = executeCommand(vfs, raw);
    if (res.clearScreen) {
      setHistory([]);
      setInput('');
      return;
    }
    if (res.mutated) setUndoStack((s) => [...s, cloneVault(vfs)]);
    setVfs(res.nextState);
    if (res.openedFile) setOpenedFile(res.openedFile);
    if (res.viewMode) setViewMode(res.viewMode);
    if (res.queryFilter !== undefined) setQueryFilter(res.queryFilter);
    if (res.requestUploadFor) setPendingUpload(res.requestUploadFor);
    setHistory((p) => [...p, line, res.output]);
    setInput('');
  }

  function handleUploadImage(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      const target = pendingUpload || todayName();
      const ts = nowTs();
      const next = cloneVault(vfs);
      const curr = getDirByPath(next.root, next.cwd);
      if (!curr) return;

      let note = curr.children[target];
      if (!note) {
        note = {
          type: 'file',
          name: target,
          content: `Lampiran ${file.name}`,
          createdAt: ts,
          updatedAt: ts,
          props: { status: 'inbox', tags: ['media'] },
          attachments: [],
        };
        curr.children[target] = note;
      }
      if (note.type === 'file') {
        note.attachments.push({
          id: `img-${Date.now()}`,
          type: 'image',
          title: file.name,
          url,
          addedAt: ts,
        });
        note.updatedAt = ts;
        setUndoStack((s) => [...s, cloneVault(vfs)]);
        setVfs(next);
        setOpenedFile(note);
        setPendingUpload(null);
        setHistory((p) => [...p, `[IMG] ${file.name} -> ${target}`]);
      }
    };
    reader.readAsDataURL(file);
  }

  function enterGuestDemo() {
    const guest: UserSession = { name: 'GUEST', email: 'local@device', mode: 'guest' };
    setUser(guest);
    saveUser(guest);
    setInVault(true);
    setHistory((p) => [...p, '[AUTH] Masuk sebagai GUEST (Lokal / Demo).']);
  }

  return (
    <div
      className={
        dark
          ? 'min-h-screen bg-black text-zinc-100 font-mono'
          : 'min-h-screen bg-amber-50/40 text-zinc-900 font-mono'
      }
    >
      <Navbar
        dark={dark}
        onToggleDark={() => setDark((d) => !d)}
        user={user}
        undoCount={undoStack.length}
        inVault={inVault}
        onGoLanding={() => setInVault(false)}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={() => {
          setUser(null);
          saveUser(null);
          setInVault(false);
        }}
      />

      {!inVault ? (
        <LandingView
          onOpenRegister={() => setAuthOpen(true)}
          onEnterGuestDemo={enterGuestDemo}
        />
      ) : (
        <div className="max-w-7xl mx-auto px-4 pt-3">
          <div className="flex items-center justify-between gap-2 pb-2 text-xs">
            <button
              type="button"
              onClick={() => setInVault(false)}
              className="px-2.5 py-1 rounded border border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
            >
              ← Landing Page
            </button>
            <span className="opacity-65">
              {user ? `${user.name} (${user.mode})` : 'Mode Lokal'}
            </span>
          </div>

          <main className="pb-6 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <TerminalPane
              vfs={vfs}
              notesIndex={notesIndex}
              input={input}
              setInput={setInput}
              history={history}
              preview={preview}
              openedFile={openedFile}
              onCloseFile={() => setOpenedFile(null)}
              onOpenWikiNote={(name) => {
                const hit = notesIndex.find(
                  (n) =>
                    n.file.name.toLowerCase() === name.toLowerCase() ||
                    n.file.name.replace(/\.md$/i, '').toLowerCase() === name.toLowerCase()
                );
                if (hit) setOpenedFile(hit.file);
              }}
              onRunCommand={runCommand}
              onUploadImage={handleUploadImage}
              inputRef={inputRef}
            />

            <RightWorkspacePane
              vfs={vfs}
              notesIndex={notesIndex}
              preview={preview}
              viewMode={viewMode}
              queryFilter={queryFilter}
              onChangeView={setViewMode}
              onPickNode={(nodePath, isDir) => {
                const rel = getRelativeTarget(vfs.cwd, nodePath);
                if (isDir) {
                  setInput(`CD ${rel}`);
                  inputRef.current?.focus();
                } else {
                  runCommand(`TYPE ${rel}`);
                }
              }}
              onOpenNoteFile={(n) => setOpenedFile(n.file)}
            />
          </main>
        </div>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(s) => {
          setUser(s);
          saveUser(s);
          setInVault(true);
          setHistory((p) => [...p, `[AUTH] ${s.name} (${s.mode})`]);
        }}
      />
    </div>
  );
}
import {
  DryRunPreview,
  IndexedNote,
  NoteStatus,
  RightViewMode,
  VfsDir,
  VfsFile,
  VfsNode,
  VfsState,
} from '@/types/aurum';
import { nowTs, todayName } from './storage';

export const COMMANDS = [
  'dir',
  'ls',
  'cd',
  'mkdir',
  'capture',
  'note',
  'edit',
  'write',
  'today',
  'table',
  'type',
  'prop',
  'query',
  'view',
  'graph',
  'next',
  'linkto',
  'img',
  'vid',
  'link',
  'find',
  'del',
  'rmdir',
  'undo',
  'cls',
  'help',
] as const;

export type CommandName = (typeof COMMANDS)[number];

export const CMD_DOCS: Record<string, string> = {
  DIR: 'Daftar isi folder & tanggal (alias: LS).',
  CD: 'Pindah folder (CD Kuliah, CD ..).',
  MKDIR: 'Buat folder baru.',
  CAPTURE: 'Simpan ide kilat ke Vault\\Inbox (CAPTURE "isi" tag1,tag2).',
  NOTE: 'Buat/timpa catatan (NOTE catatan.md "isi").',
  EDIT: 'Edit/ganti isi catatan yang sudah ada (EDIT catatan.md "isi baru").',
  WRITE: 'Tambah baris ke catatan (WRITE catatan.md "baris").',
  TODAY: 'Buka/buat Daily Note hari ini (TODAY "isi" untuk langsung nambah).',
  TABLE: 'Sisipkan tabel Markdown (TABLE catatan.md Kolom1,Kolom2; Isi1,Isi2).',
  TYPE: 'Buka catatan, properti, backlink, & media.',
  PROP: 'Atur properti Notion (PROP a.md status=done tag=x,y due=2026-12-25).',
  QUERY: 'Filter catatan (QUERY status=doing | QUERY tag=skripsi | QUERY all).',
  VIEW: 'Ganti panel kanan: VIEW tree | table | board | graph.',
  GRAPH: 'Lihat catatan mana aja yang saling nyambung.',
  NEXT: 'Rekomendasi materi berikutnya berbasis AI/lokal (NEXT a.md).',
  LINKTO: 'Hubungkan catatan asal ke tujuan (LINKTO a.md b.md).',
  IMG: 'Lampiran gambar (IMG a.md https://... atau kosong untuk upload).',
  VID: 'Lampiran video (VID a.md https://...).',
  LINK: 'Lampiran bookmark (LINK a.md https://...).',
  FIND: 'Cari teks di seluruh vault.',
  DEL: 'Hapus file (bisa UNDO).',
  'RMDIR /S': 'Hapus folder beserta isinya (wajib /S).',
  UNDO: 'Batalkan perubahan terakhir.',
  CLS: 'Bersihkan log terminal.',
  HELP: 'Daftar perintah.',
};

export function toTable(input: string): { markdown: string; cols: number; rows: number } | null {
  const parsed = input
    .split(';')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split(',').map((c) => c.trim()));

  if (parsed.length === 0 || parsed[0].length === 0) return null;

  const [head, ...body] = parsed;
  const colCount = head.length;
  const normalized = [head, ...body.map((r) => head.map((_, i) => r[i] ?? ''))];
  const width = head.map((_, i) => Math.max(3, ...normalized.map((r) => r[i].length)));

  const line = (r: string[]) => `| ${width.map((w, i) => (r[i] ?? '').padEnd(w)).join(' | ')} |`;
  const divider = `|${width.map((w) => '-'.repeat(w + 2)).join('|')}|`;

  return {
    markdown: [line(head), divider, ...normalized.slice(1).map(line)].join('\n'),
    cols: colCount,
    rows: body.length,
  };
}

export function formatPrompt(cwd: string[]): string {
  return cwd.length === 0 ? 'C:\\>' : `C:\\${cwd.join('\\')}>`;
}

export function cloneVault(state: VfsState): VfsState {
  return JSON.parse(JSON.stringify(state)) as VfsState;
}

export function getDirByPath(root: VfsDir, path: string[]): VfsDir | null {
  let curr: VfsNode = root;
  for (const seg of path) {
    if (curr.type !== 'dir') return null;
    const hit: VfsNode | undefined = Object.values(curr.children).find(
      (c) => c.type === 'dir' && c.name.toLowerCase() === seg.toLowerCase()
    );
    if (!hit || hit.type !== 'dir') return null;
    curr = hit;
  }
  return curr;
}

function findChildKeyInsensitive(dir: VfsDir, name: string): string | undefined {
  return Object.keys(dir.children).find((k) => k.toLowerCase() === name.toLowerCase());
}

function findChildInsensitive(dir: VfsDir, name: string): VfsNode | undefined {
  const key = findChildKeyInsensitive(dir, name);
  return key ? dir.children[key] : undefined;
}

export function resolvePath(cwd: string[], target?: string): string[] {
  if (!target || target === '.') return [...cwd];
  const base = target.startsWith('\\') || target.toLowerCase().startsWith('c:') ? [] : [...cwd];
  const parts = target.replace(/^c:\\?/i, '').split(/[\\/]+/).filter(Boolean);
  for (const p of parts) {
    if (p === '..') base.pop();
    else if (p !== '.') base.push(p);
  }
  return base;
}

export function extractWikiLinks(content: string): string[] {
  const matches = [...content.matchAll(/\[\[([^\]]+)\]\]/g)];
  return [...new Set(matches.map((m) => m[1].trim().toLowerCase()))];
}

export function indexVaultNotes(root: VfsDir): IndexedNote[] {
  const raw: { path: string[]; displayPath: string; file: VfsFile; outgoing: string[] }[] = [];

  function walk(dir: VfsDir, pathArr: string[]) {
    for (const child of Object.values(dir.children)) {
      if (child.type === 'dir') {
        walk(child, [...pathArr, child.name]);
      } else {
        const nextPath = [...pathArr, child.name];
        raw.push({
          path: nextPath,
          displayPath: nextPath.join('\\'),
          file: child,
          outgoing: extractWikiLinks(child.content),
        });
      }
    }
  }
  walk(root, []);

  return raw.map((item) => {
    const selfKeys = [
      item.file.name.toLowerCase(),
      item.file.name.replace(/\.md$/i, '').toLowerCase(),
    ];
    const backlinks = raw
      .filter(
        (other) =>
          other.displayPath !== item.displayPath &&
          other.outgoing.some((target) => selfKeys.includes(target.replace(/\.md$/i, '')))
      )
      .map((other) => other.file.name);

    return {
      path: item.path,
      displayPath: item.displayPath,
      file: item.file,
      outgoingLinks: item.outgoing,
      backlinks,
    };
  });
}

function tokenize(input: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function isCommandName(value: string): value is CommandName {
  return (COMMANDS as readonly string[]).includes(value);
}

export function parsePreview(rawInput: string, cwd: string[], root?: VfsDir): DryRunPreview {
  const trimmed = rawInput.trim();
  if (!trimmed) return { valid: false, args: [], hasSlashS: false, summary: '' };

  const tokens = tokenize(trimmed);
  const rawCmd = tokens[0].toLowerCase();
  const hasSlashS = tokens.slice(1).some((t) => t.toLowerCase() === '/s');
  const args = tokens.slice(1).filter((t) => t.toLowerCase() !== '/s');
  const normalized = rawCmd === 'ls' ? 'dir' : rawCmd;

  if (!isCommandName(normalized)) {
    let suggestion: CommandName | undefined = COMMANDS.find((c) => c.startsWith(rawCmd));
    if (!suggestion) {
      let best: { c: CommandName; d: number } | null = null;
      for (const c of COMMANDS) {
        const d = levenshtein(rawCmd, c);
        if (!best || d < best.d) best = { c, d };
      }
      if (best && best.d <= 2) suggestion = best.c;
    }
    return {
      valid: false,
      args,
      hasSlashS,
      suggestion,
      summary: suggestion
        ? `'${rawCmd}' tidak ada. Maksudmu "${suggestion.toUpperCase()}"?`
        : `'${rawCmd}' is not recognized as an internal or external command.`,
    };
  }

  const cmd: CommandName = normalized;
  const targetPath = args[0] ? resolvePath(cwd, args[0]) : undefined;
  const currDir = root ? getDirByPath(root, cwd) : null;

  if (cmd === 'cd' && args[0]) {
    const dest = root ? getDirByPath(root, resolvePath(cwd, args[0])) : null;
    if (root && !dest) {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        summary: `Folder "${args[0]}" tidak ada.`,
      };
    }
  }

  if (cmd === 'type' && args[0] && currDir && root) {
    const resolved = resolvePath(cwd, args[0]);
    const fname = resolved[resolved.length - 1];
    const parent = getDirByPath(root, resolved.slice(0, -1));
    const node = fname && parent ? findChildInsensitive(parent, fname) : undefined;
    if (!node || node.type !== 'file') {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        summary: `File "${args[0]}" tidak ada.`,
      };
    }
  }

  if (cmd === 'edit' && args[0] && currDir) {
    const node = findChildInsensitive(currDir, args[0]);
    if (node?.type === 'dir') {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        summary: `"${node.name}" adalah folder.`,
      };
    }
    return {
      valid: true,
      cmd,
      args,
      hasSlashS,
      targetPath,
      summary: args.slice(1).length
        ? `Ganti isi "${args[0]}" (bisa UNDO).`
        : `Buka "${args[0]}" di panel editor.`,
    };
  }

  if (cmd === 'del') {
    const node = args[0] && currDir ? findChildInsensitive(currDir, args[0]) : undefined;
    if (currDir && args[0] && !node) {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        isDestructive: true,
        summary: `File "${args[0]}" tidak ada.`,
      };
    }
    if (node?.type === 'dir') {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        isDestructive: true,
        summary: `"${node.name}" adalah folder. Pakai RMDIR /S ${node.name}.`,
      };
    }
    return {
      valid: true,
      cmd,
      args,
      hasSlashS,
      targetPath,
      isDestructive: true,
      summary: `Hapus file "${args[0] ?? '...'}" (bisa UNDO).`,
    };
  }

  if (cmd === 'rmdir') {
    const node = args[0] && currDir ? findChildInsensitive(currDir, args[0]) : undefined;
    if (currDir && args[0] && !node) {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        isDestructive: true,
        summary: `Folder "${args[0]}" tidak ada.`,
      };
    }
    if (node?.type === 'file') {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        isDestructive: true,
        summary: `"${node.name}" adalah file. Pakai DEL ${node.name}.`,
      };
    }
    return {
      valid: true,
      cmd,
      args,
      hasSlashS,
      targetPath,
      isDestructive: true,
      summary: hasSlashS
        ? `Hapus folder "${args[0] ?? '...'}" beserta isinya (/S).`
        : 'DIBLOKIR: butuh /S untuk menghapus folder.',
    };
  }

  if ((cmd === 'prop' || cmd === 'next') && args[0] && currDir) {
    const node = findChildInsensitive(currDir, args[0]);
    if (!node || node.type !== 'file') {
      return {
        valid: false,
        cmd,
        args,
        hasSlashS,
        targetPath,
        summary: `File "${args[0]}" tidak ada.`,
      };
    }
  }

  if (cmd === 'table') {
    const rawSpec = args.slice(1).join(' ');
    const built = rawSpec ? toTable(rawSpec) : null;
    return {
      valid: true,
      cmd,
      args,
      hasSlashS,
      targetPath,
      summary: built
        ? `Pratinjau tabel (${built.cols} kolom × ${built.rows} baris):\n${built.markdown}`
        : 'TABLE <file.md> Kolom1,Kolom2; Baris1A,Baris1B',
    };
  }

  return {
    valid: true,
    cmd,
    args,
    hasSlashS,
    targetPath,
    summary: `${cmd.toUpperCase()}: ${CMD_DOCS[cmd.toUpperCase()] ?? 'Siap dijalankan.'}`,
  };
}

export interface ExecResult {
  nextState: VfsState;
  output: string;
  mutated: boolean;
  openedFile?: VfsFile;
  clearScreen?: boolean;
  viewMode?: RightViewMode;
  queryFilter?: string;
  requestUploadFor?: string;
}

export function executeCommand(state: VfsState, rawInput: string): ExecResult {
  const preview = parsePreview(rawInput, state.cwd, state.root);
  if (!preview.valid || !preview.cmd) {
    return { nextState: state, output: preview.summary || 'Kosong.', mutated: false };
  }

  const next = cloneVault(state);
  const currDir = getDirByPath(next.root, next.cwd);
  if (!currDir) {
    return { nextState: state, output: 'The system cannot find the path specified.', mutated: false };
  }

  const { cmd, args, hasSlashS } = preview;
  const ts = nowTs();

  if (cmd === 'cls') return { nextState: state, output: '', mutated: false, clearScreen: true };

  if (cmd === 'help') {
    return {
      nextState: state,
      output: Object.entries(CMD_DOCS)
        .map(([k, v]) => `${k.padEnd(11)} ${v}`)
        .join('\n'),
      mutated: false,
    };
  }

  if (cmd === 'view') {
    const mode = (args[0]?.toLowerCase() || 'tree') as RightViewMode;
    if (!['tree', 'table', 'board', 'graph'].includes(mode)) {
      return { nextState: state, output: 'Gunakan: VIEW tree | table | board | graph', mutated: false };
    }
    return {
      nextState: state,
      output: `Panel kanan diubah ke mode: ${mode.toUpperCase()}.`,
      mutated: false,
      viewMode: mode,
    };
  }

  if (cmd === 'graph') {
    const notes = indexVaultNotes(next.root);
    const lines = notes.map((n) => {
      const out = n.outgoingLinks.length ? `-> [${n.outgoingLinks.join(', ')}]` : '-> (no links)';
      const back = n.backlinks.length ? `<- (${n.backlinks.join(', ')})` : '';
      return `${n.file.name} ${out} ${back}`.trim();
    });
    return {
      nextState: state,
      output: lines.length ? lines.join('\n') : 'Belum ada catatan.',
      mutated: false,
      viewMode: 'graph',
    };
  }

  if (cmd === 'next') {
    const anchorName = args[0];
    if (!anchorName) {
      return { nextState: state, output: 'Gunakan: NEXT <nama_file.md>', mutated: false };
    }
    const anchor = findChildInsensitive(currDir, anchorName);
    if (!anchor || anchor.type !== 'file') {
      return { nextState: state, output: 'The system cannot find the file specified.', mutated: false };
    }
    return {
      nextState: state,
      output: `Mencari rekomendasi setelah "${anchor.name}"...`,
      mutated: false,
      viewMode: 'graph',
    };
  }

  if (cmd === 'linkto') {
    const srcName = args[0];
    const dstName = args[1];
    if (!srcName || !dstName) {
      return {
        nextState: state,
        output: 'Gunakan: LINKTO <asal.md> <tujuan.md>',
        mutated: false,
      };
    }

    const srcNode = findChildInsensitive(currDir, srcName);
    if (!srcNode || srcNode.type !== 'file') {
      return { nextState: state, output: 'The system cannot find the file specified.', mutated: false };
    }

    const cleanTarget = dstName.split(/[\\/]/).pop() || dstName;
    const wikiToken = `[[${cleanTarget}]]`;
    if (srcNode.content.toLowerCase().includes(wikiToken.toLowerCase())) {
      return {
        nextState: state,
        output: `"${srcNode.name}" sudah menautkan ${wikiToken}.`,
        mutated: false,
        openedFile: srcNode,
      };
    }

    srcNode.content = `${srcNode.content}\nTerhubung ke: ${wikiToken}`.trim();
    srcNode.updatedAt = ts;
    return {
      nextState: next,
      output: `Relasi ${srcNode.name} -> ${wikiToken} ditambahkan [${ts}] (bisa UNDO).`,
      mutated: true,
      openedFile: srcNode,
    };
  }

  if (cmd === 'query') {
    const expr = args.join(' ').trim() || 'all';
    const notes = indexVaultNotes(next.root);
    const filtered = notes.filter((n) => {
      if (expr === 'all') return true;
      const [k, v] = expr.toLowerCase().split('=');
      if (k === 'status') return n.file.props.status === v;
      if (k === 'tag') return n.file.props.tags.some((t) => t.toLowerCase() === v?.replace(/^#/, ''));
      return n.file.content.toLowerCase().includes(expr.toLowerCase());
    });
    const out = filtered.length
      ? filtered
          .map((n) => `[${n.file.props.status}] ${n.displayPath} #${n.file.props.tags.join(',#')}`)
          .join('\n')
      : `Tidak ada catatan untuk query "${expr}".`;
    return {
      nextState: state,
      output: out,
      mutated: false,
      queryFilter: expr,
      viewMode: 'table',
    };
  }

  if (cmd === 'prop') {
    const fname = args[0];
    if (!fname) {
      return {
        nextState: state,
        output: 'Gunakan: PROP <file> status=done tag=a,b due=2026-12-25',
        mutated: false,
      };
    }
    const node = findChildInsensitive(currDir, fname);
    if (!node || node.type !== 'file') {
      return { nextState: state, output: 'The system cannot find the file specified.', mutated: false };
    }

    for (const pair of args.slice(1)) {
      const [k, v] = pair.split('=');
      if (!k || v === undefined) continue;
      if (k === 'status' && ['inbox', 'doing', 'done'].includes(v)) {
        node.props.status = v as NoteStatus;
      }
      if (k === 'tag') {
        node.props.tags = v
          .split(',')
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean);
      }
      if (k === 'due') node.props.due = v;
    }
    node.updatedAt = ts;
    return {
      nextState: next,
      output: `Properti "${node.name}" diperbarui [${ts}].`,
      mutated: true,
      openedFile: node,
    };
  }

  if (cmd === 'capture') {
    const text = args[0];
    if (!text) return { nextState: state, output: 'Gunakan: CAPTURE "isi ide" tag1,tag2', mutated: false };
    const inbox = (next.root.children.Vault as VfsDir | undefined)?.children.Inbox as VfsDir | undefined;
    const targetDir = inbox ?? currDir;
    const slug = `cap-${Date.now().toString().slice(-5)}.md`;
    const tags = args[1]
      ? args[1]
          .split(',')
          .map((t) => t.replace(/^#/, '').trim())
          .filter(Boolean)
      : ['inbox'];
    const file: VfsFile = {
      type: 'file',
      name: slug,
      content: text,
      createdAt: ts,
      updatedAt: ts,
      props: { status: 'inbox', tags },
      attachments: [],
    };
    targetDir.children[slug] = file;
    return {
      nextState: next,
      output: `Tersimpan di Inbox/${slug} [${ts}].`,
      mutated: true,
      openedFile: file,
    };
  }

  if (cmd === 'today') {
    const fname = todayName();
    const noteText = args.join(' ').trim();
    const existing = findChildInsensitive(currDir, fname);

    if (existing && existing.type === 'file') {
      if (!noteText) {
        return {
          nextState: state,
          output: `Membuka ${existing.name}.`,
          mutated: false,
          openedFile: existing,
        };
      }
      existing.content = `${existing.content}\n- ${noteText}`.trim();
      existing.updatedAt = ts;
      return {
        nextState: next,
        output: `Ditambahkan ke ${existing.name}.`,
        mutated: true,
        openedFile: existing,
      };
    }

    const file: VfsFile = {
      type: 'file',
      name: fname,
      content: noteText ? `# Daily Note ${fname}\n- ${noteText}` : `# Daily Note ${fname}\n- `,
      createdAt: ts,
      updatedAt: ts,
      props: { status: 'doing', tags: ['daily'] },
      attachments: [],
    };
    currDir.children[fname] = file;
    return {
      nextState: next,
      output: noteText ? `Daily Note ${fname} dibuat & diisi.` : `Daily Note ${fname} dibuat.`,
      mutated: true,
      openedFile: file,
    };
  }

  if (cmd === 'edit') {
    const fname = args[0];
    if (!fname) {
      return { nextState: state, output: 'Gunakan: EDIT <file.md> ["isi baru"]', mutated: false };
    }
    const existing = findChildInsensitive(currDir, fname);
    if (existing && existing.type === 'dir') {
      return { nextState: state, output: `"${existing.name}" adalah folder.`, mutated: false };
    }

    const hasText = args.length > 1;
    const text = args.slice(1).join(' ');

    if (existing && existing.type === 'file') {
      if (!hasText) {
        return {
          nextState: state,
          output: `Membuka ${existing.name} di editor.`,
          mutated: false,
          openedFile: existing,
        };
      }
      existing.content = text;
      existing.updatedAt = ts;
      return {
        nextState: next,
        output: `Isi "${existing.name}" diganti (bisa UNDO).`,
        mutated: true,
        openedFile: existing,
      };
    }

    const file: VfsFile = {
      type: 'file',
      name: fname,
      content: text || '(Kosong)',
      createdAt: ts,
      updatedAt: ts,
      props: { status: 'inbox', tags: [] },
      attachments: [],
    };
    currDir.children[fname] = file;
    return {
      nextState: next,
      output: `Catatan "${fname}" dibuat.`,
      mutated: true,
      openedFile: file,
    };
  }

  if (cmd === 'table') {
    const fname = args[0];
    const rawSpec = args.slice(1).join(' ').trim();
    if (!fname || !rawSpec) {
      return {
        nextState: state,
        output: 'Gunakan: TABLE <file.md> Kolom1,Kolom2; Isi1,Isi2',
        mutated: false,
      };
    }

    const built = toTable(rawSpec);
    if (!built) {
      return { nextState: state, output: 'Format tabel tidak valid.', mutated: false };
    }

    let target = findChildInsensitive(currDir, fname);
    if (!target) {
      target = {
        type: 'file',
        name: fname,
        content: built.markdown,
        createdAt: ts,
        updatedAt: ts,
        props: { status: 'inbox', tags: [] },
        attachments: [],
      };
      currDir.children[fname] = target;
      return {
        nextState: next,
        output: `Catatan "${fname}" dibuat dengan tabel ${built.cols} kolom × ${built.rows} baris.`,
        mutated: true,
        openedFile: target,
      };
    }

    if (target.type !== 'file') {
      return { nextState: state, output: `"${target.name}" adalah folder.`, mutated: false };
    }

    target.content = `${target.content}\n\n${built.markdown}`.trim();
    target.updatedAt = ts;
    return {
      nextState: next,
      output: `✓ Tabel ${built.cols} kolom × ${built.rows} baris ditambahkan ke ${target.name}`,
      mutated: true,
      openedFile: target,
    };
  }

  if (cmd === 'note' || cmd === 'write') {
    const fname = args[0];
    if (!fname) {
      return { nextState: state, output: `Gunakan: ${cmd.toUpperCase()} <file.md> "teks"`, mutated: false };
    }
    const text = args.slice(1).join(' ');
    const existing = findChildInsensitive(currDir, fname);
    if (existing && existing.type === 'dir') {
      return { nextState: state, output: `"${existing.name}" adalah folder. Pakai RMDIR /S.`, mutated: false };
    }

    if (existing && existing.type === 'file') {
      existing.content = cmd === 'write' ? `${existing.content}\n${text}`.trim() : text;
      existing.updatedAt = ts;
      return {
        nextState: next,
        output: `Catatan "${existing.name}" diperbarui.`,
        mutated: true,
        openedFile: existing,
      };
    }

    const file: VfsFile = {
      type: 'file',
      name: fname,
      content: text || '(Kosong)',
      createdAt: ts,
      updatedAt: ts,
      props: { status: 'inbox', tags: [] },
      attachments: [],
    };
    currDir.children[fname] = file;
    return { nextState: next, output: `Catatan "${fname}" dibuat.`, mutated: true, openedFile: file };
  }

  if (cmd === 'type') {
    if (!args[0]) {
      return { nextState: state, output: 'The syntax of the command is incorrect.', mutated: false };
    }
    const resolved = resolvePath(next.cwd, args[0]);
    const fname = resolved[resolved.length - 1];
    const parent = getDirByPath(next.root, resolved.slice(0, -1));
    const node = fname && parent ? findChildInsensitive(parent, fname) : undefined;
    if (!node) {
      return { nextState: state, output: 'The system cannot find the file specified.', mutated: false };
    }
    if (node.type !== 'file') {
      return { nextState: state, output: `"${node.name}" adalah folder, bukan file.`, mutated: false };
    }
    return { nextState: state, output: `Membuka ${node.name}.`, mutated: false, openedFile: node };
  }

  if (cmd === 'img' || cmd === 'vid' || cmd === 'link') {
    const fname = args[0];
    const url = args[1];
    if (!fname) {
      return { nextState: state, output: `Gunakan: ${cmd.toUpperCase()} <file.md> [url]`, mutated: false };
    }
    if (cmd === 'img' && !url) {
      return {
        nextState: state,
        output: `Pilih file gambar untuk ${fname}...`,
        mutated: false,
        requestUploadFor: fname,
      };
    }
    if (!url) return { nextState: state, output: 'URL wajib diisi.', mutated: false };

    let target = findChildInsensitive(currDir, fname);
    if (!target) {
      target = {
        type: 'file',
        name: fname,
        content: `Media note: ${fname}`,
        createdAt: ts,
        updatedAt: ts,
        props: { status: 'inbox', tags: ['media'] },
        attachments: [],
      };
      currDir.children[fname] = target;
    }
    if (target.type !== 'file') {
      return { nextState: state, output: `"${target.name}" adalah folder.`, mutated: false };
    }

    target.attachments.push({
      id: `att-${Date.now()}`,
      type: cmd === 'img' ? 'image' : cmd === 'vid' ? 'video' : 'link',
      title: args[2] || url,
      url,
      addedAt: ts,
    });
    target.updatedAt = ts;
    return {
      nextState: next,
      output: `Lampiran ditambahkan ke ${target.name}.`,
      mutated: true,
      openedFile: target,
    };
  }

  if (cmd === 'find') {
    const q = args.join(' ').toLowerCase();
    if (!q) return { nextState: state, output: 'Gunakan: FIND <kata>', mutated: false };
    const hits = indexVaultNotes(next.root).filter(
      (n) => n.file.name.toLowerCase().includes(q) || n.file.content.toLowerCase().includes(q)
    );
    return {
      nextState: state,
      output: hits.length ? hits.map((h) => h.displayPath).join('\n') : 'Tidak ada hasil.',
      mutated: false,
    };
  }

  if (cmd === 'dir') {
    const entries = Object.values(currDir.children);
    if (!entries.length) return { nextState: state, output: '(Kosong)', mutated: false };
    return {
      nextState: state,
      output: entries
        .map((e) =>
          e.type === 'dir'
            ? `${e.createdAt}  <DIR>   ${e.name}`
            : `${e.updatedAt}  [${e.props.status}] ${e.name}`
        )
        .join('\n'),
      mutated: false,
    };
  }

  if (cmd === 'cd') {
    if (!args[0]) return { nextState: state, output: formatPrompt(next.cwd), mutated: false };
    const target = resolvePath(next.cwd, args[0]);
    if (!getDirByPath(next.root, target)) {
      return { nextState: state, output: 'The system cannot find the path specified.', mutated: false };
    }
    next.cwd = target;
    return { nextState: next, output: `CWD -> ${formatPrompt(target)}`, mutated: false };
  }

  if (cmd === 'mkdir') {
    const name = args[0];
    if (!name) return { nextState: state, output: 'The syntax of the command is incorrect.', mutated: false };
    if (findChildInsensitive(currDir, name)) {
      return { nextState: state, output: `Folder "${name}" sudah ada.`, mutated: false };
    }
    currDir.children[name] = { type: 'dir', name, createdAt: ts, children: {} };
    return { nextState: next, output: `Folder ${name} dibuat.`, mutated: true };
  }

  if (cmd === 'del') {
    const fname = args[0];
    if (!fname) return { nextState: state, output: 'The syntax of the command is incorrect.', mutated: false };
    const key = findChildKeyInsensitive(currDir, fname);
    const node = key ? currDir.children[key] : undefined;
    if (!node || !key) {
      return { nextState: state, output: 'The system cannot find the file specified.', mutated: false };
    }
    if (node.type === 'dir') {
      return { nextState: state, output: `"${node.name}" adalah folder. Gunakan RMDIR /S ${node.name}.`, mutated: false };
    }
    delete currDir.children[key];
    return { nextState: next, output: `Deleted file - ${node.name} (UNDO tersedia).`, mutated: true };
  }

  if (cmd === 'rmdir') {
    const dname = args[0];
    if (!dname) return { nextState: state, output: 'The syntax of the command is incorrect.', mutated: false };
    const key = findChildKeyInsensitive(currDir, dname);
    const node = key ? currDir.children[key] : undefined;
    if (!node || !key) {
      return { nextState: state, output: 'The system cannot find the path specified.', mutated: false };
    }
    if (node.type !== 'dir') {
      return { nextState: state, output: `"${node.name}" adalah file. Gunakan DEL ${node.name}.`, mutated: false };
    }
    if (!hasSlashS) {
      return { nextState: state, output: 'Gunakan RMDIR /S <folder>.', mutated: false };
    }
    delete currDir.children[key];
    return { nextState: next, output: `Removed directory - ${node.name} (UNDO tersedia).`, mutated: true };
  }

  return { nextState: state, output: 'Selesai.', mutated: false };
}
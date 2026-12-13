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
  'write',
  'today',
  'type',
  'prop',
  'query',
  'view',
  'graph',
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
  WRITE: 'Tambah baris ke catatan (WRITE catatan.md "baris").',
  TODAY: 'Buka/buat Daily Note hari ini.',
  TYPE: 'Buka catatan, properti, backlink, & media.',
  PROP: 'Atur properti Notion (PROP a.md status=done tag=x,y due=2026-12-25).',
  QUERY: 'Filter catatan (QUERY status=doing | QUERY tag=skripsi | QUERY all).',
  VIEW: 'Ganti panel kanan: VIEW tree | table | board | graph.',
  GRAPH: 'Tampilkan relasi backlink [[...]] antar catatan.',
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
    const selfKeys = [item.file.name.toLowerCase(), item.file.name.replace(/\.md$/i, '').toLowerCase()];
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

export function parsePreview(rawInput: string, cwd: string[]): DryRunPreview {
  const trimmed = rawInput.trim();
  if (!trimmed) return { valid: false, args: [], hasSlashS: false, summary: '' };

  const tokens = tokenize(trimmed);
  const rawCmd = tokens[0].toLowerCase();
  const hasSlashS = tokens.slice(1).some((t) => t.toLowerCase() === '/s');
  const args = tokens.slice(1).filter((t) => t.toLowerCase() !== '/s');
  const cmd = rawCmd === 'ls' ? 'dir' : rawCmd;

  if (!(COMMANDS as readonly string[]).includes(cmd)) {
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
        ? `Perintah tidak dikenal. Maksudmu "${suggestion.toUpperCase()}"?`
        : 'Perintah tidak dikenal. Ketik HELP.',
    };
  }

  const targetPath = args[0] ? resolvePath(cwd, args[0]) : undefined;

  if (cmd === 'del') {
    return {
      valid: true,
      cmd,
      args,
      hasSlashS,
      targetPath,
      isDestructive: true,
      summary: `Hapus catatan "${args[0] ?? '...'}" (bisa UNDO).`,
    };
  }
  if (cmd === 'rmdir') {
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
  const preview = parsePreview(rawInput, state.cwd);
  if (!preview.valid || !preview.cmd) {
    return { nextState: state, output: preview.summary || 'Kosong.', mutated: false };
  }

  const next = cloneVault(state);
  const currDir = getDirByPath(next.root, next.cwd);
  if (!currDir) return { nextState: state, output: 'Direktori aktif tidak valid.', mutated: false };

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
    return { nextState: state, output: `Panel kanan diubah ke mode: ${mode.toUpperCase()}.`, mutated: false, viewMode: mode };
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
      ? filtered.map((n) => `[${n.file.props.status}] ${n.displayPath} #${n.file.props.tags.join(',#')}`).join('\n')
      : `Tidak ada catatan untuk query "${expr}".`;
    return { nextState: state, output: out, mutated: false, queryFilter: expr, viewMode: 'table' };
  }

  if (cmd === 'prop') {
    const fname = args[0];
    if (!fname) return { nextState: state, output: 'Gunakan: PROP <file> status=done tag=a,b due=2026-12-25', mutated: false };
    const node = currDir.children[fname];
    if (!node || node.type !== 'file') return { nextState: state, output: `File "${fname}" tidak ditemukan.`, mutated: false };

    for (const pair of args.slice(1)) {
      const [k, v] = pair.split('=');
      if (!k || v === undefined) continue;
      if (k === 'status' && ['inbox', 'doing', 'done'].includes(v)) node.props.status = v as NoteStatus;
      if (k === 'tag') node.props.tags = v.split(',').map((t) => t.replace(/^#/, '').trim()).filter(Boolean);
      if (k === 'due') node.props.due = v;
    }
    node.updatedAt = ts;
    return { nextState: next, output: `Properti "${fname}" diperbarui [${ts}].`, mutated: true, openedFile: node };
  }

  if (cmd === 'capture') {
    const text = args[0];
    if (!text) return { nextState: state, output: 'Gunakan: CAPTURE "isi ide" tag1,tag2', mutated: false };
    const inbox = (next.root.children.Vault as VfsDir | undefined)?.children.Inbox as VfsDir | undefined;
    const targetDir = inbox ?? currDir;
    const slug = `cap-${Date.now().toString().slice(-5)}.md`;
    const tags = args[1] ? args[1].split(',').map((t) => t.replace(/^#/, '').trim()).filter(Boolean) : ['inbox'];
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
    return { nextState: next, output: `Tersimpan di Inbox/${slug} [${ts}].`, mutated: true, openedFile: file };
  }

  if (cmd === 'today') {
    const fname = todayName();
    const existing = currDir.children[fname];
    if (existing && existing.type === 'file') {
      return { nextState: state, output: `Membuka ${fname}.`, mutated: false, openedFile: existing };
    }
    const file: VfsFile = {
      type: 'file',
      name: fname,
      content: `# Daily Note ${fname}\n- `,
      createdAt: ts,
      updatedAt: ts,
      props: { status: 'doing', tags: ['daily'] },
      attachments: [],
    };
    currDir.children[fname] = file;
    return { nextState: next, output: `Daily Note ${fname} dibuat.`, mutated: true, openedFile: file };
  }

  if (cmd === 'note' || cmd === 'write') {
    const fname = args[0];
    if (!fname) return { nextState: state, output: `Gunakan: ${cmd.toUpperCase()} <file.md> "teks"`, mutated: false };
    const text = args.slice(1).join(' ');
    const existing = currDir.children[fname];
    if (existing && existing.type === 'dir') return { nextState: state, output: `"${fname}" adalah folder.`, mutated: false };

    if (existing && existing.type === 'file') {
      existing.content = cmd === 'write' ? `${existing.content}\n${text}`.trim() : text;
      existing.updatedAt = ts;
      return { nextState: next, output: `Catatan "${fname}" diperbarui.`, mutated: true, openedFile: existing };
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
    const resolved = resolvePath(next.cwd, args[0]);
    const fname = resolved[resolved.length - 1];
    const parent = getDirByPath(next.root, resolved.slice(0, -1));
    const node = fname ? parent?.children[fname] : undefined;
    if (!node || node.type !== 'file') return { nextState: state, output: 'File tidak ditemukan.', mutated: false };
    return { nextState: state, output: `Membuka ${node.name}.`, mutated: false, openedFile: node };
  }

  if (cmd === 'img' || cmd === 'vid' || cmd === 'link') {
    const fname = args[0];
    const url = args[1];
    if (!fname) return { nextState: state, output: `Gunakan: ${cmd.toUpperCase()} <file.md> [url]`, mutated: false };
    if (cmd === 'img' && !url) {
      return { nextState: state, output: `Pilih file gambar untuk ${fname}...`, mutated: false, requestUploadFor: fname };
    }
    if (!url) return { nextState: state, output: 'URL wajib diisi.', mutated: false };

    let target = currDir.children[fname];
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
    if (target.type !== 'file') return { nextState: state, output: `"${fname}" adalah folder.`, mutated: false };

    target.attachments.push({
      id: `att-${Date.now()}`,
      type: cmd === 'img' ? 'image' : cmd === 'vid' ? 'video' : 'link',
      title: args[2] || url,
      url,
      addedAt: ts,
    });
    target.updatedAt = ts;
    return { nextState: next, output: `Lampiran ditambahkan ke ${fname}.`, mutated: true, openedFile: target };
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
    if (!getDirByPath(next.root, target)) return { nextState: state, output: 'Folder tidak ditemukan.', mutated: false };
    next.cwd = target;
    return { nextState: next, output: `CWD -> ${formatPrompt(target)}`, mutated: false };
  }

  if (cmd === 'mkdir') {
    const name = args[0];
    if (!name || currDir.children[name]) return { nextState: state, output: 'Nama folder tidak valid / sudah ada.', mutated: false };
    currDir.children[name] = { type: 'dir', name, createdAt: ts, children: {} };
    return { nextState: next, output: `Folder ${name} dibuat.`, mutated: true };
  }

  if (cmd === 'del') {
    const fname = args[0];
    if (!fname || currDir.children[fname]?.type !== 'file') return { nextState: state, output: 'File tidak ditemukan.', mutated: false };
    delete currDir.children[fname];
    return { nextState: next, output: `File ${fname} dihapus (UNDO tersedia).`, mutated: true };
  }

  if (cmd === 'rmdir') {
    const dname = args[0];
    if (!dname || currDir.children[dname]?.type !== 'dir') return { nextState: state, output: 'Folder tidak ditemukan.', mutated: false };
    if (!hasSlashS) return { nextState: state, output: 'Gunakan RMDIR /S <folder>.', mutated: false };
    delete currDir.children[dname];
    return { nextState: next, output: `Folder ${dname} dihapus (UNDO tersedia).`, mutated: true };
  }

  return { nextState: state, output: 'Selesai.', mutated: false };
}
import { UserSession, VfsState } from '@/types/aurum';

const VFS_KEY = 'aurum_vault_v4';
const USER_KEY = 'aurum_user_v1';
const SEED_TS = '2026-12-13 00:00';

export function nowTs(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function todayName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.md`;
}

export function createInitialVault(ts: string = SEED_TS): VfsState {
  return {
    cwd: [],
    root: {
      type: 'dir',
      name: 'C:',
      createdAt: ts,
      children: {
        Vault: {
          type: 'dir',
          name: 'Vault',
          createdAt: ts,
          children: {
            Inbox: {
              type: 'dir',
              name: 'Inbox',
              createdAt: ts,
              children: {},
            },
            Kuliah: {
              type: 'dir',
              name: 'Kuliah',
              createdAt: ts,
              children: {
                'graf.md': {
                  type: 'file',
                  name: 'graf.md',
                  content:
                    'Ringkasan BFS/DFS & Shortest Path.\nLanjut ke [[skripsi.md]] untuk ide implementasi.',
                  createdAt: ts,
                  updatedAt: ts,
                  props: { status: 'doing', tags: ['kuliah', 'algoritma'], due: '2026-12-20' },
                  attachments: [
                    {
                      id: 'lnk-1',
                      type: 'link',
                      title: 'VisuAlgo Graph Simulator',
                      url: 'https://visualgo.net/en/dfsbfs',
                      addedAt: ts,
                    },
                  ],
                },
              },
            },
            Proyek: {
              type: 'dir',
              name: 'Proyek',
              createdAt: ts,
              children: {
                'skripsi.md': {
                  type: 'file',
                  name: 'skripsi.md',
                  content:
                    'Topik: Hybrid vault + query engine.\nReferensi dasar: [[graf.md]].',
                  createdAt: ts,
                  updatedAt: ts,
                  props: { status: 'inbox', tags: ['skripsi', 'prioritas'], due: '2026-12-30' },
                  attachments: [],
                },
              },
            },
            Latihan: {
              type: 'dir',
              name: 'Latihan',
              createdAt: ts,
              children: {
                'catatan-lama.txt': {
                  type: 'file',
                  name: 'catatan-lama.txt',
                  content:
                    'File latihan aman. Coba ketik DEL catatan-lama.txt (lihat merah di pohon sebelum Enter), lalu ketik UNDO.',
                  createdAt: ts,
                  updatedAt: ts,
                  props: { status: 'inbox', tags: ['sandbox'] },
                  attachments: [],
                },
              },
            },
            'mulai.md': {
              type: 'file',
              name: 'mulai.md',
              content:
                'Selamat datang di AURUM-OS Vault.\n\n| Perintah | Kegunaan |\n| --- | --- |\n| CD Vault | Masuk ke folder Vault |\n| DEL catatan-lama.txt | Pratinjau & hapus file aman |\n| UNDO | Kembalikan file/folder terhapus |\n| NEXT graf.md | Cari materi lanjutan di Graph |',
              createdAt: ts,
              updatedAt: ts,
              props: { status: 'done', tags: ['guide'] },
              attachments: [],
            },
          },
        },
      },
    },
  };
}

export function loadVault(): VfsState {
  if (typeof window === 'undefined') return createInitialVault();
  try {
    const raw = localStorage.getItem(VFS_KEY);
    return raw ? (JSON.parse(raw) as VfsState) : createInitialVault();
  } catch {
    return createInitialVault();
  }
}

export function saveVault(state: VfsState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(VFS_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika kuota penuh
  }
}

export function loadUser(): UserSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}

export function saveUser(user: UserSession | null): void {
  if (typeof window === 'undefined') return;
  if (!user) localStorage.removeItem(USER_KEY);
  else localStorage.setItem(USER_KEY, JSON.stringify(user));
}
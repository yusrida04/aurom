export type MediaType = 'image' | 'video' | 'link';
export type NoteStatus = 'inbox' | 'doing' | 'done';
export type RightViewMode = 'tree' | 'table' | 'board' | 'graph';

export type CommandName =
  | 'dir'
  | 'ls'
  | 'cd'
  | 'mkdir'
  | 'capture'
  | 'note'
  | 'edit'
  | 'write'
  | 'today'
  | 'table'
  | 'type'
  | 'prop'
  | 'query'
  | 'view'
  | 'graph'
  | 'next'
  | 'linkto'
  | 'img'
  | 'vid'
  | 'link'
  | 'find'
  | 'del'
  | 'rmdir'
  | 'undo'
  | 'cls'
  | 'help';

export interface MediaAttachment {
  id: string;
  type: MediaType;
  title: string;
  url: string;
  addedAt: string;
}

export interface NoteProperties {
  status: NoteStatus;
  tags: string[];
  due?: string;
}

export interface VfsFile {
  type: 'file';
  name: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  props: NoteProperties;
  attachments: MediaAttachment[];
}

export interface VfsDir {
  type: 'dir';
  name: string;
  createdAt: string;
  children: Record<string, VfsNode>;
}

export type VfsNode = VfsFile | VfsDir;

export interface VfsState {
  root: VfsDir;
  cwd: string[];
}

export interface DryRunPreview {
  valid: boolean;
  cmd?: CommandName;
  args: string[];
  hasSlashS: boolean;
  summary: string;
  suggestion?: CommandName;
  targetPath?: string[];
  isDestructive?: boolean;
}

export interface UserSession {
  name: string;
  email: string;
  mode: 'guest' | 'cloud';
}

export interface IndexedNote {
  path: string[];
  displayPath: string;
  file: VfsFile;
  outgoingLinks: string[];
  backlinks: string[];
}

export interface GraphSuggestion {
  targetPath: string;
  targetName: string;
  score: number; // 0..1
  reason: string;
  source: 'ai' | 'local';
}

export interface GraphEdge {
  from: string; // displayPath
  to: string; // displayPath
  kind: 'link' | 'ai-suggestion';
  weight: number;
}

export interface GraphFocusState {
  anchorDisplayPath?: string;
  suggestions: GraphSuggestion[];
  scope: 'folder' | 'all';
}
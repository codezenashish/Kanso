export type NoteProperty = { name: string; value: string };

export type WorkspaceNode = {
  id: string;
  name: string;
  kind: 'file' | 'folder';
  content?: string;
  properties?: NoteProperty[];
  starred?: boolean;
  template?: boolean;
  status?: 'archived' | 'trashed';
  lastOpenedAt?: number;
  children?: WorkspaceNode[];
};

export type TabSession = {
  active: string;
  openFiles: string[];
  pinnedFiles: string[];
};

export type WorkspaceSnapshot = TabSession & {
  tree: WorkspaceNode[];
  wiki: WikiIndex;
  managedTags: string[];
  expanded: string[];
};

export type WikiReference = {
  start: number;
  end: number;
  target: string;
  alias: string | null;
  context: string;
};

export type WikiNote = { id: string; name: string; path: string; active: boolean };
export type IndexedWikiLink = WikiReference & { sourceId: string; targetId: string | null };
export type WikiCatalog = {
  notes: Map<string, WikiNote>;
  names: Map<string, string | null>;
  paths: Map<string, string | null>;
  folders: Map<string, string | null>;
};
export type WikiIndex = {
  catalog: WikiCatalog;
  outgoing: Map<string, IndexedWikiLink[]>;
  incoming: Map<string, IndexedWikiLink[]>;
};

export type Attachment = {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
};

export type ImportEntry = {
  source: number;
  path: string[];
  content: string | null;
  propertiesJson: string | null;
  assets: { name: string; bytes: number[] | Uint8Array }[];
};
export type ImportBatch = { entries: ImportEntry[]; issues: string[] };
export type ImportChoice = 'rename' | 'skip';
export type ExportEntry = { id?: string; path: string[]; content?: string; propertiesJson?: string };
export type ExportReport = { directory: string; written: number; issues: string[] };

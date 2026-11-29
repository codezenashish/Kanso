import { invoke } from '@tauri-apps/api/core';
import { maxAttachmentBytes } from '@kanso/config';
import { assetFolder, markdownExtension, pathKey, portableAssetReferences, propertySuffix } from '@kanso/core/markdown-transfer';
import type { ExportEntry, ExportReport, ImportBatch, ImportEntry } from '@kanso/types';

const maxNoteBytes = 4 * 1024 * 1024;
const maxBatchBytes = 48 * 1024 * 1024;
const maxEntries = 2500;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export const pickMarkdownImport = (folders: boolean) => invoke<ImportBatch | null>('pick_markdown_import', { folders });
export const exportMarkdownFiles = (entries: ExportEntry[]) => invoke<ExportReport | null>('export_markdown_files', { entries });

type DroppedEntry = { source: number; path: string[]; file: File | null };

function entryFile(entry: FileSystemFileEntry) {
  return new Promise<File>((resolve, reject) => entry.file(resolve, reject));
}

async function* droppedEntries(entry: FileSystemEntry, source: number, parent: string[]): AsyncGenerator<DroppedEntry> {
  if (parent.length >= 48) throw new Error('The dropped folder exceeds the nesting limit.');
  const path = [...parent, entry.name];
  if (entry.isFile) {
    yield { source, path, file: await entryFile(entry as FileSystemFileEntry) };
    return;
  }
  if (!entry.isDirectory) return;
  yield { source, path, file: null };
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  while (true) {
    const children = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!children.length) return;
    for (const child of children) yield* droppedEntries(child, source, path);
  }
}

export async function readMarkdownDrop(transfer: DataTransfer): Promise<ImportBatch> {
  // Read the drag data store before yielding. Browsers protect it after the drop handler returns.
  const roots = Array.from(transfer.items).filter((item) => item.kind === 'file').map((item) => ({
    entry: item.webkitGetAsEntry?.(), file: item.getAsFile(),
  }));
  const files = Array.from(transfer.files);
  const items: DroppedEntry[] = [];
  const issues: string[] = [];
  for (const [source, { entry, file }] of roots.entries()) {
    try {
      if (entry) {
        for await (const item of droppedEntries(entry, entry.isDirectory ? source + 1 : 0, [])) {
          if (items.length >= maxEntries) throw new Error('The import entry limit was reached.');
          items.push(item);
        }
      } else if (file && items.length < maxEntries) items.push({ source: 0, path: [file.name], file });
    } catch (error) {
      issues.push(`${entry?.name ?? file?.name ?? 'Dropped item'}: ${String(error)}`);
    }
  }
  if (!roots.length) for (const file of files.slice(0, maxEntries)) items.push({ source: 0, path: [file.name], file });
  const byPath = new Map(items.map((entry) => [pathKey(entry.source, entry.path), entry.file]));
  let remaining = maxBatchBytes;
  const assets = new Map<File, Uint8Array>();
  const entries: ImportEntry[] = [];

  async function read(file: File, limit: number) {
    if (file.size > Math.min(limit, remaining)) throw new Error('File or batch exceeds the size limit.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    remaining -= bytes.length;
    return bytes;
  }

  for (const { source, path, file } of items) {
    const name = path[path.length - 1];
    if (path.some((part) => part.toLowerCase() === assetFolder)) continue;
    if (file && !markdownExtension.test(name)) continue;
    const entry: ImportEntry = { source, path, content: null, propertiesJson: null, assets: [] };
    if (file) {
      try {
        entry.content = decoder.decode(await read(file, maxNoteBytes));
      } catch (error) {
        issues.push(`${path.join('/')}: expected a readable UTF-8 Markdown file (${String(error)}).`);
        continue;
      }
      const parent = path.slice(0, -1);
      const properties = byPath.get(pathKey(source, [...parent, name + propertySuffix]));
      if (properties) {
        try { entry.propertiesJson = decoder.decode(await read(properties, maxNoteBytes)); }
        catch { issues.push(`${path.join('/')}: could not read the sidebar properties.`); }
      }
      for (const asset of new Set(portableAssetReferences(entry.content).references.map(({ name }) => name))) {
        const related = byPath.get(pathKey(source, [...parent, assetFolder, asset]));
        if (!related) continue;
        try {
          const bytes = assets.get(related) ?? await read(related, maxAttachmentBytes);
          assets.set(related, bytes);
          entry.assets.push({ name: asset, bytes });
        } catch {
          issues.push(`${path.join('/')}: attachment ${asset} exceeded the size limit or could not be read.`);
        }
      }
    }
    entries.push(entry);
  }
  return { entries, issues };
}

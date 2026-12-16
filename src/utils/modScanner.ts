import { MANIFEST_MAX_BYTES, PREVIEW_MAX_BYTES } from '../../electron/manifest';
import type { ModFolderSummary, ScannedModFile } from '../types/workshop';

const previewNames = ['preview.png', 'preview.jpg', 'preview.jpeg', 'preview.gif', 'preview.webp', 'thumbnail.png', 'icon.png'];

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface Entry {
  relativePath: string;
  file: File;
}

// Browser-only: keep paths relative; never invent an absolute path for the desktop publisher.
async function analyze(entries: Entry[], folderName: string): Promise<ModFolderSummary> {
  const root = new Map<string, File>();
  let totalSize = 0;
  const files = entries.map(({ relativePath, file }) => {
    totalSize += file.size;
    if (!relativePath.includes('/')) root.set(file.name.toLowerCase(), file);
    const dot = file.name.lastIndexOf('.');
    const extension = dot > 0 ? file.name.slice(dot).toLowerCase() : '';
    return { relativePath, name: file.name, size: file.size, extension };
  });
  const manifest = root.get('pe-mod.json');
  let detectedManifest: Record<string, unknown> | null = null;
  if (manifest && manifest.size <= MANIFEST_MAX_BYTES) {
    try {
      const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await manifest.arrayBuffer()));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) detectedManifest = parsed;
    } catch {
      // The shared validator distinguishes a missing manifest from a malformed one.
    }
  }

  const preview = previewNames.map(name => root.get(name)).find(Boolean);
  return {
    folderName,
    folderPath: folderName,
    totalSize,
    files,
    fileCount: files.length,
    detectedManifest,
    detectedPreviewName: preview?.name ?? null,
    detectedPreviewSize: preview?.size ?? null,
    detectedPreviewDataUrl: preview && preview.size < PREVIEW_MAX_BYTES
      ? await readFileAsDataUrl(preview) : null,
    detectedDllName: typeof detectedManifest?.entryAssembly === 'string'
      ? detectedManifest.entryAssembly : null,
  };
}

export function scanFileList(files: FileList) {
  const folderName = files[0]?.webkitRelativePath.split('/')[0];
  if (!folderName) throw new Error('Empty folder');
  const entries = Array.from(files, file => ({
    file, relativePath: file.webkitRelativePath.slice(folderName.length + 1),
  }));
  return analyze(entries, folderName);
}

async function traverse(directory: FileSystemDirectoryEntry, entries: Entry[], prefix = '') {
  const reader = directory.createReader();
  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (!batch.length) return;
    for (const entry of batch) {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
        entries.push({ file, relativePath: prefix + entry.name });
      } else if (entry.isDirectory) {
        await traverse(entry as FileSystemDirectoryEntry, entries, prefix + entry.name + '/');
      }
    }
  }
}

export async function scanDataTransfer(data: DataTransfer): Promise<ModFolderSummary | null> {
  const root = data.items.length === 1 && data.items[0].webkitGetAsEntry?.();
  if (!root || !root.isDirectory) return null;
  const entries: Entry[] = [];
  await traverse(root as FileSystemDirectoryEntry, entries);
  return entries.length ? analyze(entries, root.name) : null;
}

export function groupFilesByExtension(files: ScannedModFile[]) {
  const groups = new Map<string, { extension: string; count: number; size: number }>();
  for (const file of files) {
    const extension = file.extension === '(none)' ? '' : file.extension;
    const group = groups.get(extension) || { extension, count: 0, size: 0 };
    group.count++;
    group.size += file.size;
    groups.set(extension, group);
  }
  return [...groups.values()].sort((a, b) => b.size - a.size);
}

import { ModFolderSummary, ScannedModFile } from '../types/workshop';

const MANIFEST_NAMES = new Set(['manifest.json', 'mod.json', 'addon.json', 'workshop.json']);
const PREVIEW_NAMES = new Set(['preview.png', 'preview.jpg', 'preview.jpeg', 'thumbnail.png', 'icon.png']);

function getExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return '(нет)';
  return name.slice(dot).toLowerCase();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function analyzeRawFiles(
  entries: Array<{ relativePath: string; file: File }>,
  fallbackFolderName: string
): Promise<ModFolderSummary> {
  const files: ScannedModFile[] = [];
  let totalSize = 0;
  let folderName = fallbackFolderName;

  let manifestFile: File | null = null;
  let previewFile: File | null = null;
  let previewName: string | null = null;

  for (const item of entries) {
    const cleanRel = item.relativePath.replace(/^\/+/, '');
    const parts = cleanRel.split('/');
    if (parts.length > 1 && fallbackFolderName === 'ModFolder') {
      folderName = parts[0];
    }
    const strippedRel = parts.length > 1 && parts[0] === folderName ? parts.slice(1).join('/') : cleanRel;
    const lowerName = item.file.name.toLowerCase();
    const isRootLevel = !strippedRel.includes('/');

    files.push({
      relativePath: strippedRel || item.file.name,
      name: item.file.name,
      extension: getExtension(item.file.name),
      size: item.file.size,
    });
    totalSize += item.file.size;

    if (isRootLevel && MANIFEST_NAMES.has(lowerName) && !manifestFile) {
      manifestFile = item.file;
    }
    if (isRootLevel && PREVIEW_NAMES.has(lowerName) && !previewFile) {
      previewFile = item.file;
      previewName = item.file.name;
    }
  }

  let detectedManifest: Record<string, unknown> | null = null;
  if (manifestFile) {
    try {
      const text = await manifestFile.text();
      detectedManifest = JSON.parse(text) as Record<string, unknown>;
    } catch {
      detectedManifest = null;
    }
  }

  let detectedPreviewDataUrl: string | null = null;
  let detectedPreviewSize: number | null = null;
  if (previewFile) {
    try {
      detectedPreviewDataUrl = await readFileAsDataUrl(previewFile);
      detectedPreviewSize = previewFile.size;
    } catch {
      detectedPreviewDataUrl = null;
    }
  }

  files.sort((a, b) => b.size - a.size);
  const rootDll = files.find((f) => !f.relativePath.includes('/') && f.extension === '.dll');

  return {
    folderName,
    folderPath: folderName,
    totalSize,
    fileCount: files.length,
    files,
    detectedManifest,
    detectedPreviewDataUrl,
    detectedPreviewSize,
    detectedPreviewName: previewName,
    detectedDllName: rootDll?.name || null,
  };
}

export async function scanFileList(fileList: FileList): Promise<ModFolderSummary> {
  const entries: Array<{ relativePath: string; file: File }> = [];
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    entries.push({ relativePath: rel, file });
  }
  const firstRel = entries[0]?.relativePath || '';
  const rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'ModFolder';
  return analyzeRawFiles(entries, rootName);
}

interface FsEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (success: (file: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (success: (entries: FsEntry[]) => void, error?: (err: unknown) => void) => void;
  };
}

function readAllDirectoryEntries(entry: FsEntry): Promise<FsEntry[]> {
  return new Promise((resolve) => {
    const reader = entry.createReader?.();
    if (!reader) {
      resolve([]);
      return;
    }
    const collected: FsEntry[] = [];
    const readNext = () => {
      reader.readEntries(
        (batch) => {
          if (!batch.length) {
            resolve(collected);
          } else {
            collected.push(...batch);
            readNext();
          }
        },
        () => resolve(collected)
      );
    };
    readNext();
  });
}

async function traverseEntry(entry: FsEntry, out: Array<{ relativePath: string; file: File }>) {
  if (entry.isFile && entry.file) {
    const file = await new Promise<File | null>((resolve) => {
      entry.file?.(
        (f) => resolve(f),
        () => resolve(null)
      );
    });
    if (file) {
      out.push({ relativePath: entry.fullPath, file });
    }
  } else if (entry.isDirectory) {
    const children = await readAllDirectoryEntries(entry);
    for (const child of children) {
      await traverseEntry(child, out);
    }
  }
}

export async function scanDataTransfer(dataTransfer: DataTransfer): Promise<ModFolderSummary | null> {
  const items = dataTransfer.items;
  if (!items || items.length === 0) return null;

  const collected: Array<{ relativePath: string; file: File }> = [];
  let rootName = 'ModFolder';

  for (let i = 0; i < items.length; i++) {
    const item = items[i] as DataTransferItem & { webkitGetAsEntry?: () => FsEntry | null };
    const entry = item.webkitGetAsEntry?.();
    if (entry) {
      if (i === 0) rootName = entry.name;
      await traverseEntry(entry, collected);
    } else {
      const f = item.getAsFile();
      if (f) collected.push({ relativePath: f.name, file: f });
    }
  }

  if (collected.length === 0) return null;
  return analyzeRawFiles(collected, rootName);
}

export interface ExtensionStat {
  extension: string;
  count: number;
  totalSize: number;
  sharePercent: number;
}

export function groupFilesByExtension(files: ScannedModFile[], totalSize: number): ExtensionStat[] {
  const map = new Map<string, { count: number; totalSize: number }>();
  for (const file of files) {
    const current = map.get(file.extension) || { count: 0, totalSize: 0 };
    current.count += 1;
    current.totalSize += file.size;
    map.set(file.extension, current);
  }
  return Array.from(map.entries())
    .map(([extension, data]) => ({
      extension,
      count: data.count,
      totalSize: data.totalSize,
      sharePercent: totalSize > 0 ? (data.totalSize / totalSize) * 100 : 0,
    }))
    .sort((a, b) => b.totalSize - a.totalSize);
}

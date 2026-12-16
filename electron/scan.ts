import fs from 'node:fs/promises';
import path from 'node:path';
import {
  isPrivatePath, localize, MANIFEST_MAX_BYTES, PREVIEW_MAX_BYTES, validateManifest, type Language,
} from './manifest.js';

const previewNames = ['preview.png', 'preview.jpg', 'preview.jpeg', 'preview.gif', 'preview.webp',
  'thumbnail.png', 'icon.png'];

export async function readPreview(file: string, language: Language = 'ru') {
  const stat = await fs.lstat(file);
  if (!path.isAbsolute(file) || !stat.isFile() || stat.size === 0 || stat.size >= PREVIEW_MAX_BYTES) {
    throw new Error(localize(language, 'Выберите файл превью размером меньше 1 МБ.',
      'Choose a preview file smaller than 1 MiB.', 'Choisissez un aperçu de moins de 1 Mio.'));
  }
  const bytes = await fs.readFile(file);
  const mime = path.extname(file).slice(1).toLowerCase().replace(/^jpg$/, 'jpeg');
  const valid = (mime === 'png' && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ||
    (mime === 'jpeg' && bytes.subarray(0, 3).toString('hex') === 'ffd8ff') ||
    (mime === 'gif' && /^GIF8[79]a$/.test(bytes.toString('latin1', 0, 6))) ||
    (mime === 'webp' && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP');
  if (!valid) {
    throw new Error(localize(language, 'Проверьте файл превью и его расширение (PNG, JPEG, GIF, WebP).',
      'Check the preview file and extension (PNG, JPEG, GIF, WebP).',
      'Vérifiez le fichier d’aperçu et son extension (PNG, JPEG, GIF, WebP).'));
  }
  return { path: file, size: bytes.length, dataUrl: 'data:image/' + mime + ';base64,' + bytes.toString('base64') };
}

export async function scanModFolder(folderPath: string, language: Language = 'ru', findPreview = true) {
  const folder = path.resolve(folderPath);
  if (!path.isAbsolute(folderPath) || folder === path.parse(folder).root || !(await fs.lstat(folder)).isDirectory()) {
    throw new Error(localize(language, 'Выберите папку мода, а не ссылку или корневой каталог.',
      'Choose a mod folder, not a link or drive root.',
      'Choisissez le dossier du mod, pas un lien ni la racine du disque.'));
  }
  const files: Array<{ relativePath: string; name: string; extension: string; size: number }> = [];
  let totalSize = 0;
  let linked = false;
  let skippedPrivateFiles = isPrivatePath(path.basename(folder));

  async function walk(dir: string): Promise<void> {
    for (const name of await fs.readdir(dir)) {
      if (isPrivatePath(name)) {
        skippedPrivateFiles = true;
        continue;
      }
      const file = path.join(dir, name);
      const stat = await fs.lstat(file);
      if (stat.isDirectory()) {
        await walk(file);
      } else if (stat.isFile()) {
        totalSize += stat.size;
        files.push({ name, relativePath: path.relative(folder, file).split(path.sep).join('/'),
          extension: path.extname(name).toLowerCase() || '(none)', size: stat.size });
      } else {
        // Never follow symlinks/junctions, including those pointing outside the upload.
        linked = true;
      }
    }
  }

  if (!skippedPrivateFiles) await walk(folder);
  files.sort((a, b) => b.size - a.size);
  const rootFiles = new Map(files.filter(f => !f.relativePath.includes('/')).map(f => [f.name.toLowerCase(), f]));
  const manifestFile = rootFiles.get('pe-mod.json');
  let detectedManifest: Record<string, unknown> | null = null;
  if (manifestFile && manifestFile.size <= MANIFEST_MAX_BYTES) {
    const bytes = await fs.readFile(path.join(folder, manifestFile.name));
    try {
      // TextDecoder removes the optional UTF-8 BOM produced by Windows tools.
      const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (value && typeof value === 'object' && !Array.isArray(value)) detectedManifest = value;
    } catch {
      // The shared validator distinguishes a broken manifest from an absent one.
    }
  }

  const { errors, warnings } = validateManifest(detectedManifest, files, language, skippedPrivateFiles);
  if (linked) {
    errors.push(localize(language, 'Уберите ссылки и специальные файлы из пакета.',
      'Remove links and special files from the package.',
      'Retirez les liens et les fichiers spéciaux du dossier.'));
  }

  let preview: Awaited<ReturnType<typeof readPreview>> | null = null;
  if (findPreview) {
    for (const name of previewNames) {
      const candidate = rootFiles.get(name);
      if (!candidate) continue;
      try {
        preview = await readPreview(path.join(folder, candidate.name), language);
        break;
      } catch (error) {
        warnings.push(candidate.name + ': ' + (error instanceof Error ? error.message : String(error)));
      }
    }
  }
  const entry = detectedManifest?.entryAssembly;
  return {
    folderPath: folder, folderName: path.basename(folder), totalSize, fileCount: files.length,
    files, errors, warnings, detectedManifest,
    detectedDllName: typeof entry === 'string' ? entry.replace(/\\/g, '/') : null,
    detectedPreviewPath: preview?.path ?? null,
    detectedPreviewDataUrl: preview?.dataUrl ?? null,
    detectedPreviewSize: preview?.size ?? null,
    detectedPreviewName: preview ? path.basename(preview.path) : null,
  };
}

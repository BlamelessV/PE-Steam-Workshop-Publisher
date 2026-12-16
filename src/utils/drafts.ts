import { normalizeWorkshopId, TARGET_GAME_VERSION, validateManifest } from '../../electron/manifest';
import type { AppSettings, ModDraft, ModFolderSummary } from '../types/workshop';
import { languages, type Language } from './i18n';

const DRAFTS_KEY = 'pe_publisher_drafts_v1';
const SETTINGS_KEY = 'pe_publisher_settings_v1';

export function emptyDraft(): ModDraft {
  return {
    id: crypto.randomUUID(),
    title: '', description: '', tags: [], visibility: 2, changeNote: '',
    modVersion: '', gameVersion: TARGET_GAME_VERSION, entryDll: '',
    contentFolderPath: '', previewImagePath: '', previewDataUrl: null, previewSize: null,
    publishedFileId: '', lastPublishedAt: null, workshopUrl: null,
    updatedAt: new Date().toISOString(),
  };
}

export function loadSettings(): AppSettings {
  const language = navigator.language.split('-')[0];
  const fallback = languages.find(code => code === language) ?? 'en';
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    return {
      language: languages.includes(saved.language) ? saved.language : fallback,
      autoReadManifest: saved.autoReadManifest !== false,
    };
  } catch {
    return { language: fallback, autoReadManifest: true };
  }
}

export function saveSettings(settings: AppSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadDrafts(): ModDraft[] {
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter(item => typeof item?.id === 'string').map(item => {
      const draft = emptyDraft();
      for (const [key, value] of Object.entries(draft)) {
        if (typeof value === 'string' && typeof item[key] === 'string') Object.assign(draft, { [key]: item[key] });
      }
      if ([0, 1, 2, 3].includes(item.visibility)) draft.visibility = item.visibility;
      if (Array.isArray(item.tags)) draft.tags = [...new Set<string>(item.tags.filter(tag => typeof tag === 'string'))];
      if (typeof item.previewSize === 'number') draft.previewSize = item.previewSize;
      if (typeof item.previewDataUrl === 'string' && /^data:image\/(?:jpeg|png|gif|webp);base64,/i.test(item.previewDataUrl)) {
        draft.previewDataUrl = item.previewDataUrl;
      }
      if (typeof item.lastPublishedAt === 'string') draft.lastPublishedAt = item.lastPublishedAt;
      if (normalizeWorkshopId(draft.publishedFileId)) draft.workshopUrl = itemUrl(draft.publishedFileId);
      return draft;
    });
  } catch {
    return [];
  }
}

export function writeDrafts(drafts: ModDraft[]) {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch {
    // Drop cached thumbnails, not paths or IDs, when local storage is full.
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts.map(draft => ({ ...draft, previewDataUrl: null }))));
  }
}

export function itemUrl(id: string) {
  return 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + normalizeWorkshopId(id);
}

export function applyFolder(draft: ModDraft, scan: ModFolderSummary, autoRead: boolean, old: ModFolderSummary | null): ModDraft {
  const manifest = scan.detectedManifest;
  const next = {
    ...draft,
    contentFolderPath: scan.folderPath,
    entryDll: scan.detectedDllName || '',
  };
  if (autoRead && manifest) {
    const field = (key: string) => typeof manifest[key] === 'string' ? manifest[key].trim() : '';
    next.title ||= field('title') || field('name');
    next.description ||= field('description');
    next.modVersion ||= field('version');
    next.gameVersion = field('gameVersion') || TARGET_GAME_VERSION;
    if (!next.tags.length && Array.isArray(manifest.tags)) {
      next.tags = [...new Set(manifest.tags.filter((tag): tag is string => typeof tag === 'string' && !!tag.trim()))].slice(0, 5);
    }
    // A package must not redirect an existing item to another Workshop ID.
    if (!old && !draft.contentFolderPath && !draft.publishedFileId) {
      next.publishedFileId = normalizeWorkshopId(manifest.workshopId ?? manifest.publishedFileId) || '';
    }
  }

  const fromPackage = old?.detectedPreviewPath || old?.detectedPreviewName;
  const path = scan.detectedPreviewPath || scan.detectedPreviewName || '';
  if (!draft.previewImagePath || draft.previewImagePath === fromPackage || draft.previewImagePath === path) {
    next.previewImagePath = path;
    next.previewDataUrl = scan.detectedPreviewDataUrl;
    next.previewSize = scan.detectedPreviewSize;
  }
  return next;
}

export function checkFolder(scan: ModFolderSummary, lang: Language) {
  const result = validateManifest(scan.detectedManifest, scan.files, lang);
  // Preserve native-only diagnostics (e.g. links) without repeating the shared checks in two languages.
  const original = scan.scanLanguage && scan.scanLanguage !== lang
    ? validateManifest(scan.detectedManifest, scan.files, scan.scanLanguage) : result;
  const merge = (key: 'errors' | 'warnings') => {
    const extra = (scan[key] ?? []).filter(message => !original[key].includes(message));
    return [...new Set([...result[key], ...extra])];
  };
  return { errors: merge('errors'), warnings: merge('warnings') };
}

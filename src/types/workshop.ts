import type { Language } from '../utils/i18n';

export type WorkshopVisibility = 0 | 1 | 2 | 3;

export const PE_WORKSHOP_TAGS = [
  'Character', 'Clothing', 'Outfit', 'Map', 'Gameplay', 'Animation',
  'UI', 'Texture', 'Audio', 'Script', 'Harmony', 'Utility',
] as const;

export interface ScannedModFile {
  relativePath: string;
  name: string;
  extension: string;
  size: number;
}

export interface ModFolderSummary {
  folderName: string;
  folderPath: string;
  totalSize: number;
  fileCount: number;
  files: ScannedModFile[];
  detectedManifest: Record<string, unknown> | null;
  detectedPreviewDataUrl: string | null;
  detectedPreviewSize: number | null;
  detectedPreviewName: string | null;
  scanLanguage?: Language;
  errors?: string[];
  warnings?: string[];
  detectedPreviewPath?: string | null;
  detectedDllName?: string | null;
}

export interface ModDraft {
  id: string;
  title: string;
  description: string;
  modVersion: string;
  gameVersion: string;
  entryDll: string;
  publishedFileId: string;
  tags: string[];
  visibility: WorkshopVisibility;
  changeNote: string;
  contentFolderPath: string;
  previewImagePath: string;
  previewDataUrl: string | null;
  previewSize: number | null;
  lastPublishedAt: string | null;
  workshopUrl: string | null;
  updatedAt: string;
}

export interface AppSettings {
  autoReadManifest: boolean;
  language: Language;
}

export interface DesktopPublishRequest {
  appId: number;
  publishedFileId?: string;
  contentFolder: string;
  previewFile: string;
  title: string;
  description: string;
  tags: string[];
  visibility: WorkshopVisibility;
  changeNote: string;
  language: Language;
}

export interface PublishResult {
  success: boolean;
  publishedFileId?: string;
  workshopUrl?: string;
  error?: string;
  needsToAcceptAgreement?: boolean;
}

export interface ElectronBridge {
  isDesktop: boolean;
  platform: string;
  selectModFolder: (language?: Language) => Promise<string | null>;
  selectPreviewImage: (language?: Language) => Promise<{ path: string; size: number; dataUrl: string } | null>;
  getPathForFile: (file: File) => string;
  scanModFolder: (folderPath: string, language?: Language) => Promise<ModFolderSummary>;
  publishWorkshopItem: (payload: DesktopPublishRequest) => Promise<PublishResult>;
  openExternalUrl: (url: string) => Promise<void>;
  onPublishLog: (callback: (line: string) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronBridge;
  }
}

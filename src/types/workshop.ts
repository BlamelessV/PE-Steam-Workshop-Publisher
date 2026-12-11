export const PE_APP_ID = 4688700;

export type WorkshopVisibility = 0 | 1 | 2 | 3;

export type PublishEngine = 'steamworks' | 'steamcmd';

export const PE_WORKSHOP_TAGS = [
  'Character',
  'Clothing',
  'Outfit',
  'Map',
  'Gameplay',
  'Animation',
  'UI',
  'Texture',
  'Audio',
  'Script',
  'Harmony',
  'Utility',
] as const;

export const VISIBILITY_OPTIONS: Array<{
  value: WorkshopVisibility;
  label: string;
  hint: string;
}> = [
  { value: 0, label: 'Публичный', hint: 'Виден всем пользователям в Мастерской Steam' },
  { value: 1, label: 'Для друзей', hint: 'Доступен только вам и вашим друзьям в Steam' },
  { value: 2, label: 'Скрытый', hint: 'Виден только вам (черновик для тестирования)' },
  { value: 3, label: 'По ссылке', hint: 'Не отображается в поиске, открывается по прямой ссылке' },
];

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
  appId: number;
  defaultEngine: PublishEngine;
  steamCmdPath: string;
  steamUsername: string;
  autoReadManifest: boolean;
  showHeartPattern: boolean;
  language: 'ru' | 'en';
}

export interface DesktopPublishRequest {
  engine: PublishEngine;
  appId: number;
  publishedFileId?: string;
  contentFolder: string;
  previewFile: string;
  title: string;
  description: string;
  tags: string[];
  visibility: WorkshopVisibility;
  changeNote: string;
  steamCmdPath?: string;
  steamUsername?: string;
}

export interface ElectronBridge {
  isDesktop: boolean;
  platform: string;
  selectModFolder: () => Promise<string | null>;
  selectPreviewImage: () => Promise<{ path: string; size: number; dataUrl: string } | null>;
  selectSteamCmdExecutable: () => Promise<string | null>;
  scanModFolder: (folderPath: string) => Promise<{
    folderPath: string;
    folderName: string;
    totalSize: number;
    fileCount: number;
    files: ScannedModFile[];
    detectedManifest?: Record<string, unknown> | null;
    detectedPreviewPath?: string | null;
  }>;
  publishWorkshopItem: (payload: DesktopPublishRequest) => Promise<{
    success: boolean;
    publishedFileId?: string;
    workshopUrl?: string;
    error?: string;
  }>;
  openExternalUrl: (url: string) => Promise<void>;
  onPublishLog: (callback: (line: string) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronBridge;
  }
}

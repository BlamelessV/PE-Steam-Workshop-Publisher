import { contextBridge, ipcRenderer } from 'electron';

export interface DesktopPublishRequest {
  engine: 'steamworks' | 'steamcmd';
  appId: number;
  publishedFileId?: string;
  contentFolder: string;
  previewFile: string;
  title: string;
  description: string;
  tags: string[];
  visibility: 0 | 1 | 2 | 3;
  changeNote: string;
  steamCmdPath?: string;
  steamUsername?: string;
}

export interface DesktopScannedFile {
  relativePath: string;
  name: string;
  extension: string;
  size: number;
}

export interface DesktopFolderScanResult {
  folderPath: string;
  folderName: string;
  totalSize: number;
  fileCount: number;
  files: DesktopScannedFile[];
  detectedManifest?: Record<string, unknown> | null;
  detectedPreviewPath?: string | null;
}

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  selectModFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectModFolder'),
  selectPreviewImage: (): Promise<{ path: string; size: number; dataUrl: string } | null> =>
    ipcRenderer.invoke('dialog:selectPreviewImage'),
  selectSteamCmdExecutable: (): Promise<string | null> => ipcRenderer.invoke('dialog:selectSteamCmd'),
  scanModFolder: (folderPath: string): Promise<DesktopFolderScanResult> =>
    ipcRenderer.invoke('fs:scanModFolder', folderPath),
  publishWorkshopItem: (
    payload: DesktopPublishRequest
  ): Promise<{ success: boolean; publishedFileId?: string; workshopUrl?: string; error?: string }> =>
    ipcRenderer.invoke('steam:publish', payload),
  openExternalUrl: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url),
  onPublishLog: (callback: (line: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, line: string) => callback(line);
    ipcRenderer.on('steam:publishLog', listener);
    return () => ipcRenderer.removeListener('steam:publishLog', listener);
  },
});

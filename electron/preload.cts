import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { Language } from './manifest.js';
import type { DesktopPublishRequest, PublishResult } from './publish.js';
import type { scanModFolder } from './scan.js';

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,
  platform: process.platform,
  getPathForFile: (file: File): string => webUtils.getPathForFile(file),
  selectModFolder: (language?: Language): Promise<string | null> =>
    ipcRenderer.invoke('dialog:selectModFolder', language),
  selectPreviewImage: (language?: Language): Promise<{ path: string; size: number; dataUrl: string } | null> =>
    ipcRenderer.invoke('dialog:selectPreviewImage', language),
  scanModFolder: (folderPath: string, language?: Language): ReturnType<typeof scanModFolder> =>
    ipcRenderer.invoke('fs:scanModFolder', folderPath, language),
  publishWorkshopItem: (payload: DesktopPublishRequest): Promise<PublishResult> =>
    ipcRenderer.invoke('steam:publish', payload),
  openExternalUrl: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url),
  onPublishLog: (callback: (line: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, line: string) => callback(line);
    ipcRenderer.on('steam:publishLog', listener);
    return () => ipcRenderer.removeListener('steam:publishLog', listener);
  },
});

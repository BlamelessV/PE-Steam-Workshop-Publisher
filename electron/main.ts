import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWorkshopVdf } from './vdf.js';

interface PublishPayload {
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

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | null = null;

function sendLog(message: string) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('steam:publishLog', message);
  }
}

async function createWindow() {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.pepublisher.workshop');
  }

  const iconPath = path.join(__dirname, '../build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    title: 'PE Publisher — Project Exhibitionist Workshop Tool',
    icon: iconPath,
    backgroundColor: '#190d22',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged) {
    await mainWindow.loadURL('http://localhost:5173');
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../dist-renderer/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('dialog:selectModFolder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Выберите папку мода Project Exhibitionist',
    properties: ['openDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:selectSteamCmd', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Выберите steamcmd.exe',
    properties: ['openFile'],
    filters: [{ name: 'SteamCMD Executable', extensions: ['exe', 'sh', '*'] }],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:selectPreviewImage', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Выберите превью для Steam Workshop (до 1 МБ)',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  const imgPath = result.filePaths[0];
  const stat = await fs.stat(imgPath);
  const buffer = await fs.readFile(imgPath);
  const ext = path.extname(imgPath).slice(1).toLowerCase() || 'png';
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  return {
    path: imgPath,
    size: stat.size,
    dataUrl: `data:image/${mime};base64,${buffer.toString('base64')}`,
  };
});

async function walkFolder(
  rootDir: string,
  currentDir: string,
  results: Array<{ relativePath: string; name: string; extension: string; size: number }>
) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      await walkFolder(rootDir, fullPath, results);
    } else if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      results.push({
        relativePath: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
        name: entry.name,
        extension: path.extname(entry.name).toLowerCase() || '(none)',
        size: stat.size,
      });
    }
  }
}

ipcMain.handle('fs:scanModFolder', async (_event: Electron.IpcMainInvokeEvent, folderPath: string) => {
  const files: Array<{ relativePath: string; name: string; extension: string; size: number }> = [];
  await walkFolder(folderPath, folderPath, files);
  const totalSize = files.reduce((acc, f) => acc + f.size, 0);

  let detectedManifest: Record<string, unknown> | null = null;
  for (const candidate of ['manifest.json', 'mod.json', 'addon.json']) {
    const candidatePath = path.join(folderPath, candidate);
    try {
      const raw = await fs.readFile(candidatePath, 'utf-8');
      detectedManifest = JSON.parse(raw) as Record<string, unknown>;
      break;
    } catch {
      // ignore missing/invalid manifest candidate
    }
  }

  let detectedPreviewPath: string | null = null;
  for (const previewCandidate of ['preview.png', 'preview.jpg', 'thumbnail.png', 'icon.png']) {
    const full = path.join(folderPath, previewCandidate);
    try {
      await fs.access(full);
      detectedPreviewPath = full;
      break;
    } catch {
      // continue
    }
  }

  return {
    folderPath,
    folderName: path.basename(folderPath),
    totalSize,
    fileCount: files.length,
    files,
    detectedManifest,
    detectedPreviewPath,
  };
});

ipcMain.handle('shell:openExternal', async (_event: Electron.IpcMainInvokeEvent, url: string) => {
  if (url.startsWith('https://') || url.startsWith('steam://')) {
    await shell.openExternal(url);
  }
});

ipcMain.handle('steam:publish', async (_event: Electron.IpcMainInvokeEvent, payload: PublishPayload) => {
  try {
    if (payload.engine === 'steamworks') {
      sendLog(`[Steamworks SDK] Инициализация для AppID ${payload.appId}...`);
      const appIdFile = path.join(app.getPath('userData'), 'steam_appid.txt');
      await fs.writeFile(appIdFile, String(payload.appId), 'utf-8');
      process.env.SteamAppId = String(payload.appId);
      process.env.SteamGameId = String(payload.appId);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const steamworks: any = require('steamworks.js');
      const client = steamworks.init(payload.appId);
      sendLog('[Steamworks SDK] Подключено к локальному клиенту Steam.');

      let itemId = payload.publishedFileId ? BigInt(payload.publishedFileId) : 0n;
      if (itemId === 0n) {
        sendLog('[Steamworks SDK] Создание новой записи в Steam Workshop...');
        const created = await client.workshop.createItem(payload.appId);
        itemId = created.itemId;
        sendLog(`[Steamworks SDK] Создан Workshop Item ID: ${itemId.toString()}`);
      } else {
        sendLog(`[Steamworks SDK] Обновление существующего мода ID: ${itemId.toString()}`);
      }

      sendLog('[Steamworks SDK] Загрузка файлов и метаданных...');
      await client.workshop.updateItem(
        itemId,
        {
          title: payload.title,
          description: payload.description,
          contentPath: payload.contentFolder,
          previewPath: payload.previewFile || undefined,
          tags: payload.tags,
          visibility: payload.visibility,
          changeNote: payload.changeNote,
        },
        payload.appId
      );

      const url = `https://steamcommunity.com/sharedfiles/filedetails/?id=${itemId.toString()}`;
      sendLog(`[Steamworks SDK] Готово! Мод опубликован: ${url}`);
      return { success: true, publishedFileId: itemId.toString(), workshopUrl: url };
    }

    // SteamCMD fallback/explicit mode
    const steamCmdExe = payload.steamCmdPath || 'steamcmd';
    const vdfPath = path.join(app.getPath('temp'), `pe_workshop_${Date.now()}.vdf`);
    const vdfContent = buildWorkshopVdf({
      appId: payload.appId,
      publishedFileId: payload.publishedFileId,
      contentFolder: payload.contentFolder,
      previewFile: payload.previewFile,
      visibility: payload.visibility,
      title: payload.title,
      description: payload.description,
      changeNote: payload.changeNote,
    });

    await fs.writeFile(vdfPath, vdfContent, 'utf-8');
    sendLog(`[SteamCMD] VDF файл сохранён: ${vdfPath}`);
    sendLog(`[SteamCMD] Запуск ${steamCmdExe}...`);

    const args = [
      '+login',
      payload.steamUsername || 'anonymous',
      '+workshop_build_item',
      vdfPath,
      '+quit',
    ];

    const publishedId = await new Promise<string | undefined>((resolve, reject) => {
      const child = spawn(steamCmdExe, args, { windowsHide: true });
      let foundId: string | undefined;

      const parseChunk = (chunk: Buffer) => {
        const text = chunk.toString('utf-8');
        for (const line of text.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          sendLog(`[SteamCMD] ${trimmed}`);
          const match = trimmed.match(/PublishedFileId\s+(\d+)/i);
          if (match) foundId = match[1];
        }
      };

      child.stdout.on('data', parseChunk);
      child.stderr.on('data', parseChunk);
      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (code === 0) resolve(foundId || payload.publishedFileId);
        else reject(new Error(`SteamCMD завершился с кодом ${code}`));
      });
    });

    const workshopUrl = publishedId
      ? `https://steamcommunity.com/sharedfiles/filedetails/?id=${publishedId}`
      : undefined;
    return { success: true, publishedFileId: publishedId, workshopUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sendLog(`[Ошибка] ${message}`);
    return { success: false, error: message };
  }
});

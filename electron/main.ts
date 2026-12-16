import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isAllowedLink } from './links.js';
import { localize, type Language } from './manifest.js';
import { createPublisher } from './publish.js';
import { readPreview, scanModFolder } from './scan.js';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const builtPage = pathToFileURL(path.join(__dirname, '../dist-renderer/index.html'));
let mainWindow: BrowserWindow | null = null;
let entryUrl = builtPage.href;

function sendLog(message: string) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('steam:publishLog', message);
}

async function createWindow() {
  if (process.platform === 'win32') app.setAppUserModelId('com.pepublisher.workshop');
  if (!app.isPackaged && !process.argv.includes('--offline-preview')) {
    const dev = new URL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
    if (dev.href !== builtPage.href &&
        (dev.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(dev.hostname))) {
      throw new Error('Expected the local Publisher development server.');
    }
    entryUrl = dev.href;
  }

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    title: 'PE Publisher',
    icon: path.join(__dirname, '../build/icon.png'),
    backgroundColor: '#121118',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const contents = mainWindow.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', event => event.preventDefault());
  contents.on('will-redirect', event => event.preventDefault());
  await mainWindow.loadURL(entryUrl);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

function handle<T extends unknown[]>(channel: string, action: (...args: T) => unknown) {
  ipcMain.handle(channel, (event, ...args: T) => {
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents ||
        event.senderFrame !== event.sender.mainFrame || event.senderFrame.url !== entryUrl) {
      throw new Error('Unexpected request origin.');
    }
    return action(...args);
  });
}

handle('dialog:selectModFolder', async (language: Language = 'ru') => {
  const result = await dialog.showOpenDialog({
    title: localize(language, 'Выберите папку мода', 'Select a mod folder', 'Choisissez le dossier du mod'),
    properties: ['openDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

handle('dialog:selectPreviewImage', async (language: Language = 'ru') => {
  const result = await dialog.showOpenDialog({
    title: localize(language, 'Выберите превью для Steam Workshop', 'Choose a Steam Workshop preview',
      'Choisissez un aperçu pour le Steam Workshop'),
    properties: ['openFile'],
    filters: [{ name: 'PNG, JPEG, GIF, WebP', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
  });
  if (result.canceled || !result.filePaths[0]) return null;
  return readPreview(result.filePaths[0], language);
});

handle('fs:scanModFolder', (folderPath: string, language?: Language) => scanModFolder(folderPath, language));
handle('shell:openExternal', async (url: string) => {
  if (isAllowedLink(url)) await shell.openExternal(url);
});

// No Steam API initialization at launch or during local validation.
handle('steam:publish', createPublisher(appId => {
  const sdk: typeof import('steamworks.js') = require('steamworks.js');
  return sdk.init(appId).workshop;
}, sendLog));

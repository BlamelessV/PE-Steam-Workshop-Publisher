import { WorkshopVisibility } from '../types/workshop';

export interface VdfInput {
  appId: number;
  publishedFileId: string;
  contentFolder: string;
  previewFile: string;
  visibility: WorkshopVisibility;
  title: string;
  description: string;
  changeNote: string;
}

function escapeVdf(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r\n/g, '\n');
}

export function generateWorkshopVdf(input: VdfInput): string {
  const itemId = input.publishedFileId.trim() || '0';
  const contentFolder = input.contentFolder.trim() || 'C:\\Mods\\ProjectExhibitionist\\MyMod';
  const previewFile = input.previewFile.trim() || 'C:\\Mods\\ProjectExhibitionist\\preview.png';

  return [
    '"workshopitem"',
    '{',
    `\t"appid"\t\t"${input.appId}"`,
    `\t"publishedfileid"\t\t"${escapeVdf(itemId)}"`,
    `\t"contentfolder"\t\t"${escapeVdf(contentFolder)}"`,
    `\t"previewfile"\t\t"${escapeVdf(previewFile)}"`,
    `\t"visibility"\t\t"${input.visibility}"`,
    `\t"title"\t\t"${escapeVdf(input.title.trim() || 'Untitled Project Exhibitionist Mod')}"`,
    `\t"description"\t\t"${escapeVdf(input.description.trim())}"`,
    `\t"changenote"\t\t"${escapeVdf(input.changeNote.trim() || 'Initial Workshop release')}"`,
    '}',
  ].join('\n');
}

export function generateSteamCmdBat(steamCmdPath: string, username: string): string {
  const exe = steamCmdPath.trim() || 'C:\\steamcmd\\steamcmd.exe';
  const user = username.trim() || 'YOUR_STEAM_LOGIN';
  return [
    '@echo off',
    'title Project Exhibitionist - SteamCMD Workshop Uploader',
    `set STEAMCMD="${exe}"`,
    'set VDF_FILE="%~dp0workshop.vdf"',
    '',
    'echo Starting Steam Workshop upload...',
    `%STEAMCMD% +login ${user} +workshop_build_item %VDF_FILE% +quit`,
    'if errorlevel 1 goto :fail',
    '',
    'echo.',
    'echo Upload finished successfully!',
    'pause',
    'exit /b 0',
    '',
    ':fail',
    'echo.',
    'echo Upload failed. Check Steam login, Steam Guard, and paths in workshop.vdf.',
    'pause',
    'exit /b 1',
  ].join('\r\n');
}

export function formatBytes(bytes: number, lang: 'ru' | 'en' = 'ru'): string {
  const units = lang === 'en' ? ['B', 'KB', 'MB', 'GB'] : ['Б', 'КБ', 'МБ', 'ГБ'];
  if (!Number.isFinite(bytes) || bytes <= 0) return `0 ${units[0]}`;
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exp;
  return `${value >= 100 || exp === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[exp]}`;
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

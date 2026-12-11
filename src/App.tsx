import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import {
  AppSettings,
  ModDraft,
  ModFolderSummary,
  PE_APP_ID,
} from './types/workshop';
import { PublishWorkspace } from './components/PublishWorkspace';
import { SizeAnalyzerView } from './components/SizeAnalyzerView';
import { DraftsLibraryView } from './components/DraftsLibraryView';
import { DesktopBuildView } from './components/DesktopBuildView';
import { SettingsView } from './components/SettingsView';
import { downloadDesktopProjectZip } from './utils/desktopBundle';
import { UI_TEXT } from './utils/i18n';

type ActiveTab = 'publish' | 'drafts' | 'analyzer' | 'desktop' | 'settings';

const DRAFTS_STORAGE_KEY = 'pe_publisher_drafts_v1';
const SETTINGS_STORAGE_KEY = 'pe_publisher_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  appId: PE_APP_ID,
  defaultEngine: 'steamworks',
  steamCmdPath: 'C:\\steamcmd\\steamcmd.exe',
  steamUsername: '',
  autoReadManifest: true,
  showHeartPattern: true,
  language: 'ru',
};

function createEmptyDraft(): ModDraft {
  return {
    id: `draft_${Date.now()}`,
    title: '',
    description: '',
    modVersion: '1.0.0',
    gameVersion: '2.0.0',
    entryDll: '',
    publishedFileId: '',
    tags: [],
    visibility: 0,
    changeNote: '',
    contentFolderPath: '',
    previewImagePath: '',
    previewDataUrl: null,
    previewSize: null,
    lastPublishedAt: null,
    workshopUrl: null,
    updatedAt: new Date().toISOString(),
  };
}

function createSampleFolderSummary(): ModFolderSummary {
  const files = [
    { relativePath: 'PEArmpitHair.dll', name: 'PEArmpitHair.dll', extension: '.dll', size: 184_320 },
    { relativePath: 'bundles/ciel_assets.bundle', name: 'ciel_assets.bundle', extension: '.bundle', size: 14_420_112 },
    { relativePath: 'textures/texture_albedo_4k.png', name: 'texture_albedo_4k.png', extension: '.png', size: 5_210_400 },
    { relativePath: 'textures/texture_normal.png', name: 'texture_normal.png', extension: '.png', size: 3_120_800 },
    { relativePath: 'audio/effect_01.wav', name: 'effect_01.wav', extension: '.wav', size: 1_440_000 },
    { relativePath: 'manifest.json', name: 'manifest.json', extension: '.json', size: 420 },
    { relativePath: 'preview.png', name: 'preview.png', extension: '.png', size: 412_900 },
  ];
  return {
    folderName: 'CielCustomMod',
    folderPath: 'C:\\Games\\Project Exhibitionist\\Mods\\CielCustomMod',
    totalSize: files.reduce((s, f) => s + f.size, 0),
    fileCount: files.length,
    files,
    detectedManifest: {
      title: 'Ciel Custom Mod',
      version: '1.0.1',
      gameVersion: '2.0.0',
      description: 'Project Exhibitionist mod sample structure.',
      tags: ['Character', 'Clothing'],
    },
    detectedPreviewDataUrl: null,
    detectedPreviewSize: 412_900,
    detectedPreviewName: 'preview.png',
    detectedDllName: 'PEArmpitHair.dll',
  };
}

const TAB_ORDER: ActiveTab[] = ['publish', 'drafts', 'analyzer', 'desktop', 'settings'];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('publish');

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    } catch {
      // ignore invalid stored settings
    }
    return DEFAULT_SETTINGS;
  });

  const [drafts, setDrafts] = useState<ModDraft[]>(() => {
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as ModDraft[];
      }
    } catch {
      // ignore invalid stored drafts
    }
    return [];
  });

  const [currentDraft, setCurrentDraft] = useState<ModDraft>(() => createEmptyDraft());
  const [folderSummary, setFolderSummary] = useState<ModFolderSummary | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota error
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // ignore quota error
    }
  }, [drafts]);

  const handleSaveDraft = (draft: ModDraft) => {
    setDrafts((prev) => {
      const idx = prev.findIndex((item) => item.id === draft.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = draft;
        return copy;
      }
      return [draft, ...prev];
    });
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleLoadDraft = (draft: ModDraft) => {
    setCurrentDraft(draft);
    setActiveTab('publish');
  };

  const handleCreateNewDraft = () => {
    setCurrentDraft(createEmptyDraft());
    setFolderSummary(null);
    setActiveTab('publish');
  };

  const handleLoadSampleMod = () => {
    setFolderSummary(createSampleFolderSummary());
  };

  const lang = settings.language || 'ru';
  const t = UI_TEXT[lang];
  const isDesktop = Boolean(window.electronAPI?.isDesktop);
  const visibleTabs: ActiveTab[] = isDesktop
    ? ['publish', 'drafts', 'analyzer', 'settings']
    : TAB_ORDER;
  const effectiveTab: ActiveTab =
    isDesktop && activeTab === 'desktop' ? 'publish' : activeTab;
  const meta = t.tabs[effectiveTab];

  return (
    <div
      className={`min-h-screen flex flex-col text-white ${
        settings.showHeartPattern ? 'pe-game-bg' : 'pe-game-bg-solid'
      }`}
    >
      <div className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-8 pt-6 pb-4 flex flex-col">
        {/* In-game Top Header */}
        <header className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="text-xs font-semibold tracking-wider text-[#F25C8E]">
              {meta.kicker}
            </div>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {meta.title}
            </h1>
            <p className="mt-1 text-sm text-white/65">{meta.subtitle}</p>
          </div>

          <div className="shrink-0 pt-1">
            {!isDesktop ? (
              <button
                type="button"
                onClick={downloadDesktopProjectZip}
                className="px-5 py-2.5 text-xs font-semibold tracking-wider rounded-lg bg-[#2E1E3A]/95 hover:bg-[#3F2850] border border-white/15 text-white transition-colors whitespace-nowrap shrink-0"
              >
                {t.header.downloadExe}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCreateNewDraft}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold tracking-wider rounded-lg bg-[#2E1E3A]/95 hover:bg-[#3F2850] border border-white/15 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.header.newMod}
              </button>
            )}
          </div>
        </header>

        {/* Horizontal Tab Strip */}
        <nav
          aria-label="Sections"
          className={`mt-5 grid grid-cols-2 gap-2.5 ${
            isDesktop ? 'sm:grid-cols-4' : 'sm:grid-cols-5'
          }`}
        >
          {visibleTabs.map((tabId) => {
            const active = effectiveTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`px-4 py-2.5 text-xs font-semibold tracking-wider rounded-lg border transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'bg-[#542547] border-[#F25C8E]/70 text-white'
                    : 'bg-[#261632]/90 border-white/10 text-white/75 hover:bg-[#321E42] hover:text-white'
                }`}
              >
                {t.tabs[tabId].label}
                {tabId === 'drafts' && drafts.length > 0 ? ` (${drafts.length})` : ''}
              </button>
            );
          })}
        </nav>

        {/* Main Viewport */}
        <main className="mt-5 flex-1">
          {effectiveTab === 'publish' && (
            <PublishWorkspace
              draft={currentDraft}
              onChangeDraft={setCurrentDraft}
              onSaveDraft={handleSaveDraft}
              folderSummary={folderSummary}
              onFolderScanned={setFolderSummary}
              settings={settings}
              onSwitchToDesktopBuild={() => setActiveTab('desktop')}
            />
          )}

          {effectiveTab === 'drafts' && (
            <DraftsLibraryView
              drafts={drafts}
              lang={lang}
              onLoadDraft={handleLoadDraft}
              onCreateNewDraft={handleCreateNewDraft}
              onDeleteDraft={handleDeleteDraft}
            />
          )}

          {effectiveTab === 'analyzer' && (
            <SizeAnalyzerView
              folderSummary={folderSummary}
              lang={lang}
              onLoadSampleMod={handleLoadSampleMod}
              onGoToPublish={() => setActiveTab('publish')}
            />
          )}

          {effectiveTab === 'desktop' && !isDesktop && <DesktopBuildView lang={lang} />}

          {effectiveTab === 'settings' && (
            <SettingsView settings={settings} onUpdateSettings={setSettings} />
          )}
        </main>

        {/* Clean Bottom Bar: Language Switcher on left + Steam Workshop link on right */}
        <footer className="mt-6 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#23142E]/90 border border-white/10"
          >
            <button
              type="button"
              onClick={() => setSettings({ ...settings, language: 'ru' })}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'ru'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              RU
            </button>
            <button
              type="button"
              onClick={() => setSettings({ ...settings, language: 'en' })}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={`https://steamcommunity.com/app/${settings.appId}/workshop/`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wider rounded-lg bg-[#2E1E3A]/95 hover:bg-[#3F2850] border border-white/10 text-white transition-colors whitespace-nowrap"
            >
              {t.header.steamWorkshop}
              <ExternalLink className="w-3.5 h-3.5 text-[#F25C8E]" />
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}

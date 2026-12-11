import React from 'react';
import { FolderOpen } from 'lucide-react';
import { AppSettings } from '../types/workshop';
import { UI_TEXT } from '../utils/i18n';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onUpdateSettings }) => {
  const lang = settings.language || 'ru';
  const t = UI_TEXT[lang].settings;

  const handlePickSteamCmd = async () => {
    if (!window.electronAPI?.isDesktop) return;
    const picked = await window.electronAPI.selectSteamCmdExecutable();
    if (picked) {
      onUpdateSettings({ ...settings, steamCmdPath: picked });
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="rounded-xl border border-white/10 bg-[#23142E]/90 p-6 space-y-5">
        <div className="border-b border-white/10 pb-3">
          <h2 className="text-base font-semibold text-white">{t.heading}</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-white/75 mb-1.5">{t.appIdLabel}</label>
            <input
              type="number"
              value={settings.appId}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  appId: Number(e.target.value) || 4688700,
                })
              }
              className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-white/10 bg-[#150B1D] text-white focus:outline-none focus:border-[#F25C8E]"
            />
            <p className="mt-1 text-xs text-[#E5A93C]">{t.appIdHint}</p>
          </div>

          <div>
            <label className="block text-xs text-white/75 mb-1.5">{t.engineLabel}</label>
            <select
              value={settings.defaultEngine}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultEngine: e.target.value as AppSettings['defaultEngine'],
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white focus:outline-none focus:border-[#F25C8E]"
            >
              <option value="steamworks">{t.engineSdk}</option>
              <option value="steamcmd">{t.engineCmd}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-white/75 mb-1.5">{t.steamCmdPath}</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={settings.steamCmdPath}
              onChange={(e) =>
                onUpdateSettings({ ...settings, steamCmdPath: e.target.value })
              }
              placeholder="C:\steamcmd\steamcmd.exe"
              className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-white/10 bg-[#150B1D] text-white focus:outline-none focus:border-[#F25C8E]"
            />
            {window.electronAPI?.isDesktop && (
              <button
                type="button"
                onClick={handlePickSteamCmd}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#F25C8E]" />
                {t.browse}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs text-white/75 mb-1.5">{t.steamLogin}</label>
          <input
            type="text"
            value={settings.steamUsername}
            onChange={(e) =>
              onUpdateSettings({ ...settings, steamUsername: e.target.value })
            }
            placeholder="my_steam_login"
            className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
          />
        </div>

        <div>
          <label className="block text-xs text-white/75 mb-2">{t.languageLabel}</label>
          <div
            role="group"
            aria-label={t.languageLabel}
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#150B1D] border border-white/10"
          >
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, language: 'ru' })}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'ru'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              Русский
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, language: 'en' })}
              className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2.5 text-sm text-white/85 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoReadManifest}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoReadManifest: e.target.checked })
              }
              className="w-4 h-4 rounded accent-[#F25C8E]"
            />
            <span>{t.autoManifest}</span>
          </label>

          <label className="flex items-center gap-2.5 text-sm text-white/85 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showHeartPattern}
              onChange={(e) =>
                onUpdateSettings({ ...settings, showHeartPattern: e.target.checked })
              }
              className="w-4 h-4 rounded accent-[#F25C8E]"
            />
            <span>{t.heartPattern}</span>
          </label>
        </div>
      </div>
    </div>
  );
};

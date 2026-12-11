import React, { useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, FileCode2, FolderArchive, Terminal } from 'lucide-react';
import {
  downloadDesktopProjectZip,
  getDesktopBundleEntries,
} from '../utils/desktopBundle';
import { formatBytes } from '../utils/vdfGenerator';
import { ICON_PNG_BASE64 } from '../utils/iconAssets';
import { UI_TEXT, UiLanguage } from '../utils/i18n';

interface DesktopBuildViewProps {
  lang: UiLanguage;
}

export const DesktopBuildView: React.FC<DesktopBuildViewProps> = ({ lang }) => {
  const entries = useMemo(() => getDesktopBundleEntries(), []);
  const [selectedPath, setSelectedPath] = useState<string>('steam-workshop/WORKSHOP_PAGE.md');
  const [downloaded, setDownloaded] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'release' | 'workshop' | null>(null);
  const t = UI_TEXT[lang].desktop;

  const selectedEntry = useMemo(
    () => entries.find((e) => e.path === selectedPath) || entries[0],
    [entries, selectedPath]
  );

  const totalSourceBytes = useMemo(
    () =>
      entries.reduce(
        (acc, item) =>
          acc +
          (typeof item.content === 'string'
            ? new TextEncoder().encode(item.content).length
            : item.content.length),
        0
      ),
    [entries]
  );

  const handleDownload = () => {
    downloadDesktopProjectZip();
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 3000);
  };

  const copyArchiveFile = async (filePath: string, key: 'release' | 'workshop') => {
    const found = entries.find((e) => e.path === filePath);
    if (!found || typeof found.content !== 'string') return;
    await navigator.clipboard.writeText(found.content);
    setSelectedPath(filePath);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-white/10 bg-[#23142E]/90 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-lg font-semibold text-white">{t.title}</h2>
            <p className="text-sm text-white/70 leading-relaxed">{t.desc}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/55 tabular-nums pt-1">
              <span>
                {entries.length} {t.filesInArchive}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {formatBytes(totalSourceBytes, lang)} {t.sourceSize}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#F25C8E]">{t.targets}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-bold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/70 text-white transition-colors whitespace-nowrap shrink-0"
            >
              {downloaded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  {t.downloaded}
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  {t.downloadZip}
                </>
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyArchiveFile('github/RELEASE_NOTES.md', 'release')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-[#F25C8E]" />
                {copiedKey === 'release' ? t.copied : t.copyReleaseNotes}
              </button>
              <button
                type="button"
                onClick={() => copyArchiveFile('steam-workshop/WORKSHOP_PAGE.md', 'workshop')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-[#E5A93C]" />
                {copiedKey === 'workshop' ? t.copied : t.copyWorkshopBb}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <div className="text-xs font-mono text-[#F25C8E] mb-1">01</div>
            <div className="text-sm font-semibold text-white">{t.step1Title}</div>
            <p className="mt-1 text-xs text-white/60 leading-relaxed">{t.step1Desc}</p>
          </div>
          <div>
            <div className="text-xs font-mono text-[#F25C8E] mb-1">02</div>
            <div className="text-sm font-semibold text-white">{t.step2Title}</div>
            <p className="mt-1 text-xs text-white/60 leading-relaxed">{t.step2Desc}</p>
          </div>
          <div>
            <div className="text-xs font-mono text-[#F25C8E] mb-1">03</div>
            <div className="text-sm font-semibold text-white">{t.step3Title}</div>
            <p className="mt-1 text-xs text-white/60 leading-relaxed">{t.step3Desc}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#23142E]/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2">
            <FolderArchive className="w-4 h-4 text-[#F25C8E]" />
            <h3 className="text-sm font-semibold text-white">{t.archiveFiles}</h3>
          </div>
          <div className="max-h-[440px] overflow-y-auto divide-y divide-white/5 pe-scroll">
            {entries.map((entry) => {
              const active = entry.path === selectedEntry?.path;
              return (
                <button
                  key={entry.path}
                  type="button"
                  onClick={() => setSelectedPath(entry.path)}
                  className={`w-full text-left px-4 py-2.5 text-xs font-mono flex items-center gap-2 transition-colors ${
                    active
                      ? 'bg-[#542547] text-white border-r-2 border-[#F25C8E]'
                      : 'text-white/75 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{entry.path}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#23142E]/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-white">
              <Terminal className="w-3.5 h-3.5 text-[#F25C8E]" />
              <span>{selectedEntry?.path}</span>
            </div>
            <span className="text-xs text-white/50">{t.codePreview}</span>
          </div>
          <div className="max-h-[440px] overflow-auto bg-[#120819] pe-scroll">
            {typeof selectedEntry?.content === 'string' ? (
              <pre className="p-4 text-white/85 text-xs font-mono leading-relaxed">
                {selectedEntry.content}
              </pre>
            ) : (
              <div className="p-8 flex flex-col items-center justify-center gap-3 text-center">
                {selectedEntry?.path === 'build/icon.png' && (
                  <img
                    src={`data:image/png;base64,${ICON_PNG_BASE64}`}
                    alt="PE Publisher Icon"
                    className="w-28 h-28 rounded-2xl"
                  />
                )}
                <div className="text-xs font-mono text-white/75">
                  {selectedEntry?.path} ·{' '}
                  {formatBytes(selectedEntry?.content.length || 0, lang)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

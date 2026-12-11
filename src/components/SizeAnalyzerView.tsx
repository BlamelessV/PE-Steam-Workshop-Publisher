import React, { useMemo, useState } from 'react';
import { FolderOpen, Layers, Search } from 'lucide-react';
import { ModFolderSummary } from '../types/workshop';
import { formatBytes } from '../utils/vdfGenerator';
import { groupFilesByExtension } from '../utils/modScanner';
import { UI_TEXT, UiLanguage } from '../utils/i18n';

interface SizeAnalyzerViewProps {
  folderSummary: ModFolderSummary | null;
  lang: UiLanguage;
  onLoadSampleMod: () => void;
  onGoToPublish: () => void;
}

const SEGMENT_COLORS = [
  'bg-[#F25C8E]',
  'bg-[#E5A93C]',
  'bg-[#8E6CEF]',
  'bg-[#3CC8B4]',
  'bg-[#EF6C6C]',
  'bg-white/30',
];

export const SizeAnalyzerView: React.FC<SizeAnalyzerViewProps> = ({
  folderSummary,
  lang,
  onLoadSampleMod,
  onGoToPublish,
}) => {
  const [query, setQuery] = useState('');
  const [extFilter, setExtFilter] = useState<string>('all');
  const t = UI_TEXT[lang].analyzer;

  const extensionStats = useMemo(() => {
    if (!folderSummary) return [];
    return groupFilesByExtension(folderSummary.files, folderSummary.totalSize);
  }, [folderSummary]);

  const filteredFiles = useMemo(() => {
    if (!folderSummary) return [];
    const q = query.trim().toLowerCase();
    return folderSummary.files.filter((f) => {
      if (extFilter !== 'all' && f.extension !== extFilter) return false;
      if (q && !f.relativePath.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [folderSummary, query, extFilter]);

  if (!folderSummary) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#23142E]/90 p-10 text-center max-w-2xl mx-auto mt-4">
        <Layers className="w-10 h-10 mx-auto text-[#F25C8E] mb-3" />
        <h2 className="text-lg font-semibold text-white">{t.emptyTitle}</h2>
        <p className="mt-2 text-sm text-white/65">{t.emptyHint}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToPublish}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/70 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <FolderOpen className="w-4 h-4" />
            {t.pickFolder}
          </button>
          <button
            type="button"
            onClick={onLoadSampleMod}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.loadSample}
          </button>
        </div>
      </div>
    );
  }

  const topSegments = extensionStats.slice(0, 5);
  const otherShare = extensionStats
    .slice(5)
    .reduce((sum, item) => sum + item.sharePercent, 0);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-white/10 bg-[#23142E]/90 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">{folderSummary.folderName}</h2>
            <p className="text-xs font-mono text-[#E5A93C] mt-0.5">
              {folderSummary.folderPath}
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm tabular-nums">
            <span className="text-white/65">
              {folderSummary.fileCount} {t.filesCount}
            </span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="font-semibold font-mono text-[#F25C8E]">
              {formatBytes(folderSummary.totalSize, lang)}
            </span>
          </div>
        </div>

        <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-[#140A1C]">
          {topSegments.map((seg, idx) => (
            <div
              key={seg.extension}
              style={{ width: `${Math.max(seg.sharePercent, 0.8)}%` }}
              className={`${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]} transition-opacity hover:opacity-85`}
              title={`${seg.extension}: ${formatBytes(seg.totalSize, lang)} (${seg.sharePercent.toFixed(1)}%)`}
            />
          ))}
          {otherShare > 0.2 && (
            <div
              style={{ width: `${otherShare}%` }}
              className={SEGMENT_COLORS[5]}
              title={`${t.other}: ${otherShare.toFixed(1)}%`}
            />
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {topSegments.map((seg, idx) => (
            <button
              key={seg.extension}
              type="button"
              onClick={() => setExtFilter(extFilter === seg.extension ? 'all' : seg.extension)}
              className={`inline-flex items-center gap-2 tabular-nums transition-opacity whitespace-nowrap ${
                extFilter !== 'all' && extFilter !== seg.extension ? 'opacity-45' : 'opacity-100'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-sm ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`} />
              <span className="font-mono text-white">{seg.extension}</span>
              <span className="text-white/60">
                {formatBytes(seg.totalSize, lang)} ({seg.sharePercent.toFixed(1)}%)
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-xl border border-white/10 bg-[#23142E]/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">{t.byType}</h3>
            {extFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setExtFilter('all')}
                className="text-xs text-[#F25C8E] hover:underline whitespace-nowrap"
              >
                {t.reset}
              </button>
            )}
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/50">
                <th className="text-left font-medium px-4 py-2.5">{t.typeCol}</th>
                <th className="text-right font-medium px-3 py-2.5">{t.filesCol}</th>
                <th className="text-right font-medium px-4 py-2.5">{t.sizeCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {extensionStats.map((row) => {
                const selected = extFilter === row.extension;
                return (
                  <tr
                    key={row.extension}
                    onClick={() => setExtFilter(selected ? 'all' : row.extension)}
                    className={`cursor-pointer transition-colors ${
                      selected ? 'bg-[#542547]/70' : 'hover:bg-white/5'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-mono text-white">{row.extension}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-white/65">
                      {row.count}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E5A93C]">
                      {formatBytes(row.totalSize, lang)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#23142E]/90 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">
              {t.contents} ({filteredFiles.length})
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/35 focus:outline-none focus:border-[#F25C8E]"
              />
            </div>
          </div>

          <div className="max-h-[440px] overflow-y-auto pe-scroll">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#1F1129] border-b border-white/10 text-white/50">
                <tr>
                  <th className="text-left font-medium px-4 py-2.5">{t.pathCol}</th>
                  <th className="text-left font-medium px-3 py-2.5">{t.typeCol}</th>
                  <th className="text-right font-medium px-4 py-2.5">{t.sizeCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredFiles.map((file) => (
                  <tr key={file.relativePath} className="hover:bg-white/5 transition-colors">
                    <td className="px-4 py-2.5 font-mono text-white/90 break-all">
                      {file.relativePath}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-white/50 whitespace-nowrap">
                      {file.extension}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#E5A93C] whitespace-nowrap">
                      {formatBytes(file.size, lang)}
                    </td>
                  </tr>
                ))}
                {filteredFiles.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-white/50">
                      {t.emptyFilter}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

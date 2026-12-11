import React, { useMemo, useState } from 'react';
import { ExternalLink, Image as ImageIcon, Plus, Search, Trash2, Upload } from 'lucide-react';
import { ModDraft } from '../types/workshop';
import { UI_TEXT, UiLanguage, VISIBILITY_LABELS } from '../utils/i18n';

interface DraftsLibraryViewProps {
  drafts: ModDraft[];
  lang: UiLanguage;
  onLoadDraft: (draft: ModDraft) => void;
  onCreateNewDraft: () => void;
  onDeleteDraft: (id: string) => void;
}

export const DraftsLibraryView: React.FC<DraftsLibraryViewProps> = ({
  drafts,
  lang,
  onLoadDraft,
  onCreateNewDraft,
  onDeleteDraft,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'published' | 'local'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(drafts[0]?.id || null);

  const t = UI_TEXT[lang].drafts;
  const forGame = UI_TEXT[lang].publish.forGame;
  const visLabels = VISIBILITY_LABELS[lang];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drafts.filter((d) => {
      if (filterMode === 'published' && !d.publishedFileId) return false;
      if (filterMode === 'local' && d.publishedFileId) return false;
      if (
        q &&
        !d.title.toLowerCase().includes(q) &&
        !d.publishedFileId.includes(q) &&
        !d.tags.some((tg) => tg.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [drafts, search, filterMode]);

  const activeDraft = useMemo(
    () => filtered.find((d) => d.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all' as const, label: t.allMods },
            { id: 'published' as const, label: t.inWorkshop },
            { id: 'local' as const, label: t.localDrafts },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                filterMode === tab.id
                  ? 'bg-[#542547] border-[#F25C8E]/70 text-white'
                  : 'bg-[#23142E]/90 border-white/10 text-white/70 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 sm:flex-initial justify-end">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-white/10 bg-[#1B0F24] text-white placeholder:text-white/35 focus:outline-none focus:border-[#F25C8E]"
            />
          </div>
          <button
            type="button"
            onClick={onCreateNewDraft}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/60 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.newModBtn}
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#23142E]/88 p-10 text-center">
          <h3 className="text-base font-semibold text-white">
            {drafts.length === 0 ? t.emptyTitle : t.notFoundTitle}
          </h3>
          <p className="mt-1.5 text-sm text-white/60">
            {drafts.length === 0 ? t.emptyHint : t.notFoundHint}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 max-h-[600px] overflow-y-auto pr-1.5 pe-scroll">
            {filtered.map((item) => {
              const selected = activeDraft?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`text-left rounded-xl border p-3 transition-colors flex flex-col gap-2.5 ${
                    selected
                      ? 'bg-[#311A3D] border-white/20 border-t-2 border-t-[#F25C8E]'
                      : 'bg-[#23142E]/90 border-white/10 hover:bg-[#2C193A]'
                  }`}
                >
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-[#140A1C] flex items-center justify-center">
                    {item.previewDataUrl ? (
                      <img
                        src={item.previewDataUrl}
                        alt={item.title || t.untitled}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-white/20" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {item.title || t.untitled}
                    </div>
                    <div className="mt-0.5 text-xs tabular-nums truncate text-[#E5A93C]">
                      v{item.modVersion || '1.0.0'} · {forGame} {item.gameVersion || '2.0.0'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#F25C8E] tabular-nums truncate">
                      {item.publishedFileId ? `ID ${item.publishedFileId}` : t.localDraft}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeDraft && (
            <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#23142E]/94 p-5 space-y-4">
              <div className="rounded-lg bg-[#160B1E] border border-white/10 p-2.5">
                <div className="aspect-video w-full rounded-md overflow-hidden bg-[#110817] flex items-center justify-center">
                  {activeDraft.previewDataUrl ? (
                    <img
                      src={activeDraft.previewDataUrl}
                      alt={activeDraft.title || t.untitled}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-8 h-8 text-white/25" />
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-xl font-bold text-white leading-tight">
                  {activeDraft.title || t.untitled}
                </h3>
                <div className="text-xs font-medium text-[#E5A93C] tabular-nums">
                  v{activeDraft.modVersion || '1.0.0'} · {forGame} {activeDraft.gameVersion || '2.0.0'}
                  {activeDraft.entryDll ? ` · ${activeDraft.entryDll}` : ''}
                </div>
                <div className="text-xs text-[#F25C8E]">
                  {visLabels[activeDraft.visibility]}
                  {activeDraft.tags.length > 0 ? ` · ${activeDraft.tags.join(' · ')}` : ''}
                </div>
              </div>

              <div className="max-h-44 overflow-y-auto pr-2 pe-scroll text-xs text-white/80 leading-relaxed whitespace-pre-wrap border-y border-white/10 py-3">
                {activeDraft.description || t.noDescription}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onLoadDraft(activeDraft)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/70 text-white transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t.openInPublisher}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {activeDraft.publishedFileId ? (
                    <a
                      href={`https://steamcommunity.com/sharedfiles/filedetails/?id=${activeDraft.publishedFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white whitespace-nowrap"
                    >
                      {t.openInSteam}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center justify-center px-3 py-2 text-xs rounded-lg bg-[#1A0E23] border border-white/5 text-white/35 whitespace-nowrap">
                      {t.noSteamId}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onDeleteDraft(activeDraft.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#342042] hover:bg-red-900/50 border border-white/10 text-white/85 hover:text-white whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t.delete}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

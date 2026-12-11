import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  Save,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  ModDraft,
  ModFolderSummary,
  PE_WORKSHOP_TAGS,
  PublishEngine,
  VISIBILITY_OPTIONS,
  WorkshopVisibility,
} from '../types/workshop';
import {
  downloadTextFile,
  formatBytes,
  generateSteamCmdBat,
  generateWorkshopVdf,
} from '../utils/vdfGenerator';
import { scanDataTransfer, scanFileList } from '../utils/modScanner';
import { UI_TEXT, VISIBILITY_LABELS } from '../utils/i18n';

interface PublishWorkspaceProps {
  draft: ModDraft;
  onChangeDraft: (next: ModDraft) => void;
  onSaveDraft: (draft: ModDraft) => void;
  folderSummary: ModFolderSummary | null;
  onFolderScanned: (summary: ModFolderSummary) => void;
  settings: AppSettings;
  onSwitchToDesktopBuild: () => void;
}

const PREVIEW_MAX_BYTES = 1024 * 1024;

export const PublishWorkspace: React.FC<PublishWorkspaceProps> = ({
  draft,
  onChangeDraft,
  onSaveDraft,
  folderSummary,
  onFolderScanned,
  settings,
  onSwitchToDesktopBuild,
}) => {
  const [publishMode, setPublishMode] = useState<'new' | 'update'>(
    draft.publishedFileId ? 'update' : 'new'
  );
  const [engine, setEngine] = useState<PublishEngine>(settings.defaultEngine);
  const [isDraggingFolder, setIsDraggingFolder] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishLogs, setPublishLogs] = useState<string[]>([]);
  const [publishStatus, setPublishStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
    url?: string;
  }>({ type: 'idle' });
  const [copiedVdf, setCopiedVdf] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showVdfCode, setShowVdfCode] = useState(false);

  const folderInputRef = useRef<HTMLInputElement>(null);
  const previewInputRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  const lang = settings.language || 'ru';
  const t = UI_TEXT[lang].publish;
  const visLabels = VISIBILITY_LABELS[lang];
  const isDesktop = Boolean(window.electronAPI?.isDesktop);

  const applyScannedSummary = (summary: ModFolderSummary) => {
    onFolderScanned(summary);
    const updates: Partial<ModDraft> = {
      contentFolderPath: summary.folderPath,
    };

    if (summary.detectedDllName) {
      updates.entryDll = summary.detectedDllName;
    }

    if (settings.autoReadManifest && summary.detectedManifest) {
      const m = summary.detectedManifest;
      if (typeof m.title === 'string' && m.title.trim()) updates.title = m.title.trim();
      else if (typeof m.name === 'string' && m.name.trim()) updates.title = m.name.trim();

      if (typeof m.description === 'string' && m.description.trim()) {
        updates.description = m.description.trim();
      }
      if (typeof m.version === 'string' && m.version.trim()) {
        updates.modVersion = m.version.trim();
      }
      if (typeof m.gameVersion === 'string' && m.gameVersion.trim()) {
        updates.gameVersion = m.gameVersion.trim();
      }
      if (Array.isArray(m.tags)) {
        const validTags = m.tags.filter((tg): tg is string => typeof tg === 'string').slice(0, 5);
        if (validTags.length > 0) updates.tags = validTags;
      }
      if (typeof m.workshopId === 'string' || typeof m.publishedFileId === 'string') {
        const foundId = String(m.workshopId || m.publishedFileId).trim();
        if (/^\d+$/.test(foundId)) {
          updates.publishedFileId = foundId;
          setPublishMode('update');
        }
      }
    }

    if (summary.detectedPreviewDataUrl && !draft.previewDataUrl) {
      updates.previewDataUrl = summary.detectedPreviewDataUrl;
      updates.previewSize = summary.detectedPreviewSize;
      updates.previewImagePath = summary.detectedPreviewName
        ? `${summary.folderPath}\\${summary.detectedPreviewName}`
        : draft.previewImagePath;
    }

    onChangeDraft({ ...draft, ...updates });
  };

  const handleSelectFolder = async () => {
    if (window.electronAPI?.isDesktop) {
      const selected = await window.electronAPI.selectModFolder();
      if (!selected) return;
      const scanned = await window.electronAPI.scanModFolder(selected);
      const rootDll = scanned.files.find(
        (f) => !f.relativePath.includes('/') && f.extension === '.dll'
      );
      applyScannedSummary({
        folderName: scanned.folderName,
        folderPath: scanned.folderPath,
        totalSize: scanned.totalSize,
        fileCount: scanned.fileCount,
        files: scanned.files,
        detectedManifest: scanned.detectedManifest || null,
        detectedPreviewDataUrl: null,
        detectedPreviewSize: null,
        detectedPreviewName: scanned.detectedPreviewPath || null,
        detectedDllName: rootDll?.name || null,
      });
      return;
    }
    folderInputRef.current?.click();
  };

  const handleBrowserFolderChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const summary = await scanFileList(files);
    applyScannedSummary(summary);
    e.target.value = '';
  };

  const handleFolderDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFolder(false);
    const summary = await scanDataTransfer(e.dataTransfer);
    if (summary) applyScannedSummary(summary);
  };

  const handleSelectPreview = async () => {
    if (window.electronAPI?.isDesktop) {
      const picked = await window.electronAPI.selectPreviewImage();
      if (!picked) return;
      onChangeDraft({
        ...draft,
        previewImagePath: picked.path,
        previewDataUrl: picked.dataUrl,
        previewSize: picked.size,
      });
      return;
    }
    previewInputRef.current?.click();
  };

  const handleBrowserPreviewChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeDraft({
        ...draft,
        previewImagePath: file.name,
        previewDataUrl: String(reader.result || ''),
        previewSize: file.size,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleTag = (tag: string) => {
    const exists = draft.tags.includes(tag);
    if (exists) {
      onChangeDraft({ ...draft, tags: draft.tags.filter((tg) => tg !== tag) });
    } else if (draft.tags.length < 5) {
      onChangeDraft({ ...draft, tags: [...draft.tags, tag] });
    }
  };

  const insertBbCode = (openTag: string, closeTag: string) => {
    const el = descriptionRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const value = draft.description;
    const selected = value.slice(start, end) || (lang === 'en' ? 'text' : 'текст');
    const next = value.slice(0, start) + openTag + selected + closeTag + value.slice(end);
    onChangeDraft({ ...draft, description: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + openTag.length, start + openTag.length + selected.length);
    });
  };

  const vdfContent = generateWorkshopVdf({
    appId: settings.appId,
    publishedFileId: publishMode === 'update' ? draft.publishedFileId : '0',
    contentFolder: draft.contentFolderPath,
    previewFile: draft.previewImagePath,
    visibility: draft.visibility,
    title: draft.title,
    description: draft.description,
    changeNote: draft.changeNote,
  });

  const previewTooLarge = (draft.previewSize || 0) > PREVIEW_MAX_BYTES;
  const isUpdateIdValid = publishMode === 'new' || /^\d{6,}$/.test(draft.publishedFileId.trim());
  const hasTitle = draft.title.trim().length > 0;
  const hasFolder = draft.contentFolderPath.trim().length > 0;
  const isReadyToPublish = hasTitle && hasFolder && isUpdateIdValid && !previewTooLarge;

  const handleCopyVdf = async () => {
    await navigator.clipboard.writeText(vdfContent);
    setCopiedVdf(true);
    setTimeout(() => setCopiedVdf(false), 1800);
  };

  const handleDownloadVdfBundle = () => {
    downloadTextFile('workshop.vdf', vdfContent);
    downloadTextFile(
      'publish_steamcmd.bat',
      generateSteamCmdBat(settings.steamCmdPath, settings.steamUsername)
    );
  };

  const handleSave = () => {
    onSaveDraft({
      ...draft,
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleDesktopPublish = async () => {
    if (!window.electronAPI?.isDesktop) return;
    setIsPublishing(true);
    setPublishLogs([t.publishStartLog]);
    setPublishStatus({ type: 'idle' });

    const unsubscribe = window.electronAPI.onPublishLog((line) => {
      setPublishLogs((prev) => [...prev, line]);
    });

    try {
      const result = await window.electronAPI.publishWorkshopItem({
        engine,
        appId: settings.appId,
        publishedFileId: publishMode === 'update' ? draft.publishedFileId.trim() : undefined,
        contentFolder: draft.contentFolderPath.trim(),
        previewFile: draft.previewImagePath.trim(),
        title: draft.title.trim(),
        description: draft.description,
        tags: draft.tags,
        visibility: draft.visibility,
        changeNote: draft.changeNote.trim() || 'Update',
        steamCmdPath: settings.steamCmdPath,
        steamUsername: settings.steamUsername,
      });

      if (result.success) {
        const updatedDraft: ModDraft = {
          ...draft,
          publishedFileId: result.publishedFileId || draft.publishedFileId,
          workshopUrl: result.workshopUrl || draft.workshopUrl,
          lastPublishedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        onChangeDraft(updatedDraft);
        onSaveDraft(updatedDraft);
        setPublishStatus({
          type: 'success',
          message: `${t.publishOk} (ID: ${result.publishedFileId || '—'})`,
          url: result.workshopUrl,
        });
      } else {
        setPublishStatus({
          type: 'error',
          message: result.error || t.publishErr,
        });
      }
    } finally {
      unsubscribe();
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={folderInputRef}
        type="file"
        className="hidden"
        webkitdirectory=""
        multiple
        onChange={handleBrowserFolderChange}
      />
      <input
        ref={previewInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        onChange={handleBrowserPreviewChange}
      />

      {/* Game-style sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label={t.newMode}
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#23142E]/90 border border-white/10"
          >
            <button
              type="button"
              onClick={() => setPublishMode('new')}
              className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 ${
                publishMode === 'new'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {t.newMode}
            </button>
            <button
              type="button"
              onClick={() => setPublishMode('update')}
              className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 ${
                publishMode === 'update'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {t.updateMode}
            </button>
          </div>

          <div
            role="group"
            aria-label={t.sdkEngine}
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#23142E]/90 border border-white/10"
          >
            <button
              type="button"
              onClick={() => setEngine('steamworks')}
              className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 ${
                engine === 'steamworks'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {t.sdkEngine}
            </button>
            <button
              type="button"
              onClick={() => setEngine('steamcmd')}
              className={`px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 ${
                engine === 'steamcmd'
                  ? 'bg-[#542547] text-white border-b-2 border-[#F25C8E]'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {t.cmdEngine}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#301E3D] hover:bg-[#412854] border border-white/10 text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5 text-[#F25C8E]" />
          {savedNotice ? t.savedDraft : t.saveDraft}
        </button>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Mod Folder Card */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFolder(true);
            }}
            onDragLeave={() => setIsDraggingFolder(false)}
            onDrop={handleFolderDrop}
            className={`rounded-xl border p-5 transition-colors backdrop-blur-md ${
              isDraggingFolder
                ? 'border-[#F25C8E] bg-[#3B1B3B]/90'
                : 'border-white/10 bg-[#23142E]/88'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-sm font-semibold text-white">{t.modFolder}</div>
                {folderSummary ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
                    <span className="font-mono text-[#E5A93C] truncate max-w-sm">
                      {folderSummary.folderPath}
                    </span>
                    <span className="text-white/40" aria-hidden="true">·</span>
                    <span className="text-white/80">
                      {folderSummary.fileCount} {t.filesCount}
                    </span>
                    <span className="text-white/40" aria-hidden="true">·</span>
                    <span className="text-white/80">
                      {formatBytes(folderSummary.totalSize, lang)}
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-white/55">{t.dropHint}</p>
                )}
              </div>

              <button
                type="button"
                onClick={handleSelectFolder}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#392248] hover:bg-[#4E2C61] border border-white/15 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-4 h-4 text-[#F25C8E]" />
                {t.selectFolder}
              </button>
            </div>

            <div className="mt-4 pt-3.5 border-t border-white/10">
              <label className="block text-xs text-white/65 mb-1.5">{t.folderPath}</label>
              <input
                type="text"
                value={draft.contentFolderPath}
                onChange={(e) => onChangeDraft({ ...draft, contentFolderPath: e.target.value })}
                placeholder="C:\Games\Project Exhibitionist\Mods\MyMod"
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
              />
            </div>
          </div>

          {/* Metadata Form Card */}
          <div className="rounded-xl border border-white/10 bg-[#23142E]/88 backdrop-blur-md p-5 space-y-4">
            {publishMode === 'update' && (
              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.workshopId}</label>
                <input
                  type="text"
                  value={draft.publishedFileId}
                  onChange={(e) => onChangeDraft({ ...draft, publishedFileId: e.target.value })}
                  placeholder="3421890412"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
                />
                {!isUpdateIdValid && (
                  <p className="mt-1.5 text-xs text-[#E5A93C] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {t.invalidId}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs text-white/75 mb-1.5">{t.title}</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => onChangeDraft({ ...draft, title: e.target.value })}
                maxLength={128}
                placeholder="Ciel Outfit Pack"
                className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.version}</label>
                <input
                  type="text"
                  value={draft.modVersion}
                  onChange={(e) => onChangeDraft({ ...draft, modVersion: e.target.value })}
                  placeholder="1.0.0"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
                />
              </div>
              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.gameVersion}</label>
                <input
                  type="text"
                  value={draft.gameVersion}
                  onChange={(e) => onChangeDraft({ ...draft, gameVersion: e.target.value })}
                  placeholder="2.0.0"
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
                />
              </div>
              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.dllFile}</label>
                <input
                  type="text"
                  value={draft.entryDll}
                  onChange={(e) => onChangeDraft({ ...draft, entryDll: e.target.value })}
                  placeholder="MyMod.dll"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs text-white/75">{t.description}</label>
                <div className="flex items-center gap-1">
                  {[
                    { label: 'H1', open: '[h1]', close: '[/h1]' },
                    { label: 'B', open: '[b]', close: '[/b]' },
                    { label: 'List', open: '[list]\n[*] ', close: '\n[/list]' },
                    { label: 'URL', open: '[url=https://]', close: '[/url]' },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => insertBbCode(btn.open, btn.close)}
                      className="px-2 py-0.5 text-[11px] font-mono rounded border border-white/15 bg-[#150B1D] text-white/80 hover:border-[#F25C8E] hover:text-white whitespace-nowrap shrink-0"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                ref={descriptionRef}
                rows={5}
                value={draft.description}
                onChange={(e) => onChangeDraft({ ...draft, description: e.target.value })}
                placeholder={t.descriptionPlaceholder}
                className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E] resize-y pe-scroll"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-white/75">{t.tags}</label>
                <span className="text-xs text-[#E5A93C] tabular-nums">
                  {draft.tags.length} / 5
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PE_WORKSHOP_TAGS.map((tag) => {
                  const active = draft.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#542547] border-[#F25C8E] text-white'
                          : 'bg-[#150B1D] border-white/10 text-white/70 hover:text-white hover:border-white/25'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.visibility}</label>
                <select
                  value={draft.visibility}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      visibility: Number(e.target.value) as WorkshopVisibility,
                    })
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white focus:outline-none focus:border-[#F25C8E]"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {visLabels[opt.value]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-white/75 mb-1.5">{t.changeNote}</label>
                <input
                  type="text"
                  value={draft.changeNote}
                  onChange={(e) => onChangeDraft({ ...draft, changeNote: e.target.value })}
                  placeholder={t.changeNotePlaceholder}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-white/10 bg-[#150B1D] text-white placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: In-Game Inspector Card */}
        <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#23142E]/92 backdrop-blur-md p-5 space-y-4 lg:sticky lg:top-6">
          <div className="rounded-lg bg-[#160B1E] border border-white/10 p-3 space-y-2.5">
            <div className="aspect-video w-full overflow-hidden rounded-md bg-[#110817] flex items-center justify-center relative">
              {draft.previewDataUrl ? (
                <img
                  src={draft.previewDataUrl}
                  alt={t.coverBtn}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center px-4">
                  <ImageIcon className="w-8 h-8 mx-auto text-white/25 mb-1.5" />
                  <p className="text-xs text-white/45">{t.coverLimit}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={draft.previewImagePath}
                onChange={(e) => onChangeDraft({ ...draft, previewImagePath: e.target.value })}
                placeholder="preview.png"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono rounded-md border border-white/10 bg-[#100716] text-white/85 placeholder:text-white/30 focus:outline-none focus:border-[#F25C8E]"
              />
              <button
                type="button"
                onClick={handleSelectPreview}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#342042] hover:bg-[#492A5B] border border-white/10 text-white whitespace-nowrap shrink-0"
              >
                {t.coverBtn}
              </button>
            </div>

            {draft.previewSize !== null && (
              <div
                className={`text-xs flex items-center gap-1.5 tabular-nums ${
                  previewTooLarge ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {previewTooLarge ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {formatBytes(draft.previewSize, lang)} — {t.coverTooBig}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {formatBytes(draft.previewSize, lang)}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-bold text-white leading-tight break-words">
              {draft.title.trim() || t.defaultTitle}
            </h3>
            <div className="text-xs font-medium text-[#E5A93C] tabular-nums">
              v{draft.modVersion || '1.0.0'} · {t.forGame} {draft.gameVersion || '2.0.0'}
              {draft.entryDll ? ` · ${draft.entryDll}` : ''}
            </div>
            {isReadyToPublish && (
              <div className="text-xs font-medium text-[#F25C8E]">
                {publishMode === 'update'
                  ? `${t.readyUpdate} ${draft.publishedFileId}`
                  : t.readyPublish}
              </div>
            )}
          </div>

          {draft.description.trim() && (
            <div className="max-h-36 overflow-y-auto pr-2 pe-scroll text-xs text-white/75 leading-relaxed whitespace-pre-wrap border-y border-white/10 py-3">
              {draft.description}
            </div>
          )}

          {/* Stacked dark-plum game action buttons */}
          <div className="space-y-2.5 pt-1">
            {isDesktop ? (
              <button
                type="button"
                disabled={!isReadyToPublish || isPublishing}
                onClick={handleDesktopPublish}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/70 disabled:opacity-45 disabled:cursor-not-allowed text-white transition-colors whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                {isPublishing
                  ? t.uploading
                  : publishMode === 'update'
                    ? t.btnUpdateSteam
                    : t.btnPublishSteam}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSwitchToDesktopBuild}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold tracking-wide rounded-lg bg-[#542547] hover:bg-[#6B2D59] border border-[#F25C8E]/70 text-white transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                {t.btnBuildExe}
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadVdfBundle}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-wide rounded-lg bg-[#342042] hover:bg-[#472B59] border border-white/10 text-white transition-colors whitespace-nowrap"
            >
              <Terminal className="w-3.5 h-3.5 text-[#F25C8E]" />
              {t.btnExportVdf}
            </button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowVdfCode((v) => !v)}
                className="text-xs text-white/60 hover:text-white underline"
              >
                {showVdfCode ? t.hideVdf : t.showVdf}
              </button>
              <button
                type="button"
                onClick={handleCopyVdf}
                className="inline-flex items-center gap-1 text-xs text-[#F25C8E] hover:underline whitespace-nowrap"
              >
                <Copy className="w-3 h-3" />
                {copiedVdf ? t.copied : t.copyVdf}
              </button>
            </div>

            {showVdfCode && (
              <pre className="p-3 rounded-lg bg-[#120819] border border-white/10 text-white/80 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {vdfContent}
              </pre>
            )}

            {publishLogs.length > 0 && (
              <div className="pt-2 space-y-2">
                <pre className="max-h-40 overflow-y-auto p-3 rounded-lg bg-[#120819] border border-white/10 text-white/80 text-[11px] font-mono leading-relaxed pe-scroll">
                  {publishLogs.join('\n')}
                </pre>
                {publishStatus.type !== 'idle' && (
                  <div
                    className={`text-xs flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                      publishStatus.type === 'success'
                        ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-400/40 bg-red-500/10 text-red-300'
                    }`}
                  >
                    <span>{publishStatus.message}</span>
                    {publishStatus.url && (
                      <button
                        type="button"
                        onClick={() => window.electronAPI?.openExternalUrl(publishStatus.url!)}
                        className="inline-flex items-center gap-1 font-semibold underline shrink-0"
                      >
                        {t.openLink}
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

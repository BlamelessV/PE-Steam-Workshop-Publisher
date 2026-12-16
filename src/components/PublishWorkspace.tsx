import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ChartNoAxesColumn, Check, CircleAlert, FileCheck2, FolderOpen,
  ImagePlus, LoaderCircle, Lock, Plus, RefreshCw, Save, TriangleAlert, X,
} from 'lucide-react';
import { normalizeWorkshopId, PREVIEW_MAX_BYTES } from '../../electron/manifest';
import type { AppSettings, ModDraft, ModFolderSummary, WorkshopVisibility } from '../types/workshop';
import { applyFolder, checkFolder, itemUrl } from '../utils/drafts';
import { formatBytes, translate, visibilityKeys } from '../utils/i18n';
import { readFileAsDataUrl, scanDataTransfer, scanFileList } from '../utils/modScanner';
import { WorkshopLink } from './Dialog';
import { byteLength, ModDetails } from './ModDetails';
import { PublishDialog } from './PublishDialog';
import { SizeAnalyzerView } from './SizeAnalyzerView';

interface Props {
  initial: ModDraft;
  settings: AppSettings;
  dirty: boolean;
  onBusy: (busy: boolean) => void;
  onDirty: (dirty: boolean) => void;
  onNew: () => void;
  onSave: (draft: ModDraft) => boolean;
}

export function PublishWorkspace({ initial, settings, dirty, onBusy, onDirty, onNew, onSave }: Props) {
  const api = window.electronAPI?.isDesktop ? window.electronAPI : undefined;
  const [draft, setDraft] = useState(initial);
  const [scan, setScan] = useState<ModFolderSummary | null>(null);
  const [scanning, setScanning] = useState(false);
  const [readingCover, setReadingCover] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [scanError, setScanError] = useState('');
  const [coverError, setCoverError] = useState('');
  const [checking, setChecking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dialog, setDialog] = useState<'review' | 'files' | null>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const previewInput = useRef<HTMLInputElement>(null);
  const lang = settings.language;
  const t = translate(lang);
  const busy = scanning || readingCover;
  const id = normalizeWorkshopId(draft.publishedFileId);

  function update(patch: Partial<ModDraft>) {
    setDraft(current => ({ ...current, ...patch }));
    setSaved(false);
    onDirty(true);
  }

  function record(next: ModDraft) {
    setDraft(next);
    const success = onSave(next);
    setSaved(success);
    onDirty(!success);
    return success;
  }

  async function loadFolder(read: () => Promise<ModFolderSummary | null>) {
    if (busy) return;
    onBusy(true);
    setScanning(true);
    setDragging(false);
    setScanError('');
    try {
      const result = await read();
      if (!result) return;
      setScan({ ...result, scanLanguage: lang });
      setCoverError('');
      update(applyFolder(draft, result, settings.autoReadManifest, scan));
    } catch (error) {
      // A stale scan must never qualify a missing or unreadable folder for publication.
      setScan(null);
      setScanError(api && error instanceof Error ? error.message : t('scanError'));
    } finally {
      setScanning(false);
      onBusy(false);
    }
  }

  function chooseFolder() {
    if (!api) return folderInput.current?.click();
    void loadFolder(async () => {
      const path = await api.selectModFolder(lang);
      return path ? api.scanModFolder(path, lang) : null;
    });
  }

  function drop(data: DataTransfer) {
    setDragging(false);
    if (busy) return;
    if (data.items.length !== 1 || !data.items[0].webkitGetAsEntry?.()?.isDirectory) {
      setScanError(t('dropError'));
      return;
    }
    void loadFolder(async () => {
      if (api) return api.scanModFolder(api.getPathForFile(data.files[0]), lang);
      const result = await scanDataTransfer(data);
      if (!result) throw new Error(t('dropError'));
      return result;
    });
  }

  async function chooseCover(file?: File) {
    if (!file && !api) return previewInput.current?.click();
    onBusy(true);
    setReadingCover(true);
    setCoverError('');
    try {
      if (file && (!/\.(?:png|jpe?g|gif|webp)$/i.test(file.name) || !file.size || file.size >= PREVIEW_MAX_BYTES)) {
        setCoverError(t('previewError'));
        return;
      }
      const picked = file ? { path: file.name, size: file.size, dataUrl: await readFileAsDataUrl(file) }
        : await api!.selectPreviewImage(lang);
      if (!picked) return;
      if (picked.size >= PREVIEW_MAX_BYTES) {
        setCoverError(t('previewError'));
        return;
      }
      update({ previewImagePath: picked.path, previewSize: picked.size, previewDataUrl: picked.dataUrl });
    } catch (error) {
      setCoverError(api && error instanceof Error ? error.message : t('previewReadError'));
    } finally {
      setReadingCover(false);
      onBusy(false);
    }
  }

  const validation = useMemo(() => scan ? checkFolder(scan, lang) : { errors: [], warnings: [] }, [scan, lang]);
  const issues = [...validation.errors];
  if (!scan && checking) issues.push(t('requiredFolder'));
  if (!draft.title.trim() && checking) issues.push(t('requiredTitle'));
  if (draft.publishedFileId.trim() && !id) issues.push(t('invalidId'));
  if (byteLength(draft.title) > 128) issues.push(t('title') + ': ' + byteLength(draft.title) + ' / 128 ' + t('bytes'));
  if (byteLength(draft.description) > 7999) issues.push(t('description') + ': ' + byteLength(draft.description) + ' / 7999 ' + t('bytes'));
  if (draft.tags.length > 5 || byteLength(draft.tags.join(',')) > 1024) issues.push(t('badTags'));
  if (draft.previewImagePath && (!draft.previewSize || draft.previewSize >= PREVIEW_MAX_BYTES)) issues.push(t('previewError'));
  const dependencies = scan?.detectedManifest?.requiredWorkshopItems;
  if (id && Array.isArray(dependencies) && dependencies.some(item => normalizeWorkshopId(item) === id)) issues.push(t('selfDependency'));

  const cover = draft.previewImagePath;
  const imageLabel = t(cover ? 'changeCover' : 'addCover');
  const folder = scan?.folderPath || draft.contentFolderPath;

  return (
    <>
      <div className="page-title row">
        <h1>{t(id ? 'edit' : 'create')}</h1>
        <div className="row">
          {(dirty || initial.contentFolderPath || saved) && <button className="ghost" disabled={busy} onClick={onNew}>
            <Plus />{t('newMod')}
          </button>}
          <button disabled={busy} onClick={() => record({ ...draft, updatedAt: new Date().toISOString() })}>
            {saved ? <Check className="success" /> : <Save />}{t(saved ? 'saved' : 'saveDraft')}
          </button>
        </div>
      </div>
      <fieldset disabled={busy} className="workspace">
        <div className="content">
          <input type="file" ref={folderInput} hidden multiple {...{ webkitdirectory: '' }}
            onChange={event => {
              const files = event.target.files;
              if (files?.length) void loadFolder(() => scanFileList(files));
              event.target.value = '';
            }} />
          <div className={'folder row' + (dragging ? ' dragging' : '') + (scan ? ' selected' : '')}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false); }}
            onDrop={event => { event.preventDefault(); drop(event.dataTransfer); }}>
            <button className="pick-folder" onClick={chooseFolder} title={folder || t('pickFolder')}>
              <span className="folder-icon">{scanning ? <LoaderCircle className="spin" /> : <FolderOpen />}</span>
              <span>
                <strong>{scanning ? t('loading') : dragging ? t('dragActive') : scan ? scan.folderName : t('pickFolder')}</strong>
                <small>{scan ? [formatBytes(scan.totalSize, lang), scan.detectedDllName, t('changeFolder')].filter(Boolean).join(' · ')
                  : folder || t('dragFolder')}</small>
              </span>
            </button>
            {scan && <button onClick={() => setDialog('files')}><ChartNoAxesColumn />{t('files')} · {scan.fileCount}</button>}
            {folder && api && <button className={scan ? 'icon' : ''} title={t('refresh')} aria-label={t('refresh')}
              onClick={() => loadFolder(() => api.scanModFolder(folder, lang))}><RefreshCw />{!scan && t('refresh')}</button>}
          </div>
          {scanError && <p role="alert" className="notice error"><TriangleAlert />{scanError}</p>}
          {validation.warnings.map(message => <p className="notice warning" key={message}><TriangleAlert />{message}</p>)}
          <ModDetails draft={draft} update={update} lang={lang} />
        </div>
        <aside className="panel sidebar">
          <div className="row workshop-title"><h2>Steam Workshop</h2><small>Steamworks SDK</small></div>
          <div className="cover-wrap">
            <input ref={previewInput} type="file" accept=".png,.jpg,.jpeg,.gif,.webp" hidden
              onChange={event => {
                const file = event.target.files?.[0];
                if (file) void chooseCover(file);
                event.target.value = '';
              }} />
            <button className="cover" onClick={() => chooseCover()} aria-label={imageLabel}>
              {draft.previewDataUrl && <img src={draft.previewDataUrl} alt={t('preview')}
                onError={() => setCoverError(t('previewReadError'))} />}
              <span><ImagePlus />{imageLabel}</span>
            </button>
            {cover && <button className="icon remove-cover" title={t('removeCover')} aria-label={t('removeCover')}
              onClick={() => {
                setCoverError('');
                update({ previewImagePath: '', previewDataUrl: null, previewSize: null });
              }}><X /></button>}
          </div>
          <small className="cover-hint" title={cover}>
            {cover ? cover.split(/[\\/]/).pop() + ' · ' + formatBytes(draft.previewSize || 0, lang) : t('coverHint')}
          </small>
          {coverError && <p className="error" role="alert">{coverError}</p>}
          <label>
            <span>{t('visibility')}</span>
            <div className="visibility">
              {draft.visibility === 2 && <Lock size={16} />}
              <select value={draft.visibility}
                onChange={event => update({ visibility: Number(event.target.value) as WorkshopVisibility })}>
                {visibilityKeys.map((key, index) => <option key={key} value={index}>{t(key)}</option>)}
              </select>
            </div>
          </label>
          <div>
            <div className="row">
              <label htmlFor="workshopId">Workshop ID</label>
              {id && <WorkshopLink href={itemUrl(id)}>{t('viewItem')}</WorkshopLink>}
            </div>
            <input id="workshopId" inputMode="numeric" placeholder={t('workshopIdHint')}
              value={draft.publishedFileId} onChange={event => update({
                publishedFileId: event.target.value.trim(), lastPublishedAt: null, workshopUrl: null,
              })} />
          </div>
          <div className="review">
            {issues.length > 0 && <div role="alert">
              {issues.map(message => <p className="notice error" key={message}><CircleAlert />{message}</p>)}
            </div>}
            <button className="primary full" onClick={() => {
              setChecking(true);
              if (scan && draft.title.trim() && !issues.length) setDialog('review');
            }}>
              {!api && <FileCheck2 />}{t(api ? 'review' : 'check')}<ArrowRight />
            </button>
            {!api && <small>{t('offline')}</small>}
          </div>
        </aside>
      </fieldset>
      {dialog === 'files' && scan && <SizeAnalyzerView scan={scan} lang={lang} onClose={() => setDialog(null)} />}
      {dialog === 'review' && scan && <PublishDialog draft={draft} scan={scan} lang={lang}
        warnings={validation.warnings} onBusy={onBusy} onRecord={record} onClose={() => setDialog(null)} />}
    </>
  );
}

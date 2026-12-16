import { useRef, useState } from 'react';
import { CircleAlert, CircleCheck, LoaderCircle, UploadCloud } from 'lucide-react';
import { normalizeWorkshopId, PE_APP_ID } from '../../electron/manifest';
import type { ModDraft, ModFolderSummary, PublishResult } from '../types/workshop';
import { itemUrl } from '../utils/drafts';
import { formatBytes, translate, visibilityKeys, type Language } from '../utils/i18n';
import { Dialog, WorkshopLink } from './Dialog';

export function PublishDialog({ draft, scan, lang, warnings, onBusy, onRecord, onClose }: {
  draft: ModDraft;
  scan: ModFolderSummary;
  lang: Language;
  warnings: string[];
  onBusy: (busy: boolean) => void;
  onRecord: (draft: ModDraft) => boolean;
  onClose: () => void;
}) {
  const api = window.electronAPI;
  const [lines, setLines] = useState<string[]>([]);
  const [result, setResult] = useState<PublishResult | null>(null);
  const [pending, setPending] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const sent = useRef(false);
  const id = normalizeWorkshopId(draft.publishedFileId);
  const t = translate(lang);

  async function publish() {
    if (!api?.isDesktop || sent.current) return;
    sent.current = true;
    setPending(true);
    onBusy(true);
    let release: (() => void) | undefined;
    try {
      release = api.onPublishLog(line => setLines(previous => [...previous.slice(-299), line]));
      const response = await api.publishWorkshopItem({
        appId: PE_APP_ID, language: lang,
        publishedFileId: id || undefined,
        contentFolder: scan.folderPath,
        previewFile: draft.previewImagePath,
        title: draft.title.trim(),
        description: draft.description,
        tags: draft.tags,
        visibility: draft.visibility,
        changeNote: draft.changeNote.trim(),
      });
      const recordedId = normalizeWorkshopId(response.publishedFileId) || id;
      // The SDK can allocate a new item before submitting its content fails.
      // Keep that ID for the retry instead of creating a second item.
      if (recordedId) {
        const updatedAt = new Date().toISOString();
        const saved = onRecord({
          ...draft, publishedFileId: recordedId, workshopUrl: itemUrl(recordedId), updatedAt,
          lastPublishedAt: response.success ? updatedAt : draft.lastPublishedAt,
        });
        setStorageFailed(!saved);
      }
      setResult(response.success && !recordedId ? { ...response, success: false, error: t('missingId') } : response);
    } catch (error) {
      setResult({ success: false, error: String(error) });
    } finally {
      release?.();
      onBusy(false);
      setPending(false);
    }
  }

  const title = result ? t(result.success ? 'success' : 'failed') : pending ? t('sending')
    : !api?.isDesktop ? t('ready') : t(id ? 'confirmUpdate' : 'confirmNew');

  return (
    <Dialog title={title} lang={lang} onClose={pending ? undefined : onClose}>
      {!result && <p>{t(api?.isDesktop ? 'confirmHint' : 'offline')}</p>}
      <dl>
        <dt>{t('title')}</dt><dd>{draft.title}</dd>
        {id && <><dt>Workshop ID</dt><dd><WorkshopLink href={itemUrl(id)}>{id}</WorkshopLink></dd></>}
        <dt>{t('visibility')}</dt><dd>{t(visibilityKeys[draft.visibility])}</dd>
        <dt>{t('folder')}</dt><dd>{scan.folderPath}</dd>
        <dt>{t('files')}</dt><dd>{scan.fileCount} · {formatBytes(scan.totalSize, lang)}</dd>
        {draft.previewImagePath && <><dt>{t('preview')}</dt><dd>{draft.previewImagePath}</dd></>}
      </dl>
      {!result && warnings.map(message => <p className="warning" key={message}>{message}</p>)}
      {result && <div role="status" className={'notice ' + (result.success ? 'success' : 'error')}>
        {result.success ? <CircleCheck /> : <CircleAlert />}
        {result.success ? t('success') : result.error || t('failed')}
      </div>}
      {storageFailed && <p className="error">{t('saveError')}</p>}
      {result?.needsToAcceptAgreement &&
        <WorkshopLink href="https://steamcommunity.com/sharedfiles/workshoplegalagreement">{t('agreement')}</WorkshopLink>}
      {!!lines.length && <details open={pending || !result?.success}>
        <summary>{t('log')}</summary>
        <pre role="log">{lines.join('\n')}</pre>
      </details>}
      <div className="row actions">
        {result || !api?.isDesktop ? (
          <button className="primary" onClick={onClose}>{t('close')}</button>
        ) : (
          <>
            <button disabled={pending} onClick={onClose}>{t('cancel')}</button>
            <button className="primary" disabled={pending} onClick={publish}>
              {pending ? <LoaderCircle className="spin" /> : <UploadCloud />}
              {pending ? t('sending') : t(id ? 'update' : 'send')}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

import { useState } from 'react';
import { Box, Plus, Search, Trash2 } from 'lucide-react';
import { normalizeWorkshopId } from '../../electron/manifest';
import type { ModDraft } from '../types/workshop';
import { emptyDraft, itemUrl } from '../utils/drafts';
import { translate, type Language } from '../utils/i18n';
import { Dialog, WorkshopLink } from './Dialog';

export function DraftsLibraryView({ drafts, lang, onOpen, onDelete }: {
  drafts: ModDraft[];
  lang: Language;
  onOpen: (draft: ModDraft) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [deleting, setDeleting] = useState<ModDraft | null>(null);
  const t = translate(lang);
  const query = search.trim().toLowerCase();
  const matches = drafts.filter(draft => {
    const linked = Boolean(normalizeWorkshopId(draft.publishedFileId));
    if (filter !== 'all' && linked !== (filter === 'linked')) return false;
    return [draft.title, draft.publishedFileId, ...draft.tags].some(field => field.toLowerCase().includes(query));
  });

  return (
    <>
      <div className="page-title row">
        <h1>{t('library')}</h1>
        <button className="primary" onClick={() => onOpen(emptyDraft())}><Plus />{t('newMod')}</button>
      </div>
      {!drafts.length ? (
        <div className="empty panel"><Box size={46} /><h2>{t('empty')}</h2><p>{t('emptyHint')}</p></div>
      ) : (
        <>
          <div className="row filters">
            <label className="search"><Search /><input type="search" value={search} placeholder={t('searchMods')}
              aria-label={t('searchMods')} onChange={event => setSearch(event.target.value)} /></label>
            <select aria-label={t('library')} value={filter} onChange={event => setFilter(event.target.value)}>
              {(['all', 'linked', 'local'] as const).map(mode => <option key={mode} value={mode}>{t(mode)}</option>)}
            </select>
          </div>
          {!matches.length && <p>{t('noResults')}</p>}
          <div className="drafts">
            {matches.map(draft => (
              <article className="row panel" key={draft.id}>
                <button className="open-draft" onClick={() => onOpen(draft)}>
                  {draft.previewDataUrl ? <img alt="" src={draft.previewDataUrl} /> : <Box />}
                  <span><strong>{draft.title || t('untitled')}</strong>
                    <small>{[draft.modVersion, draft.gameVersion, new Date(draft.updatedAt).toLocaleDateString(lang)]
                      .filter(Boolean).join(' · ')}</small>
                  </span>
                </button>
                {normalizeWorkshopId(draft.publishedFileId) &&
                  <WorkshopLink href={itemUrl(draft.publishedFileId)}>#{draft.publishedFileId}</WorkshopLink>}
                <button className="icon delete" onClick={() => setDeleting(draft)}
                  aria-label={t('delete') + ': ' + (draft.title || t('untitled'))} title={t('delete')}><Trash2 /></button>
              </article>
            ))}
          </div>
        </>
      )}
      {deleting && <Dialog lang={lang} title={t('delete') + '?'} onClose={() => setDeleting(null)}>
        <strong>{deleting.title || t('untitled')}</strong>
        <p>{t('deleteHint')}</p>
        <div className="actions row">
          <button onClick={() => setDeleting(null)}>{t('cancel')}</button>
          <button className="danger" onClick={() => { onDelete(deleting.id); setDeleting(null); }}>{t('delete')}</button>
        </div>
      </Dialog>}
    </>
  );
}

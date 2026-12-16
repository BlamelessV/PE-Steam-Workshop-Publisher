import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { ModFolderSummary } from '../types/workshop';
import { formatBytes, translate, type Language } from '../utils/i18n';
import { groupFilesByExtension } from '../utils/modScanner';
import { Dialog } from './Dialog';

export function SizeAnalyzerView({ scan, lang, onClose }: {
  scan: ModFolderSummary;
  lang: Language;
  onClose: () => void;
}) {
  const t = translate(lang);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('*');
  const [limit, setLimit] = useState(50);
  const groups = useMemo(() => groupFilesByExtension(scan.files), [scan]);
  const files = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scan.files.filter(file => {
      const ext = file.extension === '(none)' ? '' : file.extension;
      return (filter === '*' || ext === filter) && file.relativePath.toLowerCase().includes(q);
    }).sort((a, b) => b.size - a.size);
  }, [scan, filter, query]);

  return (
    <Dialog wide lang={lang} title={t('contents')} onClose={onClose}>
      <strong>{scan.folderPath}</strong>
      <p>{t('files')}: {scan.fileCount} · {formatBytes(scan.totalSize, lang)}</p>
      <div className="distribution">
        {groups.map(group => <button key={group.extension} aria-pressed={filter === group.extension}
          onClick={() => { setFilter(filter === group.extension ? '*' : group.extension); setLimit(50); }}>
          <span>{group.extension || t('noExt')} · {group.count}</span>
          <progress value={group.size} max={scan.totalSize || 1} />
          <span>{formatBytes(group.size, lang)}</span>
        </button>)}
      </div>
      <div className="row filters">
        <label className="search"><Search /><input type="search" value={query} placeholder={t('searchFiles')}
          aria-label={t('searchFiles')} onChange={event => { setQuery(event.target.value); setLimit(50); }} /></label>
        <button aria-pressed={filter === '*'} onClick={() => setFilter('*')}>{t('allFiles')}</button>
      </div>
      {!files.length && <p>{t('noResults')}</p>}
      <ol className="filelist">
        {files.slice(0, limit).map(file => <li className="row" key={file.relativePath}>
          <span>{file.relativePath}</span><small>{formatBytes(file.size, lang)}</small>
        </li>)}
      </ol>
      {files.length > limit && <button onClick={() => setLimit(limit + 50)}>{t('showMore')}</button>}
    </Dialog>
  );
}

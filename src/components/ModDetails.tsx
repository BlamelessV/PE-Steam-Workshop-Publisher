import { useRef } from 'react';
import { Bold, Heading1, Link, List } from 'lucide-react';
import { PE_WORKSHOP_TAGS, type ModDraft } from '../types/workshop';
import { translate, type Language } from '../utils/i18n';

const formatting = [
  { label: 'heading', icon: Heading1, open: '[h1]', close: '[/h1]' },
  { label: 'bold', icon: Bold, open: '[b]', close: '[/b]' },
  { label: 'list', icon: List, open: '[list]\n[*] ', close: '\n[/list]' },
  { label: 'link', icon: Link, open: '[url=https://]', close: '[/url]' },
] as const;

export const byteLength = (text: string) => new TextEncoder().encode(text).length;

export function ModDetails({ draft, lang, update }: {
  draft: ModDraft;
  lang: Language;
  update: (patch: Partial<ModDraft>) => void;
}) {
  const t = translate(lang);
  const description = useRef<HTMLTextAreaElement>(null);

  function format(open: string, close: string) {
    const field = description.current!;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const selected = field.value.slice(start, end) || t('text');
    update({ description: field.value.slice(0, start) + open + selected + close + field.value.slice(end) });
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + open.length, start + open.length + selected.length);
    });
  }

  function counter(text: string, max: number) {
    const bytes = byteLength(text);
    return <small className={bytes > max ? 'error' : ''}>{bytes} / {max} {t('bytes')}</small>;
  }

  return (
    <section className="panel editor">
      <div className="metadata">
        <label>
          <span className="row">{t('title')}{counter(draft.title, 128)}</span>
          <input value={draft.title} placeholder={t('titleHint')} required aria-invalid={byteLength(draft.title) > 128}
            onChange={event => update({ title: event.target.value })} />
        </label>
        <label>
          <span>{t('version')}</span>
          <input value={draft.modVersion} placeholder="1.0.0" onChange={event => update({ modVersion: event.target.value })} />
        </label>
      </div>
      <div>
        <div className="row">
          <label htmlFor="description">{t('description')}</label>
          <div className="format row">
            {formatting.map(({ label, icon: Icon, open, close }) =>
              <button key={label} className="icon" aria-label={t(label)} title={t(label)}
                onClick={() => format(open, close)}><Icon size={16} /></button>)}
          </div>
        </div>
        <textarea id="description" rows={4} ref={description} value={draft.description}
          placeholder={t('descriptionHint')} aria-invalid={byteLength(draft.description) > 7999}
          onChange={event => update({ description: event.target.value })} />
        <div className="hint row"><small>BBCode</small>{counter(draft.description, 7999)}</div>
      </div>
      <div role="group" aria-labelledby="tags">
        <div className="row"><span id="tags">{t('tags')}</span><small>{draft.tags.length} / 5</small></div>
        <div className="tags">
          {[...new Set([...PE_WORKSHOP_TAGS, ...draft.tags])].map(tag => {
            const active = draft.tags.includes(tag);
            return <button key={tag} aria-pressed={active} disabled={!active && draft.tags.length >= 5}
              onClick={() => update({ tags: active ? draft.tags.filter(value => value !== tag) : [...draft.tags, tag] })}>
              {tag}
            </button>;
          })}
        </div>
      </div>
      <label>
        <span>{t('note')}</span>
        <textarea rows={2} placeholder={t('noteHint')} value={draft.changeNote}
          onChange={event => update({ changeNote: event.target.value })} />
      </label>
    </section>
  );
}

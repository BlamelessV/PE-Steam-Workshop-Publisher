import { useEffect, useState } from 'react';
import { AlertCircle, Boxes, ChevronDown, Languages, PenLine, Settings, X } from 'lucide-react';
import { TARGET_GAME_VERSION } from '../electron/manifest';
import { Dialog } from './components/Dialog';
import { DraftsLibraryView } from './components/DraftsLibraryView';
import { PublishWorkspace } from './components/PublishWorkspace';
import { SettingsView } from './components/SettingsView';
import type { AppSettings, ModDraft } from './types/workshop';
import { emptyDraft, loadDrafts, loadSettings, saveSettings, writeDrafts } from './utils/drafts';
import { languages, translate, type Language } from './utils/i18n';

export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [drafts, setDrafts] = useState(loadDrafts);
  const [current, setCurrent] = useState(emptyDraft);
  const [pending, setPending] = useState<ModDraft | null>(null);
  const [view, setView] = useState<'publish' | 'library'>('publish');
  const [preferences, setPreferences] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const lang = settings.language;
  const t = translate(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function updateSettings(next: AppSettings) {
    setSettings(next);
    try {
      saveSettings(next);
    } catch {
      setStorageFailed(true);
    }
  }

  function store(next: ModDraft[]) {
    try {
      writeDrafts(next);
      setDrafts(next);
      setStorageFailed(false);
      return true;
    } catch {
      setStorageFailed(true);
      return false;
    }
  }

  function open(draft: ModDraft) {
    setCurrent(draft);
    setPending(null);
    setDirty(false);
    setView('publish');
  }

  function requestOpen(next: ModDraft) {
    if (next.id === current.id) setView('publish');
    else if (dirty) setPending(next);
    else open(next);
  }

  function removeDraft(id: string) {
    if (store(drafts.filter(item => item.id !== id)) && id === current.id && !dirty) setCurrent(emptyDraft());
  }

  return (
    <>
      <header className="topbar">
        <div className="shell row">
          <div className="brand row">
            <img src="./favicon.svg" width="42" height="42" alt="" />
            <div><strong>PE Publisher</strong><small>Project Exhibitionist · {TARGET_GAME_VERSION}</small></div>
          </div>
          <nav>
            <button disabled={busy} aria-current={view === 'publish' ? 'page' : undefined}
              onClick={() => setView('publish')}><PenLine />{t('publish')}</button>
            <button disabled={busy} aria-current={view === 'library' ? 'page' : undefined}
              onClick={() => setView('library')}><Boxes />{t('library')}<span>{drafts.length}</span></button>
          </nav>
          <div className="row tools">
            <label className="language row">
              <Languages />{lang.toUpperCase()}<ChevronDown size={14} />
              <select aria-label={t('language')} value={lang} disabled={busy}
                onChange={event => updateSettings({ ...settings, language: event.target.value as Language })}>
                {languages.map(code => <option key={code} value={code}>
                  {{ ru: 'Русский', en: 'English', fr: 'Français' }[code]}
                </option>)}
              </select>
            </label>
            <button disabled={busy} className="icon" title={t('settings')} aria-label={t('settings')}
              onClick={() => setPreferences(true)}><Settings /></button>
          </div>
        </div>
      </header>
      <main className="shell">
        {storageFailed && <div role="alert" className="notice error row">
          <AlertCircle />{t('saveError')}
          <button className="icon" onClick={() => setStorageFailed(false)} aria-label={t('close')}><X /></button>
        </div>}
        <div hidden={view !== 'publish'}>
          <PublishWorkspace key={current.id} initial={current} settings={settings} dirty={dirty}
            onBusy={setBusy} onDirty={setDirty} onNew={() => requestOpen(emptyDraft())}
            onSave={draft => store([draft, ...drafts.filter(item => item.id !== draft.id)])} />
        </div>
        {view === 'library' && <DraftsLibraryView drafts={drafts} lang={lang}
          onOpen={requestOpen} onDelete={removeDraft} />}
      </main>
      {preferences && <SettingsView settings={settings} onChange={updateSettings} onClose={() => setPreferences(false)} />}
      {pending && <Dialog title={t('discard')} lang={lang} onClose={() => setPending(null)}>
        <div className="actions row">
          <button onClick={() => setPending(null)}>{t('cancel')}</button>
          <button className="danger" onClick={() => open(pending)}>{t('discardAction')}</button>
        </div>
      </Dialog>}
    </>
  );
}

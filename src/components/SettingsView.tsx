import { PE_APP_ID, TARGET_GAME_VERSION } from '../../electron/manifest';
import type { AppSettings } from '../types/workshop';
import { translate } from '../utils/i18n';
import { Dialog, WorkshopLink } from './Dialog';

export function SettingsView({ settings, onChange, onClose }: {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  onClose: () => void;
}) {
  const t = translate(settings.language);
  return (
    <Dialog title={t('settings')} lang={settings.language} onClose={onClose}>
      <label className="row check">
        <input type="checkbox" checked={settings.autoReadManifest}
          onChange={event => onChange({ ...settings, autoReadManifest: event.target.checked })} />
        {t('autoRead')}
      </label>
      <p className="hint">{t('autoHint')}</p>
      <dl>
        <dt>Project Exhibitionist</dt><dd>{TARGET_GAME_VERSION}</dd>
        <dt>Steam App ID</dt><dd>{PE_APP_ID}</dd>
      </dl>
      <div className="row">
        <WorkshopLink href={'https://steamcommunity.com/app/' + PE_APP_ID + '/workshop/'}>Steam Workshop</WorkshopLink>
        <button className="primary" onClick={onClose}>{t('done')}</button>
      </div>
    </Dialog>
  );
}

// PE 3.0.0 (build 27421425): WorkshopModManifest.TryRead still uses schema and API 1.
// Keep this module free of Node/Electron dependencies; the browser scanner uses it too.
export const PE_APP_ID = 4688700;
export const TARGET_GAME_VERSION = '3.0.0';
export const MANIFEST_MAX_BYTES = 65536;
export const PREVIEW_MAX_BYTES = 1024 * 1024;
export type Language = 'ru' | 'en' | 'fr';

export function localize(language: Language, ru: string, en: string, fr: string): string {
  return language === 'fr' ? fr : language === 'en' ? en : ru;
}

// Never round Workshop IDs through a JavaScript number.
export function normalizeWorkshopId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim().replace(/^0+/, '');
  if (!/^[1-9]\d{0,19}$/.test(id) || BigInt(id) > 18446744073709551615n) return null;
  return id;
}

// File names only. Do not inspect credentials or descend into VCS metadata.
export function isPrivatePath(relativePath: string) {
  return relativePath.split(/[\\/]/).some(part =>
    /^(?:\.git|\.hg|\.svn|\.ssh|\.env(?:\..*)?|\.npmrc|\.pypirc|\.netrc|id_(?:rsa|dsa|ecdsa|ed25519)|.+\.(?:pem|key|pfx|p12|ppk))$/i.test(part));
}

type FileEntry = { relativePath: string; size: number };

export function validateManifest(
  manifest: Record<string, unknown> | null,
  files: FileEntry[],
  language: Language = 'ru',
  skippedPrivateFiles = false,
) {
  const t = (ru: string, en: string, fr: string) => localize(language, ru, en, fr);
  const errors: string[] = [];
  const warnings: string[] = [];
  if (skippedPrivateFiles || files.some(f => isPrivatePath(f.relativePath))) {
    errors.push(t('Уберите служебные папки, файлы настроек доступа и ключи из пакета.',
      'Remove version control folders, credential files and private keys from the package.',
      'Retirez du mod les dossiers de gestion de versions, les identifiants et les clés privées.'));
  }
  const root = files.find(f => f.relativePath.toLowerCase() === 'pe-mod.json');
  if (!files.length) {
    errors.push(t('Папка пуста.', 'The folder is empty.', 'Le dossier est vide.'));
  } else if (!root) {
    if (files.some(f => /(?:\.dll|\/pe-mod\.json)$/i.test(f.relativePath))) {
      errors.push(t('Поместите pe-mod.json в корень папки мода.',
        'Place pe-mod.json at the root of the mod folder.',
        'Placez pe-mod.json à la racine du dossier du mod.'));
    } else {
      warnings.push(t('Пакет данных без pe-mod.json. Игра не загрузит его как самостоятельный мод.',
        'Data package without pe-mod.json. The game will not load it as a standalone mod.',
        'Données sans pe-mod.json. Le jeu ne les chargera pas comme mod autonome.'));
    }
  } else if (root.size > MANIFEST_MAX_BYTES) {
    errors.push(t('Размер pe-mod.json превышает 65 536 байт.',
      'pe-mod.json exceeds 65,536 bytes.', 'pe-mod.json dépasse 65 536 octets.'));
  } else if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    errors.push(t('В pe-mod.json нужен корректный объект JSON.',
      'pe-mod.json must contain a valid JSON object.',
      'pe-mod.json doit contenir un objet JSON valide.'));
  } else {
    if (manifest.schemaVersion !== 1 || manifest.apiVersion !== 1) {
      errors.push(t('В pe-mod.json нужны schemaVersion: 1 и apiVersion: 1.',
        'pe-mod.json requires schemaVersion: 1 and apiVersion: 1.',
        'pe-mod.json exige schemaVersion : 1 et apiVersion : 1.'));
    }

    const missing = ['name', 'version', 'entryType'].filter(key => {
      const field = manifest[key];
      return typeof field !== 'string' || !field.trim();
    });
    if (missing.length) {
      errors.push(t('Задайте непустые строки: ', 'Non-empty strings required: ',
        'Chaînes non vides requises : ') + missing.join(', '));
    }

    const entry = typeof manifest.entryAssembly === 'string'
      ? manifest.entryAssembly.replace(/\\/g, '/') : '';
    if (!/\.dll$/i.test(entry) || /[:\0]/.test(entry) ||
        entry.split('/').some(part => !part.trim() || part === '..' || part === '.')) {
      errors.push(t('entryAssembly: укажите относительный путь к DLL внутри папки мода.',
        'entryAssembly must be a relative DLL path inside the mod folder.',
        'entryAssembly doit être un chemin relatif vers une DLL dans le dossier du mod.'));
    } else {
      const dll = files.find(f => f.relativePath === entry) ??
        files.find(f => f.relativePath.toLowerCase() === entry.toLowerCase());
      if (!dll || dll.size === 0) {
        errors.push(t('DLL не найдена или пуста: ', 'Missing or empty DLL: ',
          'DLL introuvable ou vide : ') + entry);
      } else if (dll.relativePath !== entry || root.relativePath !== 'pe-mod.json') {
        warnings.push(t('Проверьте регистр имён pe-mod.json и entryAssembly для других систем.',
          'Check pe-mod.json and entryAssembly filename casing for other platforms.',
          'Vérifiez la casse de pe-mod.json et du fichier entryAssembly sur les autres plateformes.'));
      }
    }

    const ids = manifest.requiredWorkshopItems ?? [];
    const seen = new Set<string>();
    if (!Array.isArray(ids) || ids.some(value => {
      const id = normalizeWorkshopId(value);
      if (!id || seen.has(id)) return true;
      seen.add(id);
      return false;
    })) {
      errors.push(t('requiredWorkshopItems: нужен массив уникальных ненулевых ID в кавычках (uint64).',
        'requiredWorkshopItems must list unique, nonzero Workshop IDs as strings (uint64).',
        'requiredWorkshopItems doit contenir des identifiants uniques non nuls entre guillemets (uint64).'));
    }

    // The PE loader does not require gameVersion or compare it against the current build.
    const version = manifest.gameVersion;
    if (version && version !== TARGET_GAME_VERSION) {
      warnings.push(t('Версия игры в pe-mod.json отличается от ',
        'The game version in pe-mod.json differs from ',
        'La version du jeu dans pe-mod.json diffère de ') + TARGET_GAME_VERSION + '.');
    }
  }
  return { errors, warnings };
}

import type { Client } from 'steamworks.js';
import { localize, normalizeWorkshopId, PE_APP_ID, type Language } from './manifest.js';
import { readPreview, scanModFolder } from './scan.js';

export interface DesktopPublishRequest {
  appId: number;
  publishedFileId?: string;
  contentFolder: string;
  previewFile: string;
  title: string;
  description: string;
  tags: string[];
  visibility: 0 | 1 | 2 | 3;
  changeNote: string;
  language?: Language;
}

export interface PublishResult {
  success: boolean;
  publishedFileId?: string;
  workshopUrl?: string;
  error?: string;
  needsToAcceptAgreement?: boolean;
}

type Workshop = Pick<Client['workshop'], 'createItem' | 'updateItem'>;

async function preflight(payload: DesktopPublishRequest) {
  const language = payload.language ?? 'ru';
  const t = (ru: string, en: string, fr: string) => localize(language, ru, en, fr);
  if (payload.appId !== PE_APP_ID || ![0, 1, 2, 3].includes(payload.visibility)) {
    throw new Error(t('Проверьте AppID и видимость.', 'Check AppID and visibility.', 'Vérifiez l’AppID et la visibilité.'));
  }
  const id = normalizeWorkshopId(payload.publishedFileId);
  if (payload.publishedFileId !== undefined && payload.publishedFileId !== '' && !id) {
    throw new Error(t('Неверный ID Workshop.', 'Invalid Workshop ID.', 'Identifiant Workshop incorrect.'));
  }
  const { title, description, changeNote, tags } = payload;
  if (!Array.isArray(tags) || [title, description, changeNote, ...tags].some(v => typeof v !== 'string' || v.includes('\0'))) {
    throw new Error(t('Некорректные данные публикации.', 'Invalid item metadata.', 'Métadonnées de publication incorrectes.'));
  }
  // Steam's limits are in UTF-8 bytes, not JS string length.
  if (!title.trim() || Buffer.byteLength(title) > 128) {
    throw new Error(t('Укажите название до 128 байт.', 'Enter a title up to 128 bytes.', 'Saisissez un titre de 128 octets maximum.'));
  }
  if (Buffer.byteLength(description) >= 8000 || Buffer.byteLength(tags.join(',')) > 1024) {
    throw new Error(t('Превышен размер описания или тегов.', 'Description or tags are too long.',
      'La description ou les tags sont trop longs.'));
  }

  // Re-read the actual package before creating an item, even if a draft was scanned earlier.
  const scan = await scanModFolder(payload.contentFolder, language, false);
  if (scan.errors.length) throw new Error(scan.errors.join('\n'));
  const dependencies = scan.detectedManifest?.requiredWorkshopItems;
  if (id && Array.isArray(dependencies) && dependencies.some(item => normalizeWorkshopId(item) === id)) {
    throw new Error(t('Мод не может зависеть от самого себя.', 'A mod cannot depend on itself.',
      'Un mod ne peut pas dépendre de lui-même.'));
  }
  if (payload.previewFile) await readPreview(payload.previewFile, language);
  return { id, folder: scan.folderPath, warnings: scan.warnings };
}

// Only one submission may be active. A failed second step must not lose a newly created ID.
export function createPublisher(connect: (appId: number) => Workshop, log: (line: string) => void) {
  let busy = false;
  return async (payload: DesktopPublishRequest): Promise<PublishResult> => {
    const t = (ru: string, en: string, fr: string) => localize(payload?.language ?? 'ru', ru, en, fr);
    if (busy) return { success: false, error: t('Публикация уже идёт.', 'Upload in progress.', 'Envoi en cours.') };
    busy = true;
    const result: PublishResult = { success: false };
    try {
      log(t('Проверка файлов…', 'Checking files…', 'Vérification des fichiers…'));
      const { id, folder, warnings } = await preflight(payload);
      warnings.forEach(log);
      log(t('Подключение к Steamworks…', 'Connecting to Steamworks…', 'Connexion à Steamworks…'));
      const workshop = connect(PE_APP_ID);
      if (id) {
        result.publishedFileId = id;
      } else {
        const created = await workshop.createItem(PE_APP_ID);
        const createdId = normalizeWorkshopId(created.itemId.toString());
        if (!createdId) throw new Error(t('Не получен ID Workshop.', 'Missing Workshop ID.', 'Identifiant Workshop manquant.'));
        result.publishedFileId = createdId;
        result.needsToAcceptAgreement = created.needsToAcceptAgreement;
      }

      result.workshopUrl = 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + result.publishedFileId;
      log(t('Загрузка в Workshop, ID: ', 'Uploading to Workshop, ID: ', 'Envoi au Workshop, ID : ') + result.publishedFileId);
      const updated = await workshop.updateItem(BigInt(result.publishedFileId), {
        title: payload.title,
        description: payload.description,
        contentPath: folder,
        previewPath: payload.previewFile || undefined,
        tags: payload.tags,
        visibility: payload.visibility,
        changeNote: payload.changeNote,
      }, PE_APP_ID);
      result.needsToAcceptAgreement = !!(updated.needsToAcceptAgreement || result.needsToAcceptAgreement);
      result.success = true;
      log(result.needsToAcceptAgreement
        ? t('Steam запрашивает принятие соглашения Workshop.', 'Steam requires acceptance of the Workshop agreement.',
            'Steam demande d’accepter le contrat du Workshop.')
        : t('Загрузка завершена.', 'Upload complete.', 'Envoi terminé.'));
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
      log(result.error);
    } finally {
      busy = false;
    }
    return result;
  };
}

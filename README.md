# PE Publisher

Steam Workshop publishing for **Project Exhibitionist** · **Windows x64** · **EN / RU / FR**

[**Download v1.1.0**](https://github.com/BlamelessV/PE-Steam-Workshop-Publisher/releases/tag/v1.1.0) · [English](#english) · [Русский](#русский) · [Build from source](#build-from-source)

![PE Publisher showing a sample mod and the review step before sending it to Steam Workshop](github/publisher-workspace.png)

## English

Check your mod files, prepare a Workshop listing, and review it before publishing through the desktop Steam client. Choose **Setup** to install PE Publisher or **Portable** to run it without installing.

1. Open a mod folder with [`pe-mod.json`](steam-workshop/pe-mod.example.json) at its root. Review the package checks and file sizes.
2. Add a cover image and fill in the Workshop listing. New items are **Private** by default. To update an item, enter its existing **Workshop ID**.
3. Sign in to the desktop Steam client, review the submission, and publish from PE Publisher. You can save the listing as a local draft instead.

Publishing uses **Steamworks SDK** only. The game doesn’t need to be open. The browser preview can’t publish.

Package checks target **Project Exhibitionist 3.0.0** (Steam AppID `4688700`, build `27421425`, Workshop manifest/API `1`). Replace the sample DLL, entry type, and version with your own. Data-only packages without DLLs can be listed with a warning; the game won’t load them as standalone code mods. A passing package check does not test the mod in-game.

## Русский

Проверьте файлы мода, заполните карточку и отправьте её в Steam Workshop через настольный клиент Steam. В релизе есть **Setup** для установки и **Portable** для запуска без установки.

1. Откройте папку с [`pe-mod.json`](steam-workshop/pe-mod.example.json) в корне. Проверьте состав пакета и размер файлов.
2. Добавьте обложку и заполните карточку. Новая публикация по умолчанию приватная. Чтобы обновить существующую запись, укажите её **Workshop ID**.
3. Войдите в настольный клиент Steam, проверьте данные и отправьте карточку из PE Publisher. Если пока не готовы публиковать, сохраните локальный черновик.

Публикация работает только через **Steamworks SDK**. Игру запускать не нужно. В браузере можно проверить пакет, но нельзя отправить его в Steam.

Проверка рассчитана на **Project Exhibitionist 3.0.0**, сборку `27421425`. В примере манифеста замените версию, DLL и тип точки входа своими. Пакеты данных без DLL можно опубликовать после предупреждения, но игра не загрузит их как самостоятельные моды с кодом. Проверка формата не заменяет тестирование мода в игре.

## Build from source

Use **Node.js 24** and **Windows x64** for the installer and portable build.

```sh
npm ci --ignore-scripts
npm test
node node_modules/electron/install.js
npm run dist:win
```

`npm run dist:win` builds the app and puts the installer and portable executable in `release/`. For a build without packaging, use `npm run build`. See the [release checklist](github/HOW_TO_RELEASE.md).

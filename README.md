# PE Publisher

**Prepare, validate and publish Project Exhibitionist mods to Steam Workshop.**

Steam AppID `4688700` · Game package target **3.0.0** · Workshop manifest/API **1**
**[Downloads](https://github.com/BlamelessV/PE-Steam-Workshop-Publisher/releases)** · [Русский](#русский) · [Manifest example](steam-workshop/pe-mod.example.json)

![PE Publisher workspace: package checks, listing fields and a private Steamworks submission in a sample mod](github/publisher-workspace.png)

## Publish a mod

1. Open a mod folder that contains `pe-mod.json` at its root.
2. Review the package checks and file sizes. Add a preview image and fill in the Workshop listing.
3. For an update, use the item's existing Workshop ID. For a new item, Private is the default.
4. Sign in to the desktop Steam client, review the final details, then submit from PE Publisher.

**Steamworks SDK is the only publishing method.** The game itself does not need to be open. The browser preview cannot publish. Drafts are stored locally. Interface languages: English, Русский and Français.

A data-only package without DLLs can be listed with a warning; the game will not load it as a standalone code mod.

The desktop publisher checks the package against the manifest rules of game build **27421425**. That does not certify that a mod works in-game. See the [example manifest](steam-workshop/pe-mod.example.json); replace its example version, DLL and C# entry type with your own.

## Build from source

Use Node.js 24 and Windows x64 for the Windows packages.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

For the Windows installer and portable package:

```sh
node node_modules/electron/install.js
npm run dist:win
```

Built files are under `release/`. See the [release checklist](github/HOW_TO_RELEASE.md).

## Русский

**PE Publisher** проверяет папку мода Project Exhibitionist и публикует её в Steam Workshop через запущенный клиент Steam. Игра для публикации не нужна.

1. Выберите папку с `pe-mod.json` в корне.
2. Проверьте состав пакета и размер файлов, добавьте обложку и заполните карточку Workshop.
3. Для обновления укажите существующий Workshop ID. Новая публикация по умолчанию приватная.
4. Проверьте итоговые данные перед отправкой. Черновики хранятся локально.

Пакет данных без DLL можно опубликовать после предупреждения: игра не загрузит его как самостоятельный мод.

Утилита проверяет формат пакета для **Project Exhibitionist 3.0.0 (сборка 27421425)**, но не запускает мод в игре. Для проверки своего пакета используйте [пример манифеста](steam-workshop/pe-mod.example.json). Интерфейс доступен на русском, английском и французском.

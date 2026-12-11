# PE Publisher v1.0.0

Утилита для публикации, обновления и анализа модов игры **Project Exhibitionist** (Steam AppID `4688700`) в стиле внутриигрового интерфейса.

## Что нового в v1.0.0
- Публикация и обновление модов в Steam Workshop через **Steamworks SDK** и **SteamCMD**.
- Автоматическое чтение `manifest.json` / `mod.json`, определение `.dll`-файла и проверка размера обложки (до 1 МБ).
- Встроенный **Анализатор** веса ассетов по типам файлов и путям.
- Менеджер черновиков **Мои моды** с сохранением Workshop ID для последующих обновлений.
- Полная поддержка русского и английского языков (`RU / EN`).

## Установка (Windows)
- **Установщик:** скачайте `PE Publisher-Setup-1.0.0-x64.exe` и запустите установку.
- **Портативная версия:** запустите `PE Publisher-Portable-1.0.0-x64.exe` без установки.
- Для публикации в режиме **Steamworks SDK** держите клиент Steam запущенным на этом же ПК.

---

# PE Publisher v1.0.0 (EN)

A Steam Workshop publishing and mod analysis utility for **Project Exhibitionist** (AppID `4688700`), styled after the in-game Workshop UI.

## Highlights
- Publish and update Workshop items via **Steamworks SDK** or **SteamCMD** (`.vdf`).
- Automatic `manifest.json`, `.dll` entry detection, and 1 MB Steam preview image validation.
- Built-in **Size Analyzer** with extension breakdown and file search.
- Local **My Mods** draft library storing Workshop IDs and changelogs.
- Full **RU / EN** localization.

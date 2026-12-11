# PE Publisher — Project Exhibitionist Steam Workshop Tool

Десктопная утилита в стиле игры **Project Exhibitionist** (вдохновлённая `gmpublisher`) для подготовки, анализа, публикации и обновления модов в **Steam Workshop** (AppID `4688700`).

---

## Возможности / Features

- **Прямая загрузка через Steamworks SDK (`steamworks.js`)** — публикация и обновление модов без повторного ввода пароля при запущенном клиенте Steam.
- **Резервный движок SteamCMD (`.vdf`)** — автоматическая генерация `workshop.vdf` и `publish_steamcmd.bat` с живым логом загрузки.
- **Автосканирование папки мода** — чтение `manifest.json` / `mod.json`, поиск главного `.dll` и обложки, проверка лимита Steam (до 1 МБ).
- **Анализатор размера** — разбивка веса мода по расширениям и поиск по дереву файлов перед публикацией.
- **Библиотека модов** — хранение черновиков, версий (`modVersion`, `gameVersion`), тегов и Workshop ID для обновлений в 1 клик.
- **Интерфейс RU / EN** — оформление в стиле внутриигровых экранов «Моды» и «Мастерская».

---

## Быстрая сборка `.exe` на Windows

1. Установите **Node.js 20+** (LTS).
2. Распакуйте репозиторий в папку с латинским путём (например, `C:\Projects\pe-publisher`).
3. Запустите `build-exe.bat` или выполните вручную:
   ```bash
   npm install
   npm run dist:win
   ```
4. Готовый установщик (`NSIS`) и портативный `.exe` появятся в папке `release\`.

## Автоматическая сборка на GitHub

В репозиторий включён workflow `.github/workflows/release.yml`:
1. Залейте проект в свой GitHub-репозиторий.
2. Создайте и отправьте тег релиза:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. GitHub Actions автоматически соберёт `.exe` на `windows-latest` и прикрепит файлы к странице **Releases**.

---

## Примечания по публикации в Steam

- **Steamworks SDK**: клиент Steam должен быть запущен и авторизован на том же ПК, а на аккаунте должна быть игра **Project Exhibitionist** (`4688700`).
- **SteamCMD**: укажите путь к `steamcmd.exe` и логин Steam в разделе «Настройки».
- Подготовленные тексты для страницы GitHub Release и Steam Workshop находятся в `github/RELEASE_NOTES.md`, `github/HOW_TO_RELEASE.md` и `steam-workshop/WORKSHOP_PAGE.md`.

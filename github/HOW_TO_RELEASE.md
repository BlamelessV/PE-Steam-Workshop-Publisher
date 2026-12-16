# Подготовка выпуска PE Publisher

1. Проверьте ветку на Windows x64 с Node.js 24: `npm ci --ignore-scripts`, `npm test`, `npm run build`.
2. Выполните `node node_modules/electron/install.js` и `npm run dist:win`. Протестируйте установщик и портативный запуск из `release/`.
3. Убедитесь, что версия в `package.json` и `package-lock.json` совпадает с версией выпуска. Убедитесь, что проверена работа без отправки в Steam.
4. Уполномоченный владелец создаёт черновик GitHub Release, прикрепляет к нему Setup и Portable и сверяет [заметки](RELEASE_NOTES.md) с фактическими проверками.
5. Публикуйте релиз только после проверки. GitHub Actions проверяет сборку и тесты; он не публикует выпуск автоматически.

Не используйте настоящий Workshop Item для проверки отправки без отдельного разрешения.

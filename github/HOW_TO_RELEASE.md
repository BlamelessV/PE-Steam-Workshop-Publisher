# Публикация релиза на GitHub

1. Создайте новый репозиторий на GitHub (например, `pe-publisher`).
2. Инициализируйте Git в корне проекта (рядом с `package.json`) и отправьте код:
   ```bash
   git init
   git add .
   git commit -m "Initial release v1.0.0"
   git branch -M main
   git remote add origin https://github.com/ВАШ_НИК/pe-publisher.git
   git push -u origin main
   ```
3. Запустите автоматическую сборку `.exe` через тег:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
4. GitHub Actions (`.github/workflows/release.yml`) сам соберёт `PE Publisher-Setup-1.0.0-x64.exe` и `PE Publisher-Portable-1.0.0-x64.exe` и прикрепит их к странице **Releases**.
5. Для текста релиза скопируйте содержимое `github/RELEASE_NOTES.md`.

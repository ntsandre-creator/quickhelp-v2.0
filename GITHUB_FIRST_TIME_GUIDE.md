# 🎓 GitHub - Первый проект. Подробное руководство

Это полное пошаговое руководство для тех, кто впервые использует GitHub.

---

## Часть 1: Создание GitHub аккаунта

### Шаг 1.1: Перейти на GitHub

1. Откройте браузер
2. Перейдите на https://github.com
3. Вы увидите главную страницу GitHub

### Шаг 1.2: Нажать "Sign up"

1. В верхнем правом углу нажмите **"Sign up"**
2. Или перейдите на https://github.com/signup

### Шаг 1.3: Заполнить форму регистрации

**Поле 1: Email**
- Введите ваш email адрес
- Например: `your.email@gmail.com`
- Нажмите **"Continue"**

**Поле 2: Password**
- Придумайте пароль (минимум 15 символов)
- Используйте буквы, цифры, спецсимволы
- Пример: `MyPassword123!@#`
- Нажмите **"Continue"**

**Поле 3: Username**
- Введите имя пользователя (ваш GitHub username)
- Может содержать буквы, цифры, дефисы
- Пример: `quickhelp-dev` или `john-developer`
- Нажмите **"Continue"**

**Поле 4: Email preferences**
- Выберите: **"Receive updates and announcements via email"** (опционально)
- Нажмите **"Continue"**

**Поле 5: Verification**
- Решите головоломку (обычно нужно найти блоки)
- Нажмите **"Create account"**

### Шаг 1.4: Подтвердить email

1. GitHub отправит письмо на ваш email
2. Откройте письмо
3. Нажмите ссылку **"Verify email address"**
4. Готово! Аккаунт создан ✅

---

## Часть 2: Создание репозиториев

### Шаг 2.1: Перейти на страницу создания репозитория

**Способ 1 (Быстрый):**
1. После входа в GitHub перейдите на https://github.com/new
2. Сразу откроется форма создания репозитория

**Способ 2 (Через меню):**
1. В верхнем левом углу нажмите **"+"** (плюс)
2. Выберите **"New repository"**

### Шаг 2.2: Заполнить форму репозитория

**Поле 1: Repository name** ⭐ ВАЖНО
```
quickhelp-v2
```
- Используйте только буквы, цифры, дефисы, подчеркивания
- Не используйте пробелы или спецсимволы
- Это название вашего проекта

**Поле 2: Description** (опционально)
```
Offline-first P2P mobile app with mesh networking, CRDT sync, local currency, and E2E encryption
```
- Краткое описание проекта
- Видно на странице репозитория
- Помогает другим понять, что делает проект

**Поле 3: Public or Private** ⭐ ВАЖНО
- Выберите **"Public"** (если хотите бесплатные GitHub Actions)
- Выберите **"Private"** (если хотите скрыть код)

**Для нашего проекта выбираем: Public** ✅

**Поле 4: Initialize this repository with**
- ❌ НЕ выбирайте "Add a README file"
- ❌ НЕ выбирайте "Add .gitignore"
- ❌ НЕ выбирайте "Choose a license"

**Почему?** Потому что у нас уже есть все файлы локально.

### Шаг 2.3: Нажать "Create repository"

1. Нажмите зеленую кнопку **"Create repository"**
2. Вы увидите новую пустую страницу репозитория
3. На странице будут инструкции для загрузки кода

---

## Часть 3: Настройка Git на компьютере

### Шаг 3.1: Проверить Git

Откройте терминал и выполните:

```bash
git --version
```

**Результат должен быть похож на:**
```
git version 2.34.1
```

✅ Если видите версию - Git установлен!
❌ Если ошибка - нужно установить Git

### Шаг 3.2: Установить Git (если нужно)

**Для Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install git
```

**Для macOS:**
```bash
brew install git
```

**Для Windows:**
- Скачайте с https://git-scm.com/download/win
- Запустите установщик
- Следуйте инструкциям

### Шаг 3.3: Настроить Git (первый раз)

Выполните эти команды **один раз**:

```bash
git config --global user.name "Your Name"
git config --global user.email "your.email@gmail.com"
```

**Пример:**
```bash
git config --global user.name "John Developer"
git config --global user.email "john@example.com"
```

**Проверить:**
```bash
git config --global user.name
git config --global user.email
```

---

## Часть 4: Загрузить проект на GitHub

### Шаг 4.1: Перейти в папку проекта

```bash
cd /home/ubuntu/quickhelp-v2
```

**Проверить, что вы в правильной папке:**
```bash
pwd
```

**Результат должен быть:**
```
/home/ubuntu/quickhelp-v2
```

### Шаг 4.2: Проверить Git статус

```bash
git status
```

**Результат должен быть похож на:**
```
On branch master

No commits yet

Untracked files:
  (use "git add <file>..." to include in what will be committed)
        .github/
        .gitignore
        README.md
        ...
```

✅ Это означает, что Git инициализирован и файлы готовы

### Шаг 4.3: Добавить файлы в Git

```bash
git add .
```

**Что это делает?**
- Добавляет ВСЕ файлы в "staging area"
- Это означает, что файлы готовы к коммиту

**Проверить:**
```bash
git status
```

**Результат должен показать зеленые файлы:**
```
Changes to be committed:
  (use "git rm --cached <file>..." to unstage)
        new file:   .github/workflows/build-apk.yml
        new file:   README.md
        ...
```

### Шаг 4.4: Создать первый коммит

```bash
git commit -m "Initial commit: QuickHelp v2 complete"
```

**Что это делает?**
- Сохраняет снимок всех файлов
- `-m` означает сообщение коммита
- Сообщение должно быть кратким и описательным

**Результат должен быть похож на:**
```
[master (root-commit) abc1234] Initial commit: QuickHelp v2 complete
 150 files changed, 10000 insertions(+)
 create mode 100644 .github/workflows/build-apk.yml
 ...
```

### Шаг 4.5: Переименовать ветку на "main"

GitHub по умолчанию использует "main", а не "master":

```bash
git branch -M main
```

**Проверить:**
```bash
git branch
```

**Результат:**
```
* main
```

### Шаг 4.6: Добавить GitHub репозиторий как "remote"

Замените `YOUR_USERNAME` на ваш GitHub username:

```bash
git remote add origin https://github.com/YOUR_USERNAME/quickhelp-v2.git
```

**Пример:**
```bash
git remote add origin https://github.com/john-developer/quickhelp-v2.git
```

**Проверить:**
```bash
git remote -v
```

**Результат должен быть:**
```
origin  https://github.com/john-developer/quickhelp-v2.git (fetch)
origin  https://github.com/john-developer/quickhelp-v2.git (push)
```

### Шаг 4.7: Загрузить код на GitHub

```bash
git push -u origin main
```

**Что это делает?**
- Загружает все коммиты на GitHub
- `-u` означает "set upstream" (запомнить этот репозиторий)

**Результат должен быть похож на:**
```
Enumerating objects: 150, done.
Counting objects: 100% (150/150), done.
Delta compression using up to 8 threads
Compressing objects: 100% (120/120), done.
Writing objects: 100% (150/150), 5.00 MiB, done.
...
 * [new branch]      main -> main
Branch 'main' set up to track remote branch 'main' from 'origin'.
```

✅ **Готово! Ваш код загружен на GitHub!**

---

## Часть 5: Проверить репозиторий на GitHub

### Шаг 5.1: Открыть репозиторий

1. Перейдите на https://github.com/YOUR_USERNAME/quickhelp-v2
2. Замените `YOUR_USERNAME` на ваш GitHub username

**Пример:**
```
https://github.com/john-developer/quickhelp-v2
```

### Шаг 5.2: Проверить файлы

1. Вы должны увидеть все файлы проекта
2. Слева будет список файлов
3. Вверху будет кнопка "Code" (зеленая)

**Если видите файлы - все правильно!** ✅

---

## Часть 6: Запустить автоматическую сборку APK

### Шаг 6.1: Перейти в Actions

1. На странице репозитория нажмите **"Actions"** (вверху)
2. Вы увидите список workflows

### Шаг 6.2: Выбрать "Build APK" workflow

1. Нажмите на **"Build APK"** в списке
2. Нажмите кнопку **"Run workflow"** (справа)
3. Выберите branch: **"main"**
4. Нажмите **"Run workflow"** (зеленая кнопка)

### Шаг 6.3: Ждать сборки

1. Вы увидите желтый круг (сборка идет)
2. Ждите 15-25 минут
3. Круг станет зеленым ✅ (успех) или красным ❌ (ошибка)

**Что происходит:**
- GitHub Actions автоматически собирает APK
- Устанавливает Java, Android SDK, Node.js
- Собирает приложение
- Загружает артефакты

### Шаг 6.4: Скачать APK

1. Нажмите на завершенный workflow (зеленый)
2. Прокрутите вниз до "Artifacts"
3. Нажмите **"quickhelp-apk"** для скачивания
4. Распакуйте ZIP файл
5. Найдите **"app-release.apk"**

**Готово! У вас есть APK файл!** 🎉

---

## Часть 7: Установить APK на телефон

### Способ 1: Через ADB (Android Debug Bridge)

**Требуется:**
- USB кабель
- Android телефон
- ADB установлен

**Команды:**
```bash
# Подключить телефон через USB
# Включить "USB Debugging" в настройках телефона

# Проверить подключение
adb devices

# Установить APK
adb install -r app-release.apk

# Запустить приложение
adb shell am start -n com.quickhelp/.MainActivity
```

### Способ 2: Через файловый менеджер

1. Скачайте APK на компьютер
2. Скопируйте на телефон (через USB или облако)
3. Откройте файловый менеджер на телефоне
4. Нажмите на APK файл
5. Нажмите "Установить"
6. Разрешите установку из неизвестных источников

### Способ 3: Через Telegram/WhatsApp

1. Отправьте APK себе в Telegram/WhatsApp
2. Откройте на телефоне
3. Нажмите "Установить"

---

## Часть 8: Обновить проект в будущем

### Когда вы что-то изменили локально:

```bash
# 1. Перейти в папку проекта
cd /home/ubuntu/quickhelp-v2

# 2. Проверить изменения
git status

# 3. Добавить файлы
git add .

# 4. Создать коммит
git commit -m "Описание изменений"

# 5. Загрузить на GitHub
git push origin main
```

**Автоматически:**
- GitHub Actions запустит новую сборку
- APK будет собран и загружен
- Вы сможете скачать обновленный APK

---

## Часть 9: Полезные команды Git

### Просмотр истории
```bash
git log --oneline
```

### Просмотр изменений
```bash
git diff
```

### Отмена последнего коммита
```bash
git reset --soft HEAD~1
```

### Создать новую ветку
```bash
git checkout -b feature/new-feature
```

### Переключиться на ветку
```bash
git checkout main
```

### Слить ветку
```bash
git merge feature/new-feature
```

---

## Часть 10: Troubleshooting

### Ошибка: "fatal: not a git repository"

**Решение:**
```bash
cd /home/ubuntu/quickhelp-v2
git init
```

### Ошибка: "Permission denied (publickey)"

**Решение:**
- Используйте HTTPS вместо SSH
- Или настройте SSH ключи на GitHub

### Ошибка: "Your branch is ahead of 'origin/main'"

**Решение:**
```bash
git push origin main
```

### Ошибка: "Merge conflict"

**Решение:**
- Откройте конфликтные файлы
- Выберите нужные изменения
- Сохраните файлы
- Создайте новый коммит

### Build fails на GitHub Actions

**Решение:**
1. Нажмите на workflow
2. Посмотрите логи (красный текст)
3. Найдите ошибку
4. Исправьте локально
5. Push новый коммит

---

## Шпаргалка - Основные команды

```bash
# Первый раз
git config --global user.name "Your Name"
git config --global user.email "your@email.com"
cd /path/to/project
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/username/repo.git
git push -u origin main

# Обновления
git add .
git commit -m "Description"
git push origin main

# Просмотр
git status
git log --oneline
git diff
```

---

## Поздравляем! 🎉

Вы успешно:
- ✅ Создали GitHub аккаунт
- ✅ Создали репозиторий
- ✅ Загрузили проект
- ✅ Запустили автоматическую сборку
- ✅ Скачали APK
- ✅ Установили приложение

**Теперь вы готовы к разработке!**

---

## Дополнительные ресурсы

- **GitHub Docs:** https://docs.github.com
- **Git Tutorial:** https://git-scm.com/book/en/v2
- **GitHub Learning Lab:** https://lab.github.com
- **YouTube Tutorials:** Search "GitHub for beginners"

---

**Статус:** ✅ **ВЫ ГОТОВЫ К ИСПОЛЬЗОВАНИЮ GITHUB!**

Если у вас есть вопросы - спросите! 😊

# Hust:Launcher

![Hust:Launcher](build/icon.png)

**Hust:Launcher** — тёмный лаунчер Minecraft для Windows и Linux с поддержкой Vanilla, Fabric, Quilt, Forge и NeoForge.

![Главный экран](docs/screenshots/home.png)

![Настройки](docs/screenshots/settings.png)

> Основной интерфейс лаунчера — русский. English documentation: [README.en.md](README.en.md).

## Возможности

- запуск Vanilla, Fabric, Quilt, Forge и NeoForge;
- версии Minecraft, доступные в официальном манифесте, включая современные версии 26.x;
- офлайн-аккаунты, Ely.by и Microsoft;
- установка и управление модами, ресурс-паками, шейдерами и datapack через Modrinth;
- 3D-иконки сборок из настоящих Minecraft-текстур;
- установка скинов для офлайн-аккаунтов через локальный authlib-injector-сервер;
- поток логов запуска и отдельная вкладка «Логи»;
- остановка запущенной игры из карточки сборки;
- трей: закрытие окна прячет лаунчер, Minecraft продолжает работать;
- OTA-обновления через GitHub Releases;
- игра с друзьями через relay без проброса портов;
- Windows Setup/Portable и Linux AppImage, `.deb`, `.rpm`, Arch `.pkg.tar.zst`.

## Скачать

Откройте страницу последнего релиза:

**<https://github.com/vxstream/HustLauncher/releases/latest>**

Для версии 1.0.10 доступны:

| Система | Файл | Когда выбирать |
|---|---|---|
| Windows | `HustLauncher-Setup-1.0.10.exe` | обычная установка с ярлыками |
| Windows | `HustLauncher-Portable-1.0.10.exe` | запуск без установки |
| Linux | `HustLauncher-1.0.10-x86_64.AppImage` | универсальный вариант |
| Debian/Ubuntu | `HustLauncher-1.0.10-amd64.deb` | установка через APT/центр приложений |
| Fedora/RHEL | `HustLauncher-1.0.10-x86_64.rpm` | установка через RPM/DNF |
| Arch/Manjaro | `HustLauncher-1.0.10-x64.pkg.tar.zst` | установка через pacman |

## Установка

### Windows — Setup

1. Скачайте `HustLauncher-Setup-*.exe` из Releases.
2. Запустите файл. Если Windows SmartScreen покажет предупреждение, проверьте, что файл скачан из официального репозитория, и выберите **Подробнее → Выполнить в любом случае**.
3. Выберите папку установки.
4. После установки запустите Hust:Launcher из меню «Пуск» или с рабочего стола.

### Windows — Portable

1. Скачайте `HustLauncher-Portable-*.exe`.
2. Переместите его в удобную папку.
3. Запустите двойным щелчком.

Портативная версия не требует установщика, но данные Minecraft и настройки всё равно хранятся в профиле Windows пользователя.

### Linux — AppImage

```bash
chmod +x HustLauncher-*-x86_64.AppImage
./HustLauncher-*-x86_64.AppImage
```

При желании можно переместить AppImage в `~/Applications` или `/opt` и создать ярлык вручную.

### Debian и Ubuntu — `.deb`

```bash
sudo apt install ./HustLauncher-*-amd64.deb
```

После установки найдите **Hust Launcher** в меню приложений или выполните:

```bash
hust-launcher
```

### Fedora, RHEL и совместимые системы — `.rpm`

```bash
sudo dnf install ./HustLauncher-*-x86_64.rpm
```

### Arch и Manjaro — `.pkg.tar.zst`

```bash
sudo pacman -U ./HustLauncher-*-x64.pkg.tar.zst
```

## Установка одной командой

Если не хочется скачивать файл вручную, используйте команды ниже. Они сами загружают последний опубликованный релиз из GitHub и устанавливают его. Команды не запускают удалённый shell-скрипт: скачивается только подписанный/опубликованный пакет приложения.

### Arch и Manjaro

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.pkg.tar.zst" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x64.pkg.tar.zst" && sudo pacman -U --noconfirm "$tmpdir/hust-launcher.pkg.tar.zst"
```

### Debian и Ubuntu

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.deb" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-amd64.deb" && sudo apt install -y "$tmpdir/hust-launcher.deb"
```

### Fedora и RHEL

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.rpm" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x86_64.rpm" && sudo dnf install -y "$tmpdir/hust-launcher.rpm"
```

### AppImage без установки в систему

```bash
mkdir -p "$HOME/Applications" && curl -fL --retry 3 -o "$HOME/Applications/HustLauncher.AppImage" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x86_64.AppImage" && chmod +x "$HOME/Applications/HustLauncher.AppImage" && "$HOME/Applications/HustLauncher.AppImage"
```

> В URL выше указана текущая версия `1.0.11`. При публикации новой версии GitHub сохраняет имя файла с номером версии, поэтому для следующего релиза эту команду нужно обновить. OTA-обновления внутри лаунчера после установки работают автоматически.

Для Windows можно открыть PowerShell и выполнить:

```powershell
$url = "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-Setup-1.0.11.exe"; $file = Join-Path $env:TEMP "HustLauncher-Setup.exe"; Invoke-WebRequest $url -OutFile $file; Start-Process $file -Wait
```

## Первый запуск

1. Откройте **Аккаунты → Добавить аккаунт**.
2. Выберите тип аккаунта:
   - **Офлайн** — никнейм без авторизации Microsoft;
   - **Ely.by** — логин и пароль Ely.by;
   - **Microsoft** — вход по коду устройства.
3. Перейдите в **Сборки → Создать сборку**.
4. Укажите название, версию Minecraft, загрузчик и версию загрузчика.
5. Выберите иконку сборки.
6. Нажмите **Играть**.

При первом запуске лаунчер скачает version JSON, библиотеки, ассеты и подходящую Java. Это может занять несколько минут.

## Использование сборок

### Запуск и остановка

- Кнопка **Играть** запускает выбранную сборку.
- Окно **Запуск Minecraft** показывает стадии подготовки и поток логов.
- Если Minecraft успешно стартовал, окно подготовки закрывается, а карточка сборки получает кнопку **Остановить**.
- Остановка завершает Minecraft, но не закрывает лаунчер.
- Закрытие окна лаунчера прячет его в системный трей. Minecraft продолжает работать независимо.
- Вернуть лаунчер можно кликом по значку в трее или через пункт **Показать Hust:Launcher**.

### Моды и контент

Откройте сборку и выберите нужную вкладку:

- **Моды** — Fabric/Forge/NeoForge/Quilt-моды;
- **Ресурс-паки**;
- **Шейдеры**;
- **Datapacks**.

Поиск выполняется через Modrinth. Перед установкой проверяйте совместимость с версией Minecraft и загрузчиком сборки. Установленные файлы можно включать, выключать, удалять и обновлять.

### Скины

1. Откройте **Аккаунты**.
2. Нажмите кнопку скина у аккаунта.
3. Выберите PNG размером 64×64 или 64×32.
4. Выберите модель `default` или `slim`.

Для офлайн-аккаунтов скин обслуживается локальным Yggdrasil/authlib-injector-сервером. Это не меняет официальный аккаунт Mojang/Microsoft.

### Игра с друзьями без проброса портов

1. Хост запустите мир в Minecraft.
2. Откройте **Esc → Открыть для LAN**.
3. В лаунчере откройте **Друзья → Поделиться**.
4. Отправьте код комнаты другу.
5. Друг выбирает **Друзья → Подключиться**, вводит код и нажимает **Играть с автоподключением**.

Функция использует relay-сервер и не требует настройки роутера. Для стабильной работы оба игрока должны использовать совместимые версии Minecraft и модов.

## Обновления OTA

При наличии новой версии лаунчер покажет окно обновления. Нажмите **Обновить сейчас** и дождитесь скачивания и перезапуска.

Если автоматическая проверка отключена, её можно включить в **Настройки → Проверять обновления**. Релизы публикуются на GitHub: <https://github.com/vxstream/HustLauncher/releases>.

## Логи и диагностика

- Последние строки запуска видны в окне **Запуск Minecraft**.
- Полные накопленные логи доступны во вкладке **Логи**.
- Лог конкретной сборки хранится в `logs/launcher-last.log` внутри папки сборки.

Если игра не запускается:

1. Откройте вкладку **Логи** и найдите первую ошибку, а не последнюю строку.
2. Проверьте версию Java в **Настройки**. Лаунчер обычно подбирает Java автоматически.
3. Проверьте свободное место и доступ к интернету.
4. Убедитесь, что моды соответствуют загрузчику и версии Minecraft.
5. Временно отключите недавно добавленные моды.
6. Если проблема повторяется, приложите `launcher-last.log`, версию лаунчера, ОС, версию Minecraft и тип загрузчика.

## Где хранятся данные

### Linux

```text
~/.config/HustLauncher/
```

### Windows

```text
%APPDATA%/HustLauncher/
```

Внутри находятся аккаунты, версии Minecraft, библиотеки, ассеты, настройки, сборки и логи. Перед ручным удалением или переносом рекомендуется закрыть лаунчер через меню трея.

## Сборка из исходников

Требуются Node.js 22+ и npm.

```bash
git clone https://github.com/vxstream/HustLauncher.git
cd HustLauncher
npm ci
npm run typecheck
npm run build
```

Для разработки:

```bash
npm run dev
```

Локальная упаковка:

```bash
npm run dist:linux
npm run dist:win
```

Windows-артефакты обычно собираются GitHub Actions. Для Microsoft-входа при сборке должен быть доступен `HUST_MS_CLIENT_ID` — публичный Azure-клиент с включённым Device Code Flow.

## Участие в разработке

1. Создайте fork и отдельную ветку.
2. Внесите изменение.
3. Выполните `npm run typecheck` и `npm run build`.
4. Создайте pull request с описанием проблемы и способа проверки.

## Как создан проект

Hust:Launcher создан в формате **vibe coding** при участии **Claude Sonnet 5.5** и **GPT-6 Luna**. Все изменения проверяются, собираются и тестируются в репозитории перед публикацией релизов.

## Лицензия

Проект распространяется под лицензией MIT.

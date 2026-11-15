# Dexterverse

Фан-сайт вселенной «Декстера»: [dexterverse.online](https://dexterverse.online). Четыре сериала («Декстер», «Новая кровь», «Первородный грех», «Воскрешение»), свой видеоплеер, аккаунты, история просмотра, отзывы и Telegram-бот для администратора.

## Стек

Next.js 16 (сборка через webpack), React 19, Tailwind 4, Artplayer и hls.js, SQLite (`better-sqlite3`). Нужен Node 20 или новее. Тесты запускаются на Node 22 и новее.

## Запуск

```bash
npm install
npm run dev
```

Сайт откроется на `http://localhost:3005`. Сборка и запуск как на сервере: `npm run build`, затем `npm start`.

## Тесты

```bash
npm run lint       # ESLint с правилами Next.js
npm test           # логика: вход, сессии, отзывы, избранное, история, плеер, поиск, бот
npm run build
npm run test:api   # собранный сайт на временной пустой базе: настоящие запросы к API и страницам
npm run test:e2e   # браузер: плеер на тестовом видео, сценарии сайта, доступность (axe)
npm run test:all   # всё по порядку
```

Браузерным тестам нужен Playwright (`npm i -D playwright && npx playwright install chromium`, либо глобальная установка); без него они пропускаются. Видео, картинки и ответы чужих серверов в них подменяются файлами из `tests/fixtures/media`, поэтому сеть не нужна.

## Данные

Всё хранится в папке данных. На сервере это `/var/www/dexterverse_data`, на компьютере `data/`, а переменная `DATA_DIR` задаёт любую другую.

- `dexterverse.db`: пользователи, сессии, история просмотра, избранное, отзывы, статистика.
- `backups/dexterverse_ГГГГ-ММ-ДД.db`: копия базы раз в день, хранятся последние 14.
- `telegram_streams.json`, `subtitles/`, `bot_state.json`: видео в Telegram, субтитры и состояние бота, эти данные остаются файлами.
- `.auth_secret`: ключ подписи сессий, создаётся сам. Его нельзя терять и публиковать.

При первом запуске сайт один раз переносит в базу старые `users.json`, `sessions.json`, `reviews.json`, `page_views.json` и папку `progress/`. Сами файлы остаются на месте как архив, сайт их больше не читает.

## Плеер

Сервер 1 это встроенный плеер (видео из Telegram или HLS). Сервер 2 это зеркало, Сервер 3 это HDRezka Studio. Если серия не открывается на первом сервере, плеер объясняет причину и предлагает кнопку «Открыть Сервер 2».

Меню качества и субтитров строится из того, что есть у потока: у видео с одним качеством меню качества нет, у видео без субтитров нет кнопки CC.

Когда выходит новая серия идущего сезона: загрузить видео, увеличить `releasedThrough` в `RELEASE_SCHEDULE` (`lib/voices.js`) и пересобрать сайт.

## Выкладка

На сервере сайт работает под pm2 (процесс `dexterverse`), бот отдельно (`dexter-bot`):

```bash
git pull && npm install && npm run build && pm2 reload dexterverse && pm2 restart dexter-bot
```

Настройка бота описана в [bot/README.md](bot/README.md). Переменные окружения: `AUTH_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_SITE_URL`, `DATA_DIR`, `ADMIN_EMAILS` (администраторы через запятую).

Аудит, список изменений и оценки: папка [dexter-website-audit](dexter-website-audit).

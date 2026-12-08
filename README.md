# TONMAN

Главная страница в стиле y2k math / анимекор и редактор **Rainy Day** (раздел yume creators).

- `index.html`: главная (`#home`) и редактор (`#rainy-day`)
- `css/style.css`: оформление
- `js/common.js`: общая математика, шум, роутер
- `js/home.js`: фон-коллаж с облаками и волнами от нажатий, падающие буквы «tonman stuff», сапёр 10×10
- `js/scene.js`: 4 кадра анимации Rainy Day
- `js/rainy.js`: загрузка фото, отметка глаз, настройки, предпросмотр, запись видео
- `assets/umbrella.png`: зонт с вырезанным фоном
- `assets/ch/*.webp`: персонажи по умолчанию в редакторе
- `assets/st/*.webp`: стикеры с вырезанным фоном (их можно таскать мышкой)

Сборка не нужна: это обычные статические файлы.

## Как опубликовать на GitHub Pages

1. Зайди на https://github.com/new, назови репозиторий, например `tonman`, выбери **Public** и нажми **Create repository**.
2. На странице репозитория нажми **uploading an existing file** (или **Add file → Upload files**).
3. Перетащи туда всё содержимое этой папки: `index.html`, `README.md` и папки `css`, `js`, `assets`. Нажми **Commit changes**.
4. Открой **Settings → Pages**. В **Build and deployment → Source** выбери **Deploy from a branch**, ветку `main` и папку `/ (root)`. Нажми **Save**.
5. Через 1–2 минуты сайт откроется по адресу `https://ТВОЙ-НИК.github.io/tonman/`. Редактор будет по адресу `https://ТВОЙ-НИК.github.io/tonman/#rainy-day`.

Чтобы обновить сайт, загрузи изменённые файлы так же (**Add file → Upload files**). Pages пересоберётся сам.

## Проверка у себя на компьютере

Открывать `index.html` двойным щелчком не стоит: браузер запретит читать картинку зонта из файла, и сапёр не построится. Запусти в папке `python3 -m http.server` и открой http://localhost:8000.

## Видео

Видео записывается в браузере. Chrome, Edge и Safari сохраняют MP4, Firefox сохраняет WebM. Пока идёт запись, не сворачивай вкладку.

# PRODAZHNY / STORE — Telegram Mini App (прототип)

Статичное приложение без сборки: `index.html`, `styles.css`, `app.js`, `data.js`, папка `img/`.
Товары (20 в наличии + 4 проданных) взяты из t.me/prodazhnystore по состоянию на 02.12.2026.

## Что умеет
- Каталог: категории, поиск, быстрый фильтр по размеру, сортировка (новые / дешевле / дороже / бренд)
- Шторка фильтров: бренд, размер, диапазон цены, показ проданного
- Переключение валюты BYN / ₽
- Карточка товара: галерея со свайпом, замеры, состояние, похожие товары, «Спросить продавца», ссылка на пост
- Избранное и корзина (сохраняются в Telegram CloudStorage + localStorage)
- Оформление: открывает чат @prodazhnyq с готовым текстом заказа
- Нативные кнопки Telegram (MainButton, BackButton), вибро-отклик, цвета темы Telegram
- Диплинк на товар: `https://t.me/<bot>/<app>?startapp=10935`

## Локально
```bash
python3 -m http.server 5173
```

## Как подключить к боту
1. Залить папку на любой HTTPS-хостинг (Netlify Drop, Vercel, GitHub Pages, Cloudflare Pages).
2. В @BotFather: `/mybots` → бот → Bot Settings → Menu Button → указать URL.
   Или `/newapp`, чтобы получить ссылку вида `t.me/<bot>/<app>`.

## Данные
`data.js` → `window.PRODUCTS`. Поля: `title, brand, category, sizes, sizeLabel, byn, rub, condition, measurements, images, sold, url`.
Для продакшена можно заменить на загрузку из API или Google Sheets.

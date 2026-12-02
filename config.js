// Настройки магазина. Чтобы показать демо новому клиенту, достаточно поменять этот файл.
window.STORE_CONFIG = {
  // Название: logo[0] / logo[1]
  logo: ['DEMO', 'STORE'],
  title: 'Demo Store',

  // Telegram-username менеджера, которому уходит заказ (без @).
  // Пусто — кнопка оформления покажет текст заказа вместо перехода в чат.
  manager: '',

  // Прямая ссылка на мини-апп из BotFather (/newapp), например https://t.me/your_bot/store.
  // Нужна для кнопки «Поделиться» — ссылка откроет сразу карточку товара.
  appLink: '',

  // Ссылки в подвале и в корзине. Пустые не показываются.
  links: [
    // { label: 'Канал', url: 'https://t.me/your_channel' },
    // { label: 'Отзывы', url: 'https://t.me/your_reviews' },
  ],

  // Валюты: первая — по умолчанию. Ключи должны совпадать с price в data.js.
  currencies: [
    { code: 'BYN', label: 'BYN', suffix: ' BYN' },
    { code: 'RUB', label: '₽ RUB', suffix: ' ₽' },
  ],

  // Сколько часов товар считается новым (бейдж NEW)
  newHours: 24,

  // Категории в порядке показа
  categories: [
    { id: 'all', name: 'Все' },
    { id: 'knit', name: 'Трикотаж' },
    { id: 'sweat', name: 'Свитшоты' },
    { id: 'hoodie', name: 'Худи' },
    { id: 'outer', name: 'Верхняя одежда' },
    { id: 'longsleeve', name: 'Лонгсливы' },
    { id: 'tee', name: 'Футболки и поло' },
  ],

  note: 'Замеры сняты вручную, погрешность 1–2 см.',
};

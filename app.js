(() => {
  'use strict';

  /* ================= Config ================= */
  const CFG = window.STORE_CONFIG || {};
  const MANAGER = (CFG.manager || '').replace(/^@/, '');
  const CATEGORIES = CFG.categories || [{ id: 'all', name: 'Все' }];
  const CURRENCIES = CFG.currencies || [{ code: 'BYN', label: 'BYN', suffix: ' BYN' }];
  const NEW_HOURS = CFG.newHours || 24;
  const img = (name, size = 'thumb') => `img/${size}/${name}`;
  const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

  /* ================= Telegram ================= */
  const tg = window.Telegram && window.Telegram.WebApp;
  const inTg = !!(tg && tg.initData);
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (inTg) document.body.classList.add('tg');
      tg.setHeaderColor && tg.setHeaderColor('bg_color');
      tg.setBackgroundColor && tg.setBackgroundColor('bg_color');
    } catch (e) { /* старые клиенты */ }
  }
  const haptic = (type = 'light') => {
    try {
      if (!inTg) return;
      if (type === 'success' || type === 'error') tg.HapticFeedback.notificationOccurred(type);
      else if (type === 'select') tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.impactOccurred(type);
    } catch (e) {}
  };
  const openLink = (url) => {
    if (inTg && /^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url);
    else if (inTg) tg.openLink(url);
    else window.open(url, '_blank', 'noopener');
  };

  /* ================= Storage ================= */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
      try { if (inTg && tg.CloudStorage) tg.CloudStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
    },
  };

  /* ================= State ================= */
  const ALL = window.PRODUCTS.slice();
  const byId = new Map(ALL.map((p) => [String(p.id), p]));
  const isNew = (p) => (p.ageHours ?? 1e9) < NEW_HOURS;
  const curCodes = CURRENCIES.map((c) => c.code);

  const state = {
    cat: 'all',
    q: '',
    sort: 'new',
    brands: new Set(),
    sizes: new Set(),
    priceMin: null,
    priceMax: null,
    showSold: false,
    currency: curCodes.includes(store.get('cur')) ? store.get('cur') : curCodes[0],
    cart: store.get('cart', []).filter((id) => byId.has(String(id)) && !byId.get(String(id)).sold),
    fav: store.get('fav', []).filter((id) => byId.has(String(id))),
  };

  // Подтянуть корзину/избранное из CloudStorage Telegram (между устройствами)
  if (inTg && tg.CloudStorage) {
    try {
      tg.CloudStorage.getItems(['cart', 'fav', 'cur'], (err, res) => {
        if (err || !res) return;
        try {
          if (res.cart) state.cart = JSON.parse(res.cart).filter((id) => byId.has(String(id)) && !byId.get(String(id)).sold);
          if (res.fav) state.fav = JSON.parse(res.fav).filter((id) => byId.has(String(id)));
          if (res.cur && curCodes.includes(JSON.parse(res.cur))) state.currency = JSON.parse(res.cur);
          renderAll();
        } catch (e) {}
      });
    } catch (e) {}
  }

  /* ================= Helpers ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const curInfo = (code) => CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
  const priceOf = (p, cur = state.currency) => (p.price ? p.price[cur] : null) ?? null;
  const fmt = (n, cur = state.currency) => (n == null ? '—' : n.toLocaleString('ru-RU') + curInfo(cur).suffix);
  const altCur = () => (CURRENCIES.length > 1 ? curCodes[(curCodes.indexOf(state.currency) + 1) % curCodes.length] : null);
  const altPrice = (n, cur) => (cur && n != null ? fmt(n, cur) : '');
  const catName = (id) => (CATEGORIES.find((c) => c.id === id) || {}).name || '';
  const inCart = (id) => state.cart.includes(id);
  const isFav = (id) => state.fav.includes(id);

  let toastT;
  const toast = (msg) => {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('on'), 1600);
  };

  const icons = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1.1 8.4 3.2 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5c3.4 0 5.5 3.4 4.1 6.8C19.5 16.4 12 21 12 21z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 3v13M7 8l5-5 5 5M5 14v5h14v-5"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
  };

  /* ================= Filtering ================= */
  function matches(p, { ignoreCat = false, ignoreSize = false } = {}) {
    if (!state.showSold && p.sold) return false;
    if (!ignoreCat && state.cat !== 'all' && p.category !== state.cat) return false;
    if (state.brands.size && !state.brands.has(p.brand)) return false;
    if (!ignoreSize && state.sizes.size && !p.sizes.some((s) => state.sizes.has(s))) return false;
    const pr = priceOf(p);
    if (state.priceMin != null && (pr == null || pr < state.priceMin)) return false;
    if (state.priceMax != null && (pr == null || pr > state.priceMax)) return false;
    if (state.q) {
      const hay = `${p.title} ${p.brand} ${catName(p.category)} ${p.sizeLabel || ''}`.toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  function sorted(list) {
    const l = list.slice();
    const sold = (p) => (p.sold ? 1 : 0);
    const by = {
      new: (a, b) => (a.ageHours ?? 0) - (b.ageHours ?? 0),
      cheap: (a, b) => (priceOf(a) ?? 1e9) - (priceOf(b) ?? 1e9),
      expensive: (a, b) => (priceOf(b) ?? -1) - (priceOf(a) ?? -1),
      brand: (a, b) => a.brand.localeCompare(b.brand) || a.title.localeCompare(b.title),
    }[state.sort];
    return l.sort((a, b) => sold(a) - sold(b) || by(a, b));
  }

  const activeFilterCount = () =>
    state.brands.size + (state.priceMin != null ? 1 : 0) + (state.priceMax != null ? 1 : 0) + (state.showSold ? 1 : 0);

  /* ================= Render: catalog ================= */
  function cardHTML(p) {
    const tag = p.sold ? '' : isNew(p) ? '<span class="tag new">NEW</span>' : '';
    return `
      <a class="card ${p.sold ? 'sold' : ''}" href="#/p/${p.id}">
        <div class="ph">
          <img src="${img(p.images[0])}" alt="${esc(p.title)}" loading="lazy" decoding="async" />
          ${tag}
          <button class="fav ${isFav(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="В избранное">${icons.heart}</button>
        </div>
        <div class="meta">
          <div class="b">${esc(p.brand)}</div>
          <div class="t">${esc(p.title.replace(p.brand, '').trim() || p.title)}</div>
          <div class="row">
            <span class="p">${p.sold ? 'Продано' : fmt(priceOf(p))}</span>
            ${p.sizeLabel ? `<span class="s">${esc(p.sizes.join('/'))}</span>` : ''}
          </div>
        </div>
      </a>`;
  }

  function renderChips() {
    $('#categoryChips').innerHTML = CATEGORIES.map((c) => {
      const n = ALL.filter((p) => (c.id === 'all' || p.category === c.id) && matches(p, { ignoreCat: true })).length;
      if (c.id !== 'all' && n === 0 && state.cat !== c.id) return '';
      return `<button class="chip ${state.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${c.name}<span class="n">${n}</span></button>`;
    }).join('');

    const sizesPresent = SIZE_ORDER.filter((s) => ALL.some((p) => p.sizes.includes(s)));
    const strip = sizesPresent.map((s) => `<button class="size ${state.sizes.has(s) ? 'on' : ''}" data-size="${s}">${s}</button>`).join('');
    $('#sizeStrip').innerHTML = strip;
  }

  function renderGrid() {
    const list = sorted(ALL.filter((p) => matches(p)));
    $('#grid').innerHTML = list.map(cardHTML).join('');
    $('#emptyState').hidden = list.length > 0;
    const avail = list.filter((p) => !p.sold).length;
    $('#resultCount').textContent = `${avail} ${plural(avail, 'товар', 'товара', 'товаров')} в наличии` + (list.length > avail ? ` · ${list.length - avail} продано` : '');
    const dirty = state.cat !== 'all' || state.q || state.sizes.size || activeFilterCount();
    $('#resetBtn').hidden = !dirty;
    $('#filterDot').hidden = activeFilterCount() === 0;
  }

  function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  function renderBadges() {
    const c = state.cart.length, f = state.fav.length;
    $('#cartCount').hidden = !c; $('#cartCount').textContent = c;
    $('#favCount').hidden = !f; $('#favCount').textContent = f;
    $('#currencyBtn').textContent = curInfo(state.currency).label;
    $('#currencyBtn').hidden = CURRENCIES.length < 2;
  }

  function renderCatalog() { renderChips(); renderGrid(); renderBadges(); }

  /* ================= Render: product ================= */
  function renderProduct(id) {
    const p = byId.get(String(id));
    const v = $('#view-product');
    if (!p) { v.innerHTML = '<div class="empty"><p>Товар не найден</p></div>'; return; }

    const similar = ALL.filter((x) => x.id !== p.id && !x.sold && (x.category === p.category || x.brand === p.brand))
      .sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 8);

    v.innerHTML = `
      <div class="p-top">
        <button class="back" data-back aria-label="Назад" ${inTg ? 'style="visibility:hidden"' : ''}>${icons.back}</button>
        <div style="display:flex;gap:8px">
          <button data-share="${p.id}" aria-label="Поделиться">${icons.share}</button>
          <button class="heart ${isFav(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="В избранное">${icons.heart}</button>
        </div>
      </div>
      <div class="gallery">
        <div class="slides" id="slides">${p.images.map((src, i) => `<img src="${img(src, 'full')}" alt="${esc(p.title)} — фото ${i + 1}" decoding="async" ${i ? '' : 'fetchpriority="high"'}/>`).join('')}</div>
        <div class="dots" id="dots">${p.images.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>
      </div>
      <div class="thumbs" id="thumbs">${p.images.map((src, i) => `<img src="${img(src)}" data-i="${i}" class="${i ? '' : 'on'}" alt="" decoding="async"/>`).join('')}</div>
      <div class="p-body">
        <div class="p-brand">${esc(p.brand)} · ${esc(catName(p.category))}</div>
        <h1 class="p-title">${esc(p.title)}</h1>
        ${p.sold
          ? '<div class="sold-banner">Этот товар уже продан</div>'
          : `<div class="p-price"><b>${fmt(priceOf(p))}</b><span>${altPrice(priceOf(p, altCur()), altCur())}</span></div>`}
        <div class="facts">
          <div class="fact"><small>Размер</small><strong>${esc(p.sizeLabel || '—')}</strong></div>
          <div class="fact"><small>Состояние</small><strong>${esc(cap(p.condition))}</strong></div>
        </div>
        ${p.measurements.length ? `
          <div class="section-title">Замеры</div>
          <div class="meas">${p.measurements.map(([k, val]) => `<div><span>${esc(k)}</span><b>${esc(val)}</b></div>`).join('')}</div>
          ${CFG.note ? `<p class="note">${esc(CFG.note)}</p>` : ''}` : ''}
        <div class="p-links">
          <button class="btn ghost" data-ask="${p.id}">Спросить продавца</button>
          ${p.url ? `<button class="btn ghost" data-open="${esc(p.url)}">Пост в канале</button>` : ''}
        </div>
        ${similar.length ? `<div class="section-title">Похожие</div><div class="similar">${similar.map(cardHTML).join('')}</div>` : ''}
      </div>
      <div class="bar ${inTg ? 'tg-hide' : ''}">
        <button class="btn ghost heart ${isFav(p.id) ? 'on' : ''}" data-fav="${p.id}" aria-label="В избранное">${icons.heart}</button>
        <button class="btn primary" data-cart="${p.id}" ${p.sold ? 'disabled' : ''}>${p.sold ? 'Продано' : inCart(p.id) ? 'В корзине — перейти' : 'Добавить в корзину'}</button>
      </div>`;

    // галерея: точки и миниатюры
    const slides = $('#slides', v);
    const sync = () => {
      const i = Math.round(slides.scrollLeft / slides.clientWidth);
      v.querySelectorAll('#dots i').forEach((d, j) => d.classList.toggle('on', i === j));
      v.querySelectorAll('#thumbs img').forEach((d, j) => d.classList.toggle('on', i === j));
    };
    slides.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    $('#thumbs', v).addEventListener('click', (e) => {
      const i = e.target.dataset.i;
      if (i != null) { slides.scrollTo({ left: i * slides.clientWidth, behavior: 'smooth' }); haptic('select'); }
    });
    window.scrollTo(0, 0);
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ================= Render: cart / fav ================= */
  function renderCart() {
    const v = $('#view-cart');
    const items = state.cart.map((id) => byId.get(String(id))).filter(Boolean);
    const total = (cur) => items.reduce((s, p) => s + (priceOf(p, cur) || 0), 0);
    v.innerHTML = `
      <div class="page-head">
        <button class="icon-btn back" data-back aria-label="Назад">${icons.back}</button>
        <h2>Корзина</h2>
        ${items.length ? '<button class="link" data-clear>Очистить</button>' : ''}
      </div>
      ${items.length ? `
        <div class="cart-list">${items.map((p) => `
          <div class="ci">
            <a href="#/p/${p.id}"><img src="${img(p.images[0])}" alt=""/></a>
            <div class="info">
              <div class="b">${esc(p.brand)}</div>
              <a class="t" href="#/p/${p.id}" style="color:inherit">${esc(p.title)}</a>
              <div class="s">Размер ${esc(p.sizeLabel || '—')}</div>
              <div class="bottom"><span class="p">${fmt(priceOf(p))}</span>
                <button class="rm" data-rm="${p.id}" aria-label="Удалить">${icons.trash}</button></div>
            </div>
          </div>`).join('')}
        </div>
        <div class="summary">
          <div><span>Товаров</span><span>${items.length}</span></div>
          <div><span>Доставка</span><span>по договорённости</span></div>
          <div class="tot"><span>Итого</span><span>${fmt(total(state.currency))}</span></div>
          ${altCur() ? `<div style="color:var(--hint);font-size:13px"><span></span><span>≈ ${fmt(total(altCur()), altCur())}</span></div>` : ''}
        </div>
        <p class="howto">${MANAGER
          ? `После нажатия «Оформить заказ» откроется чат с менеджером <b>@${esc(MANAGER)}</b> с готовым сообщением — останется его отправить.`
          : 'После нажатия «Оформить заказ» менеджер получит готовое сообщение: список вещей, размеры и сумму.'}</p>
        <div class="bar ${inTg ? 'tg-hide' : ''}"><button class="btn primary" data-checkout>Оформить заказ · ${fmt(total(state.currency))}</button></div>
      ` : `
        <div class="empty"><div class="empty-emoji">🛍</div><p>Корзина пуста</p><a class="btn ghost" href="#/">В каталог</a></div>`}
    `;
  }

  function renderFav() {
    const v = $('#view-fav');
    const items = state.fav.map((id) => byId.get(String(id))).filter(Boolean);
    v.innerHTML = `
      <div class="page-head">
        <button class="icon-btn back" data-back aria-label="Назад">${icons.back}</button>
        <h2>Избранное</h2>
      </div>
      ${items.length
        ? `<main class="grid" style="padding-top:14px">${items.map(cardHTML).join('')}</main>`
        : `<div class="empty"><div class="empty-emoji">🤍</div><p>Нажмите ♥ на товаре, чтобы сохранить его</p><a class="btn ghost" href="#/">В каталог</a></div>`}
    `;
  }

  /* ================= Actions ================= */
  function toggleFav(id) {
    id = +id;
    state.fav = isFav(id) ? state.fav.filter((x) => x !== id) : [...state.fav, id];
    store.set('fav', state.fav);
    haptic(isFav(id) ? 'success' : 'light');
    toast(isFav(id) ? 'Добавлено в избранное' : 'Убрано из избранного');
    document.querySelectorAll(`[data-fav="${id}"]`).forEach((b) => b.classList.toggle('on', isFav(id)));
    renderBadges();
    if (route().name === 'fav') renderFav();
  }

  function addToCart(id) {
    id = +id;
    const p = byId.get(String(id));
    if (!p || p.sold) return;
    if (inCart(id)) { go('#/cart'); return; }
    state.cart = [...state.cart, id];
    store.set('cart', state.cart);
    haptic('success');
    toast('Добавлено в корзину');
    renderBadges();
    syncButtons();
    const b = document.querySelector(`#view-product [data-cart="${id}"]`);
    if (b) b.textContent = 'В корзине — перейти';
  }

  function removeFromCart(id) {
    state.cart = state.cart.filter((x) => x !== +id);
    store.set('cart', state.cart);
    haptic('light');
    renderBadges(); renderCart(); syncButtons();
  }

  function orderText(items) {
    const lines = items.map((p, i) => `${i + 1}. ${p.title}, размер ${p.sizeLabel || '—'} — ${fmt(priceOf(p))}${p.url ? '\n' + p.url : ''}`);
    const total = items.reduce((s, p) => s + (priceOf(p) || 0), 0);
    return `Здравствуйте! Хочу оформить заказ:\n\n${lines.join('\n')}\n\nИтого: ${fmt(total)}`;
  }

  function checkout() {
    const items = state.cart.map((id) => byId.get(String(id))).filter(Boolean);
    if (!items.length) return;
    haptic('medium');
    const text = orderText(items);
    // В рабочей версии: POST на бэкенд с initData, бот пересылает заказ менеджеру.
    sendToManager(text, 'Заказ');
  }

  function sendToManager(text, title) {
    if (MANAGER) return openLink(`https://t.me/${MANAGER}?text=${encodeURIComponent(text)}`);
    // Демо-режим: менеджер не указан — показываем, что получит продавец
    const msg = `Демо: в рабочей версии это сообщение уйдёт менеджеру в Telegram.\n\n${text}`;
    try { navigator.clipboard && navigator.clipboard.writeText(text); } catch (e) {}
    if (inTg && tg.showAlert) { try { return tg.showAlert(msg.slice(0, 4000)); } catch (e) {} }
    alert(msg);
  }

  function ask(id) {
    const p = byId.get(String(id));
    const text = `Здравствуйте! Вопрос по товару: ${p.title}, размер ${p.sizeLabel || '—'}${p.url ? '\n' + p.url : ''}`;
    sendToManager(text, 'Вопрос продавцу');
  }

  function share(id) {
    const p = byId.get(String(id));
    const url = CFG.appLink ? `${CFG.appLink}?startapp=${p.id}` : location.href.split('#')[0] + `#/p/${p.id}`;
    const text = `${p.title} — ${p.sold ? 'продано' : fmt(priceOf(p))}`;
    openLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
  }

  /* ================= Telegram buttons ================= */
  let mainHandler = null;
  function setMain(text, handler, { active = true } = {}) {
    if (!inTg) return;
    const mb = tg.MainButton;
    if (mainHandler) mb.offClick(mainHandler);
    if (!text) { mb.hide(); mainHandler = null; return; }
    mainHandler = handler;
    mb.setParams({ text, is_active: active, is_visible: true });
    mb.onClick(mainHandler);
  }

  function syncButtons() {
    if (!inTg) return;
    const r = route();
    r.name === 'catalog' ? tg.BackButton.hide() : tg.BackButton.show();
    if (r.name === 'product') {
      const p = byId.get(String(r.id));
      if (!p || p.sold) setMain(p && p.sold ? 'Продано' : '', () => {}, { active: false });
      else if (inCart(p.id)) setMain('В корзине — оформить', () => go('#/cart'));
      else setMain(`В корзину · ${fmt(priceOf(p))}`, () => addToCart(p.id));
    } else if (r.name === 'cart') {
      const items = state.cart.map((id) => byId.get(String(id))).filter(Boolean);
      const total = items.reduce((s, p) => s + (priceOf(p) || 0), 0);
      setMain(items.length ? `Оформить заказ · ${fmt(total)}` : '', checkout);
    } else if (state.cart.length) {
      setMain(`Корзина · ${state.cart.length} ${plural(state.cart.length, 'товар', 'товара', 'товаров')}`, () => go('#/cart'));
    } else setMain('');
  }
  if (inTg) tg.BackButton.onClick(() => back());

  /* ================= Router ================= */
  function route() {
    const h = location.hash || '#/';
    let m;
    if ((m = h.match(/^#\/p\/(\d+)/))) return { name: 'product', id: m[1] };
    if (h.startsWith('#/cart')) return { name: 'cart' };
    if (h.startsWith('#/fav')) return { name: 'fav' };
    return { name: 'catalog' };
  }
  let catalogScroll = 0;
  let lastRoute = 'catalog';
  function go(hash) { if (location.hash !== hash) location.hash = hash; }
  function back() {
    if (history.length > 1 && lastRoute !== 'catalog-direct') history.back();
    else go('#/');
  }
  function onRoute() {
    const r = route();
    if (lastRoute === 'catalog' && r.name !== 'catalog') catalogScroll = window.scrollY;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    if (r.name === 'product') renderProduct(r.id);
    if (r.name === 'cart') renderCart();
    if (r.name === 'fav') renderFav();
    if (r.name === 'catalog') renderCatalog();
    $(`#view-${r.name}`).classList.add('active');
    if (r.name === 'catalog') requestAnimationFrame(() => window.scrollTo(0, catalogScroll));
    else if (r.name !== 'product') window.scrollTo(0, 0);
    lastRoute = r.name;
    syncButtons();
  }
  window.addEventListener('hashchange', onRoute);

  function renderAll() { onRoute(); }

  /* ================= Filter sheet ================= */
  const sheet = $('#filterSheet'), backdrop = $('#sheetBackdrop');
  let draft = null;
  function openSheet() {
    draft = { brands: new Set(state.brands), sizes: new Set(state.sizes), priceMin: state.priceMin, priceMax: state.priceMax, showSold: state.showSold };
    renderSheet();
    sheet.classList.add('on'); backdrop.classList.add('on');
    haptic('light');
    if (inTg) tg.MainButton.hide();
  }
  function closeSheet() { sheet.classList.remove('on'); backdrop.classList.remove('on'); syncButtons(); }
  function renderSheet() {
    const brands = [...new Set(ALL.map((p) => p.brand))].sort();
    $('#brandOpts').innerHTML = brands.map((b) => {
      const n = ALL.filter((p) => p.brand === b && (draft.showSold || !p.sold)).length;
      return `<button class="opt ${draft.brands.has(b) ? 'on' : ''}" data-dbrand="${esc(b)}">${esc(b)} <span style="opacity:.5">${n}</span></button>`;
    }).join('');
    const sizes = SIZE_ORDER.filter((s) => ALL.some((p) => p.sizes.includes(s)));
    $('#sizeOpts').innerHTML = sizes.map((s) => `<button class="opt ${draft.sizes.has(s) ? 'on' : ''}" data-dsize="${s}">${s}</button>`).join('');
    $('#priceMin').value = draft.priceMin ?? '';
    $('#priceMax').value = draft.priceMax ?? '';
    const prices = ALL.filter((p) => !p.sold).map((p) => priceOf(p));
    $('#priceMin').placeholder = `от ${Math.min(...prices).toLocaleString('ru-RU')}`;
    $('#priceMax').placeholder = `до ${Math.max(...prices).toLocaleString('ru-RU')}`;
    $('#priceCur').textContent = curInfo(state.currency).suffix.trim();
    $('#soldToggle').checked = draft.showSold;
  }
  function applySheet() {
    const num = (v) => (v === '' || v == null ? null : Math.max(0, +v));
    Object.assign(state, {
      brands: draft.brands, sizes: draft.sizes,
      priceMin: num($('#priceMin').value), priceMax: num($('#priceMax').value),
      showSold: $('#soldToggle').checked,
    });
    closeSheet(); renderCatalog(); haptic('success');
  }
  function resetFilters() {
    Object.assign(state, { cat: 'all', q: '', brands: new Set(), sizes: new Set(), priceMin: null, priceMax: null, showSold: false });
    $('#searchInput').value = '';
    renderCatalog();
  }

  /* ================= Events ================= */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a');
    if (!t) return;
    const d = t.dataset;
    if (d.fav) { e.preventDefault(); e.stopPropagation(); return toggleFav(d.fav); }
    if (d.cat) { state.cat = d.cat; haptic('select'); renderCatalog(); t.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); return; }
    if (d.size) { state.sizes.has(d.size) ? state.sizes.delete(d.size) : state.sizes.add(d.size); haptic('select'); return renderCatalog(); }
    if (d.dbrand) { draft.brands.has(d.dbrand) ? draft.brands.delete(d.dbrand) : draft.brands.add(d.dbrand); haptic('select'); return renderSheet(); }
    if (d.dsize) { draft.sizes.has(d.dsize) ? draft.sizes.delete(d.dsize) : draft.sizes.add(d.dsize); haptic('select'); return renderSheet(); }
    if (d.cart) return addToCart(d.cart);
    if (d.rm) return removeFromCart(d.rm);
    if (d.clear !== undefined && t.hasAttribute('data-clear')) { state.cart = []; store.set('cart', []); renderBadges(); renderCart(); return syncButtons(); }
    if (t.hasAttribute('data-checkout')) return checkout();
    if (t.hasAttribute('data-back')) return back();
    if (d.ask) return ask(d.ask);
    if (d.share) return share(d.share);
    if (d.open) return openLink(d.open);
    if (t.hasAttribute('data-tg')) { e.preventDefault(); return openLink(t.href); }
    if (t.tagName === 'A' && t.getAttribute('href')?.startsWith('#/')) haptic('light');
  });

  $('#cartNavBtn').onclick = () => go('#/cart');
  $('#favNavBtn').onclick = () => go('#/fav');
  $('#currencyBtn').onclick = () => {
    state.currency = altCur() || state.currency;
    store.set('cur', state.currency);
    state.priceMin = state.priceMax = null;
    haptic('select'); renderCatalog(); syncButtons();
  };
  $('#sortSelect').onchange = (e) => { state.sort = e.target.value; haptic('select'); renderGrid(); };
  let qT;
  $('#searchInput').addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => { state.q = e.target.value.trim(); renderCatalog(); }, 150); });
  $('#searchInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  $('#filterBtn').onclick = openSheet;
  backdrop.onclick = closeSheet;
  $('#sheetApply').onclick = applySheet;
  $('#sheetReset').onclick = () => { draft = { brands: new Set(), sizes: new Set(), priceMin: null, priceMax: null, showSold: false }; renderSheet(); };
  $('#soldToggle').onchange = (e) => { draft.showSold = e.target.checked; renderSheet(); };
  $('#resetBtn').onclick = resetFilters;
  $('#emptyReset').onclick = resetFilters;

  // Открытие конкретного товара по ссылке t.me/<bot>/<app>?startapp=10935
  try {
    const sp = inTg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
    if (sp && byId.has(sp)) { history.replaceState(null, '', '#/'); location.hash = `#/p/${sp}`; }
  } catch (e) {}

  // Фото: при сбое сети пробуем загрузить ещё раз (до 2 повторов)
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLImageElement)) return;
    const n = +(el.dataset.retry || 0);
    if (n >= 2) return;
    el.dataset.retry = n + 1;
    const src = el.getAttribute('src').split('?')[0];
    setTimeout(() => { el.src = `${src}?r=${n + 1}`; }, 800 * (n + 1));
  }, true);

  // Брендинг из config.js
  (() => {
    const [a, b] = CFG.logo || ['DEMO', 'STORE'];
    $('#logo').innerHTML = b ? `${esc(a)}<span>/</span>${esc(b)}` : esc(a);
    if (CFG.title) document.title = CFG.title;
    const links = (CFG.links || []).filter((l) => l && l.url);
    $('#footer').innerHTML = links.map((l) => `${esc(l.label)} <a href="${esc(l.url)}" data-tg>${esc(l.url.replace(/^https:\/\/t\.me\//, '@'))}</a>`).join(' · ');
    $('#footer').hidden = !links.length;
  })();

  renderAll();
})();

(() => {
  'use strict';

  const Shop = window.Shop;
  const Cart = window.ShopCart;
  const page = document.documentElement.dataset.page;
  const favoriteKey = 'impulse.favorites';
  const recentKey = 'electron.recent-products';
  const dialogue = document.getElementById('cart-dialog');
  const status = document.getElementById('shop-status');
  const icons = {
    heart: '<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6l1.2 1.2L12 21l7.6-7.6 1.2-1.2a5.4 5.4 0 0 0 0-7.6Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    compare: '<path d="M4 20h16M7 16V9m5 7V4m5 12v-5"/>'
  };

  function element(tag, attributes = {}, contents = []) {
    const node = document.createElement(tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
    node.append(...contents);
    return node;
  }

  function icon(name) {
    // Пути иконок — константы приложения, данные каталога сюда не попадают.
    return new DOMParser().parseFromString(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      icons[name] + '</svg>', 'image/svg+xml'
    ).documentElement;
  }

  function productURL(id) {
    return 'product-' + encodeURIComponent(id) + '.html';
  }

  function image(product, sizes) {
    if (product.image) {
      const src = 'images/' + encodeURIComponent(product.image);
      const attributes = { src, alt: product.alt, width: 247, height: 220, loading: 'lazy', decoding: 'async' };
      if (product.thumbnail) {
        attributes.srcset = 'images/' + encodeURIComponent(product.thumbnail) + ' 144w, ' + src + ' 179w';
        attributes.sizes = sizes;
      }
      return element('img', attributes);
    }
    const base = 'images/' + encodeURIComponent(product.id);
    return element('img', { src: base + '.jpg', alt: product.alt, width: 840, height: 630,
      srcset: base + '-480.jpg 480w, ' + base + '.jpg 840w', sizes, loading: 'lazy', decoding: 'async' });
  }

  function productCard(product, favorites) {
    const href = productURL(product.id);
    const media = element('a', { class: 'product-card__media' + (product.image ? ' packshot' : ''), href, tabindex: -1 }, [
      image(product, '(min-width: 1000px) 25vw, 50vw')
    ]);
    const favorite = element('button', { type: 'button', class: 'icon-button favorite-button',
      'data-favorite': product.id, 'aria-pressed': favorites.has(product.id), 'aria-label': 'Избранное: ' + product.name }, [icon('heart')]);
    const compare = element('button', { type: 'button', class: 'icon-button compare-button',
      'data-compare': product.id, 'aria-pressed': window.ShopDiscovery.isSelected(product.id),
      'aria-label': 'Сравнить: ' + product.name, title: 'Добавить к сравнению' }, [icon('compare')]);
    const add = element('button', { type: 'button', class: 'icon-button add-button',
      'data-add': product.id, 'aria-label': 'В корзину: ' + product.name }, [icon('plus')]);
    const price = element('div', { class: 'product-price' }, [element('strong', {}, [Shop.formatPrice(product.price)])]);
    if (product.oldPrice) price.append(element('del', {}, [Shop.formatPrice(product.oldPrice)]));
    if (!product.stock) add.disabled = true;

    const card = element('article', { class: 'product-card', 'data-product': product.id }, [media]);
    if (product.badge) card.append(element('span', { class: 'product-badge' }, [product.badge]));
    card.append(favorite, compare, element('div', { class: 'product-card__info' }, [
      element('p', { class: 'product-type' }, [product.type]),
      element('h3', { class: 'product-card__title' }, [element('a', { href }, [product.name])]),
      element('div', { class: 'product-card__bottom' }, [price, add])
    ]));
    return card;
  }

  const plurals = new Intl.PluralRules('ru-RU');

  function countLabel(count) {
    const noun = { one: 'товар', few: 'товара', many: 'товаров', other: 'товара' };
    return count + ' ' + noun[plurals.select(count)];
  }

  function updateHeader() {
    const favoriteCount = Shop.readList(favoriteKey).length;
    const cartCount = Cart.getItems().reduce((sum, item) => sum + item.quantity, 0);
    for (const [selector, count, label] of [
      ['[data-favorite-count]', favoriteCount, 'Избранное'],
      ['[data-cart-count]', cartCount, 'Корзина']
    ]) {
      const badge = document.querySelector(selector);
      badge.hidden = count === 0;
      badge.textContent = count > 99 ? '99+' : count;
      badge.parentElement.setAttribute('aria-label', count ? label + ', ' + countLabel(count) : label);
    }
  }

  function favoriteSet() {
    return new Set(Shop.readList(favoriteKey));
  }

  function updateFavorites() {
    const favorites = favoriteSet();
    document.querySelectorAll('[data-favorite]').forEach((button) => {
      button.setAttribute('aria-pressed', favorites.has(button.dataset.favorite));
    });
    updateHeader();
  }

  function renderGrid(grid, products) {
    const favorites = favoriteSet();
    grid.replaceChildren(...products.map((product) => productCard(product, favorites)));
  }

  function setupCatalog(products) {
    const form = document.getElementById('catalog-filter');
    const query = new URLSearchParams(location.search);
    const search = form.elements.q;
    const category = form.elements.category;
    const sort = form.elements.sort;
    const minPrice = form.elements.min;
    const maxPrice = form.elements.max;
    const priceControl = form.querySelector('.price-filter');
    if (priceControl) priceControl.open = matchMedia('(min-width: 860px)').matches;
    const scopedGrid = document.querySelector('[data-catalog-grid]');
    const count = document.querySelector('[data-result-count]');
    const empty = document.querySelector('[data-catalog-empty]');
    search.value = query.get('q') || '';
    if (Object.hasOwn(Shop.categories, query.get('category'))) category.value = query.get('category');
    if ([...sort.options].some((option) => option.value === query.get('sort'))) sort.value = query.get('sort');

    function filter() {
      const term = search.value.trim().toLocaleLowerCase('ru-RU');
      const minimum = Number(minPrice?.value) || 0;
      const maximum = maxPrice?.value ? Number(maxPrice.value) : Infinity;
      const results = products.filter((p) => (!category.value || p.category === category.value)
        && p.price >= minimum && p.price <= maximum
        && [p.name, p.type, p.description, Shop.categories[p.category]].join(' ').toLocaleLowerCase('ru-RU').includes(term));
      if (sort.value === 'price-asc') results.sort((a, b) => a.price - b.price);
      if (sort.value === 'price-desc') results.sort((a, b) => b.price - a.price);
      if (sort.value === 'name') results.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
      renderGrid(scopedGrid, results);
      count.textContent = countLabel(results.length);
      empty.hidden = results.length !== 0;
      form.querySelectorAll('[data-home-category]').forEach((button) => {
        button.setAttribute('aria-pressed', button.dataset.homeCategory === category.value);
      });
    }

    form.addEventListener('input', filter);
    form.addEventListener('click', (event) => {
      const button = event.target.closest('[data-home-category]');
      if (!button) return;
      category.value = button.dataset.homeCategory;
      filter();
    });
    form.addEventListener('reset', () => setTimeout(filter));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      filter();
    });
    filter();

    // Показываем пример расчёта скидки для первого товара каталога.
    const output = document.querySelector('[data-practice-output]');
    if (!output) return;
    const demo = products[0];
    const percent = 10;
    const discount = Shop.calculateDiscount(demo.price, percent);
    const priceWithDiscount = Shop.calculateFinalPrice(demo.price, percent);
    const summary = Shop.createProductSummary(demo);
    console.info('Расчёт скидки', { demo, discount, priceWithDiscount, summary });
    output.textContent = summary + '. Скидка 10%: '
      + Shop.formatPrice(discount) + '. Цена со скидкой: ' + Shop.formatPrice(priceWithDiscount) + '.';
  }

  function renderFavorites(products) {
    const grid = document.querySelector('[data-favorites-grid]');
    const selection = document.querySelector('[data-favorites-selection]');
    const favorites = favoriteSet();
    const results = products.filter((product) => favorites.has(product.id));
    renderGrid(grid, results);
    if (selection) {
      selection.hidden = results.length === 0;
      selection.querySelector('[data-favorites-total]').textContent = countLabel(results.length);
    }
    document.querySelector('[data-favorites-empty]').hidden = results.length > 0;
  }

  function rememberProduct(id) {
    try {
      const previous = Shop.readList(recentKey).filter((value) => typeof value === 'string');
      Shop.saveList(recentKey, [...new Set([id, ...previous])].slice(0, 6));
    } catch {
      // Карточка остаётся доступной при отключённом хранилище.
    }
  }

  function showRecentProducts(byId) {
    const section = document.querySelector('[data-recent-viewed]');
    if (!section) return;
    const list = section.querySelector('[data-recent-list]');
    const empty = section.querySelector('[data-recent-empty]');
    const clear = section.querySelector('[data-recent-clear]');

    function render() {
      const recent = Shop.readList(recentKey).map((id) => byId.get(id)).filter(Boolean);
      list.replaceChildren(...recent.map((product) => {
        const thumbnail = image(product, '48px');
        thumbnail.alt = '';
        thumbnail.width = thumbnail.height = 48;
        return element('li', { class: 'account-order account-order-summary recent-product-row' }, [
          element('a', { class: 'text-link recent-product-link', href: productURL(product.id) }, [thumbnail, product.name]),
          element('span', {}, [Shop.formatPrice(product.price)])
        ]);
      }));
      empty.hidden = recent.length > 0;
      clear.hidden = recent.length === 0;
    }

    clear.addEventListener('click', () => {
      try {
        Shop.saveList(recentKey, []);
      } catch {
        status.textContent = 'Браузер не разрешил очистить историю.';
        return;
      }
      render();
      section.querySelector('h2').focus();
    });
    window.addEventListener('storage', (event) => {
      if (event.key === recentKey || event.key === null) render();
    });
    window.addEventListener('pageshow', render);
    render();
  }

  async function start() {
    const products = await Shop.loadProducts();
    const byId = new Map(products.map((product) => [product.id, product]));
    if (page === 'product') {
      const id = document.querySelector('.product-detail [data-add]')?.dataset.add;
      if (byId.has(id)) {
        rememberProduct(id);
        window.addEventListener('pageshow', (event) => {
          if (event.persisted) rememberProduct(id);
        });
      }
    }
    if (page === 'account') showRecentProducts(byId);
    if (page === 'catalog' || page === 'index') setupCatalog(products.filter((product) => !product.legacy));
    if (page === 'favorites') renderFavorites(products);
    if (page === 'cart' || page === 'order') window.ShopCheckout.start(page, products);
    window.ShopDiscovery.start(products);

    document.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-close-dialog')) dialogue.close();

      const product = byId.get(button.dataset.favorite || button.dataset.add);
      if (!product) return;

      if (button.dataset.favorite) {
        const favorites = favoriteSet();
        const wasSaved = favorites.delete(product.id);
        if (!wasSaved) favorites.add(product.id);
        Shop.saveList(favoriteKey, [...favorites]);
        if (page === 'favorites') {
          renderFavorites(products);
          const next = document.querySelector('[data-favorites-grid] [data-favorite], [data-favorites-empty]:not([hidden]) a');
          next?.focus();
        }
        updateFavorites();
        status.textContent = product.name + (wasSaved ? ' удалён из избранного' : ' добавлен в избранное');
      }

      if (button.dataset.add) {
        const oldQuantity = Cart.getItems().find((item) => item.id === product.id)?.quantity || 0;
        const quantity = Cart.setQuantity(product.id, oldQuantity + 1, product.stock);
        updateHeader();
        dialogue.querySelector('[data-dialog-message]').textContent = quantity > oldQuantity
          ? product.name + ' · ' + quantity + ' шт. в корзине'
          : 'Доступное количество товара ' + product.name + ' уже в корзине.';
        dialogue.showModal();
      }
    });
    window.addEventListener('storage', () => {
      if (page === 'favorites') renderFavorites(products);
      updateFavorites();
    });
    updateFavorites();
  }

  window.ShopUI = { element, productURL, image, countLabel, updateHeader };

  start().catch((error) => {
    console.error(error);
    const message = element('p', { class: 'container form-error', role: 'alert' }, [
      'Не удалось запустить магазин. Убедись, что открываешь его из полностью распакованной папки, и обнови страницу.'
    ]);
    document.getElementById('main-content').prepend(message);
  });
})();

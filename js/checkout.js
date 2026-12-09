(() => {
  'use strict';

  const Shop = window.Shop;
  const Cart = window.ShopCart;
  const preferencesKey = 'impulse.checkout';

  function getPreferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(preferencesKey));
      return {
        delivery: saved?.delivery === 'courier' ? 'courier' : 'pickup',
        promo: typeof saved?.promo === 'string' ? saved.promo.slice(0, 24) : ''
      };
    } catch {
      return { delivery: 'pickup', promo: '' };
    }
  }

  function savePreferences(preferences) {
    localStorage.setItem(preferencesKey, JSON.stringify(preferences));
  }

  function renderTotals(result) {
    for (const field of ['subtotal', 'discount', 'shipping', 'total']) {
      document.querySelector('[data-' + field + ']').textContent = Shop.formatPrice(result[field]);
    }
  }

  function start(page, products) {
    const { element, productURL, image, updateHeader } = window.ShopUI;
    const byId = new Map(products.map((p) => [p.id, p]));
    const preferences = getPreferences();
    const delivery = document.getElementById(page === 'cart' ? 'delivery' : 'order-delivery');
    delivery.value = preferences.delivery;
    let quoteVersion = 0;

    function getQuote(render) {
      const version = ++quoteVersion;
      const items = Cart.getItems();
      const { delivery, promo } = preferences;
      render(Cart.quoteLocal(products, items, delivery, promo));
      Cart.quote(products, items, delivery, promo).then((result) => {
        if (version === quoteVersion) render(result, true);
      });
    }

    if (page === 'cart') {
      const lines = document.querySelector('[data-cart-lines]');
      const layout = document.querySelector('[data-cart-layout]');
      const empty = document.querySelector('[data-cart-empty]');
      const promo = document.getElementById('promo');
      const promoFeedback = document.querySelector('[data-promo-feedback]');
      promo.value = preferences.promo;

      function render(result, totalsOnly) {
        layout.hidden = result.count === 0;
        empty.hidden = result.count > 0;
        renderTotals(result);
        promoFeedback.textContent = !preferences.promo ? '' : result.promoValid
          ? 'Промокод применён: скидка 10%.' : 'Промокод не найден.';
        if (totalsOnly) return;
        const previousFocus = document.activeElement?.dataset;
        const focusId = previousFocus?.id;
        const focusChange = previousFocus?.change;

        lines.replaceChildren(...result.lines.map((line) => {
          const product = byId.get(line.id);
          const minus = element('button', { class: 'icon-button', type: 'button',
            'data-change': 'minus', 'data-id': line.id, 'aria-label': 'Уменьшить количество: ' + product.name }, ['−']);
          const plus = element('button', { class: 'icon-button', type: 'button',
            'data-change': 'plus', 'data-id': line.id, 'aria-label': 'Увеличить количество: ' + product.name }, ['+']);
          plus.disabled = line.quantity >= product.stock;
          const remove = element('button', { class: 'remove-item', type: 'button', 'data-change': 'remove',
            'data-id': line.id, 'aria-label': 'Удалить: ' + product.name }, ['Удалить']);
          return element('li', { class: 'cart-row' }, [
            image(product, '74px'),
            element('div', {}, [
              element('a', { href: productURL(line.id) }, [product.name]),
              element('div', { class: 'cart-row__amount' }, [Shop.formatPrice(line.amount)])
            ]),
            element('div', { class: 'cart-row__controls' }, [minus, element('output', {}, [String(line.quantity)]), plus, remove])
          ]);
        }));

        if (focusId && focusChange) {
          const buttons = [...lines.querySelectorAll('button:not(:disabled)')];
          const target = buttons.find((button) => button.dataset.id === focusId && button.dataset.change === focusChange)
            || buttons.find((button) => button.dataset.id === focusId) || buttons[0] || empty.querySelector('a');
          target.focus();
        }
      }

      lines.addEventListener('click', (event) => {
        const button = event.target.closest('[data-change]');
        if (!button) return;
        const { id, change } = button.dataset;
        const quantity = Cart.getItems().find((item) => item.id === id)?.quantity || 0;
        Cart.setQuantity(id, change === 'remove' ? 0 : quantity + (change === 'plus' ? 1 : -1), byId.get(id).stock);
        updateHeader();
        getQuote(render);
      });

      delivery.addEventListener('change', () => {
        preferences.delivery = delivery.value;
        savePreferences(preferences);
        getQuote(render);
      });
      document.getElementById('promo-form').addEventListener('submit', (event) => {
        event.preventDefault();
        preferences.promo = promo.value.trim();
        savePreferences(preferences);
        getQuote(render);
      });
      window.addEventListener('storage', () => getQuote(render));
      getQuote(render);
      return;
    }

    const orderForm = document.getElementById('order-form');
    const layout = document.querySelector('[data-order-layout]');
    const empty = document.querySelector('[data-order-empty]');
    const success = document.getElementById('success-message');
    const alert = document.getElementById('order-error');
    const addressField = document.querySelector('[data-address-field]');
    const address = document.getElementById('order-address');
    const phone = document.getElementById('order-phone');
    const name = document.getElementById('order-name');
    const profile = window.ShopAccount.getProfile();
    if (!name.value) name.value = profile.name;
    const email = document.getElementById('order-email');
    if (!email.value) email.value = profile.email;
    const submit = orderForm.querySelector('button[type="submit"]');
    let submitting = false;

    function render(result) {
      if (!success.hidden) return;
      layout.hidden = result.count === 0;
      empty.hidden = result.count > 0;
      document.querySelector('[data-order-count]').textContent = window.ShopUI.countLabel(result.count);
      renderTotals(result);
    }

    function syncAddress() {
      addressField.hidden = preferences.delivery !== 'courier';
      address.required = !addressField.hidden;
      address.disabled = addressField.hidden;
      address.setCustomValidity('');
    }
    syncAddress();

    delivery.addEventListener('change', () => {
      preferences.delivery = delivery.value;
      savePreferences(preferences);
      syncAddress();
      getQuote(render);
    });

    orderForm.addEventListener('input', (event) => {
      event.target.removeAttribute('aria-invalid');
      event.target.setCustomValidity?.('');
      alert.textContent = '';
    });

    orderForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitting) return;
      name.setCustomValidity(name.value.trim().length >= 2 ? '' : 'Введите имя.');
      const number = phone.value.replace(/\D/g, '');
      const validPhone = /^[0-9+()\s-]+$/.test(phone.value)
        && (number.length === 10 || (number.length === 11 && /^[78]/.test(number)));
      phone.setCustomValidity(validPhone ? '' : 'Введите корректный телефон.');
      if (address.required) address.setCustomValidity(address.value.trim().length >= 5 ? '' : 'Введите адрес доставки.');

      const fields = [...orderForm.elements].filter((field) => field.willValidate);
      const invalid = fields.filter((field) => !field.validity.valid);
      fields.forEach((field) => field.removeAttribute('aria-invalid'));
      if (invalid.length) {
        invalid.forEach((field) => field.setAttribute('aria-invalid', 'true'));
        alert.textContent = 'Проверь выделенные поля и подтверди оформление заявки.';
        orderForm.reportValidity();
        return;
      }

      submitting = true;
      submit.disabled = true;
      try {
        const items = Cart.getItems();
        const deliveryMethod = preferences.delivery;
        const result = await Cart.quote(products, items, deliveryMethod, preferences.promo);
        if (JSON.stringify(items) !== JSON.stringify(Cart.getItems())) {
          alert.textContent = 'Корзина изменилась в другой вкладке. Проверь итог и отправь заявку ещё раз.';
          getQuote(render);
          return;
        }
        if (!result.count) {
          render(result);
          return;
        }
        Cart.clear();
        savePreferences({ delivery: 'pickup', promo: '' });
        updateHeader();
        orderForm.reset();
        const orderItems = result.lines
          .map(({ id, quantity }) => `${byId.get(id)?.name || id} × ${quantity}`).join(', ');
        const saved = window.ShopAccount.recordOrder(result.total, deliveryMethod, orderItems);
        document.querySelector('[data-order-success]').textContent = 'Итого: ' + Shop.formatPrice(result.total)
          + '. Способ получения: ' + (deliveryMethod === 'courier' ? 'курьер.' : 'самовывоз.')
          + (saved ? '' : ' Браузер не разрешил сохранить заявку в личном кабинете.');
        layout.hidden = true;
        success.hidden = false;
        success.focus();
      } finally {
        submitting = false;
        submit.disabled = false;
      }
    });
    window.addEventListener('storage', () => getQuote(render));
    getQuote(render);
  }

  window.ShopCheckout = { start };
})();

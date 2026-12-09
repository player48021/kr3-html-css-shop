(() => {
  'use strict';

  const key = 'impulse.compare';
  const limit = 3;

  function selectedIds() {
    return window.Shop.readList(key).filter((id) => typeof id === 'string').slice(0, limit);
  }

  function isSelected(id) {
    return selectedIds().includes(id);
  }

  function compareRows(products, differencesOnly) {
    const specs = products.map((product) => new Map(product.specs));
    const labels = new Set(specs.flatMap((attributes) => [...attributes.keys()]));
    const rows = [
      { label: 'Цена', values: products.map((p) => p.price) },
      { label: 'Категория', values: products.map((p) => p.type) },
      { label: 'Наличие', values: products.map((p) => p.stock > 0 ? 'В наличии' : 'Нет в наличии') },
      ...[...labels].map((label) => ({ label, values: specs.map((attributes) => attributes.get(label) || '—') }))
    ];
    return differencesOnly && products.length > 1
      ? rows.filter(({ values }) => new Set(values).size > 1)
      : rows;
  }

  function start(products) {
    const { element, productURL, image, countLabel } = window.ShopUI;
    const Shop = window.Shop;
    const byId = new Map(products.map((product) => [product.id, product]));
    const toggle = document.getElementById('compare-differences');
    const region = document.querySelector('[data-compare-table]');
    const empty = document.querySelector('[data-compare-empty]');
    const guidance = document.querySelector('[data-compare-guidance]');
    const message = document.querySelector('[data-compare-status]');
    let toastTimer;

    function announce(text) {
      message.hidden = false;
      message.textContent = text;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { message.hidden = true; }, 3000);
    }

    function refresh() {
      const selection = selectedIds().map((id) => byId.get(id)).filter(Boolean);
      const ids = new Set(selection.map(({ id }) => id));
      document.querySelectorAll('button[data-compare]').forEach((button) => {
        button.setAttribute('aria-pressed', ids.has(button.dataset.compare));
      });
      document.querySelectorAll('[data-compare-count]').forEach((count) => {
        count.textContent = selection.length ? ' (' + selection.length + ')' : '';
      });
      if (!region) return;
      empty.hidden = selection.length > 0;
      region.hidden = selection.length === 0;
      guidance.hidden = selection.length !== 1;
      toggle.disabled = selection.length < 2;
      if (!selection.length) {
        region.replaceChildren();
        return;
      }

      const columns = selection.map((product) => element('th', { scope: 'col' }, [
        image(product, '140px'),
        element('a', { href: productURL(product.id) }, [product.name]),
        element('button', { type: 'button', class: 'remove-item', 'data-compare-remove': product.id,
          'aria-label': 'Убрать из сравнения: ' + product.name }, ['Убрать'])
      ]));
      const rows = compareRows(selection, toggle.checked).map(({ label, values }) => element('tr', {}, [
        element('th', { scope: 'row' }, [label]),
        ...values.map((value) => element('td', {}, [
          typeof value === 'number' ? Shop.formatPrice(value) : value
        ]))
      ]));
      region.replaceChildren(element('table', { class: 'product-table compare-table' }, [
        element('caption', { class: 'sr-only' }, ['Сравнение: ' + countLabel(selection.length)]),
        element('thead', {}, [element('tr', {}, [element('th', { scope: 'col' }, ['Характеристика']), ...columns])]),
        element('tbody', {}, rows)
      ]));
    }

    document.addEventListener('click', (event) => {
      const preset = event.target.closest('button[data-compare-pair]');
      if (preset) {
        const ids = preset.dataset.comparePair.split(' ');
        if (ids.length !== 2 || new Set(ids).size !== 2 || !ids.every((id) => byId.has(id))) return;
        Shop.saveList(key, ids);
        refresh();
        announce('В таблице сравнения выбраны две модели.');
        document.getElementById('compare-title').focus();
        return;
      }

      const button = event.target.closest('button[data-compare], button[data-compare-remove]');
      if (!button) return;
      const id = button.dataset.compare || button.dataset.compareRemove;
      const product = byId.get(id);
      if (!product) return;
      const ids = new Set(selectedIds());
      if (ids.delete(id)) {
        announce(product.name + ' удалён из сравнения.');
      } else {
        if (ids.size >= limit) {
          announce('Можно сравнить до трёх товаров. Убери один в таблице сравнения.');
          return;
        }
        ids.add(id);
        announce(product.name + ' добавлен в сравнение.');
      }
      Shop.saveList(key, [...ids]);
      refresh();
      if (button.dataset.compareRemove) {
        (region.querySelector('button') || empty.querySelector('a')).focus();
      }
    });
    toggle?.addEventListener('change', refresh);
    window.addEventListener('storage', refresh);
    refresh();
  }

  window.ShopDiscovery = { start, compareRows, isSelected, limit };
})();

(() => {
  'use strict';

  const { calculateDiscount, readList, saveList } = window.Shop;
  const key = 'impulse.cart';

  function getItems() {
    return readList(key).filter((item) => item && typeof item.id === 'string'
      && Number.isSafeInteger(item.quantity) && item.quantity > 0);
  }

  function setQuantity(id, quantity, stock) {
    const next = Math.min(stock, Math.max(0, Math.trunc(quantity) || 0));
    const items = getItems().filter((item) => item.id !== id);
    if (next) items.push({ id, quantity: next });
    saveList(key, items);
    return next;
  }

  function quoteLocal(products, items, delivery, promo) {
    const quantities = new Map();
    for (const { id, quantity } of items) {
      if (Number.isSafeInteger(quantity) && quantity > 0) {
        quantities.set(id, Math.min(1000, (quantities.get(id) || 0) + quantity));
      }
    }

    const lines = products.flatMap((product) => {
      const quantity = Math.min(quantities.get(product.id) || 0, product.stock);
      return quantity ? [{ id: product.id, quantity, amount: product.price * quantity }] : [];
    });
    const subtotal = lines.reduce((total, item) => total + item.amount, 0);
    const count = lines.reduce((total, item) => total + item.quantity, 0);
    const code = promo.trim().toUpperCase();
    const hasDiscount = code === 'ELECTRON10' || code === 'IMPULSE10';
    const promoValid = code === '' || hasDiscount;
    const discount = hasDiscount ? calculateDiscount(subtotal, 10) : 0;
    const discounted = subtotal - discount;
    const shipping = delivery === 'courier' && count && discounted < 15000 ? 490 : 0;
    return { lines, count, subtotal, discount, shipping, total: discounted + shipping, promoValid };
  }

  async function quote(products, items, delivery, promo) {
    if (location.protocol === 'file:' || location.hostname.endsWith('.github.io')) {
      return quoteLocal(products, items, delivery, promo);
    }
    try {
      const response = await fetch('api/cart/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, delivery, promo }),
        signal: AbortSignal.timeout(2500)
      });
      if (response.ok && response.headers.get('Content-Type')?.includes('application/json')) {
        return await response.json();
      }
    } catch {
      // Статическая версия использует тот же каталог и правила расчёта.
    }
    return quoteLocal(products, items, delivery, promo);
  }

  function clear() {
    saveList(key, []);
  }

  window.ShopCart = { getItems, setQuantity, quote, quoteLocal, clear };
})();

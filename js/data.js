(() => {
  'use strict';

  const rubles = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB', maximumFractionDigits: 0
  });
  const categories = {
    phones: 'Смартфоны',
    tablets: 'Планшеты',
    laptops: 'Ноутбуки',
    gaming: 'Консоли',
    audio: 'Наушники',
    wear: 'Смарт-часы',
    desk: 'Для работы',
    power: 'Зарядки'
  };

  function formatPrice(price) {
    return rubles.format(price);
  }

  function calculateDiscount(price, discountPercent) {
    return Math.round(price * discountPercent / 100);
  }

  function calculateFinalPrice(price, discountPercent) {
    return price - calculateDiscount(price, discountPercent);
  }

  function getProductStatus(product) {
    return product.stock > 0 ? 'В наличии' : 'Нет в наличии';
  }

  function createProductSummary(product) {
    return product.name + ' · ' + formatPrice(product.price) + ' · ' + getProductStatus(product);
  }

  let catalogRequest;
  function loadProducts() {
    catalogRequest ??= readCatalog();
    return catalogRequest;
  }

  async function readCatalog() {
    if (location.protocol !== 'file:') {
      try {
        const response = await fetch('data/products.json?v=photo-descriptions', { signal: AbortSignal.timeout(2500) });
        if (response.ok) {
          const products = await response.json();
          if (Array.isArray(products) && products.length && products.every((product) => typeof product?.id === 'string')) {
            return products;
          }
        }
      } catch {
        // На локальных файлах и при недоступности сервера используется копия из поставки.
      }
    }

    if (!Array.isArray(window.ShopProducts) || !window.ShopProducts.length) {
      throw new Error('В поставке не найдены данные каталога');
    }
    return window.ShopProducts;
  }

  function readList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function saveList(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  window.Shop = { categories, formatPrice, calculateDiscount, calculateFinalPrice,
    getProductStatus, createProductSummary, loadProducts, readList, saveList };
})();

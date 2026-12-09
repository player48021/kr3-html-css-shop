(() => {
  'use strict';

  const cards = [...document.querySelectorAll('[data-shop-stat]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const formatter = new Intl.NumberFormat('ru-RU');

  const mappedImage = document.querySelector('img[usemap="#galaxy-details"]');
  if (mappedImage && 'ResizeObserver' in window) {
    const areas = [...document.querySelectorAll('#galaxy-details area')].map((area) => ({
      area,
      coordinates: area.coords.split(',').map(Number)
    }));
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const scale = [width / Number(mappedImage.getAttribute('width')), height / Number(mappedImage.getAttribute('height'))];
      for (const { area, coordinates } of areas) {
        area.coords = coordinates.map((value, index) => Math.round(value * scale[index % 2])).join(',');
      }
    });
    observer.observe(mappedImage);
  }

  function countUp(display, target) {
    const duration = 560;
    let start;
    display.textContent = '0';

    function tick(now) {
      start ??= now;
      const progress = motion.matches ? 1 : Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 2;
      display.textContent = formatter.format(Math.floor(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  async function setup() {
    const values = { compare: window.ShopDiscovery.limit };

    try {
      const active = (await window.Shop.loadProducts()).filter((product) => !product.legacy);
      values.models = active.length;
      values.categories = new Set(active.map((product) => product.category)).size;
    } catch {
      // Начальные значения уже есть в HTML.
    }

    const targets = new Map(cards.map((card) => {
      const final = card.querySelector('[data-stat-final]');
      const display = card.querySelector('.stat-value');
      const target = values[card.dataset.shopStat] ?? Number(final.textContent);
      final.textContent = display.textContent = formatter.format(target);
      return [card, { display, target }];
    }));

    if (motion.matches || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (motion.matches) continue;

        const { display, target } = targets.get(entry.target);
        entry.target.classList.add('stat-card--counted');
        countUp(display, target);
      }
    }, { threshold: 0.45 });

    cards.forEach((card) => observer.observe(card));
  }

  setup();
})();

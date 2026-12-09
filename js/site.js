(() => {
  'use strict';

  const root = document.documentElement;
  const themeKey = 'electron.theme';
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    root.dataset.theme = theme;
    themeColor?.setAttribute('content', theme === 'dark' ? '#171c19' : '#f8f7f3');
  }

  try {
    applyTheme(localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light');
  } catch {
    applyTheme('light');
  }

  const icons = {
    account: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
    moon: '<path d="M20.9 13.4A9.1 9.1 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-3.7A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M8.5 10h7m-7 3.5h5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    send: '<path d="M3 11.5 21 3l-5.8 18-3.5-8.2L3 11.5Zm8.7 1.3L21 3"/>'
  };

  function icon(name, className = '') {
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
  }

  const topics = [
    { question: 'Подобрать товар', pattern: /каталог|подобра|выбра|что купить/, message: 'В каталоге можно отфильтровать товары по категории и цене. Если укажешь название модели, я подскажу, есть ли она в витрине.', links: [['Открыть каталог', 'catalog.html']] },
    { question: 'Условия доставки', pattern: /достав|курьер|самовывоз|забрат|пункт/, message: 'Самовывоз бесплатный. Доставка курьером стоит 490 ₽ и бесплатна при сумме от 15 000 ₽ после скидки.', links: [['Адрес самовывоза', 'contacts.html#location'], ['Открыть корзину', 'cart.html']] },
    { question: 'Как оформить заказ?', pattern: /заказ|заявк|оформ|оплат|корзин/, message: 'Добавь товар в корзину, выбери способ получения и заполни форму. После подтверждения заявка сохранится в личном кабинете.', links: [['Открыть корзину', 'cart.html'], ['Личный кабинет', 'account.html']] },
    { question: 'Есть промокод?', pattern: /промокод|скидк|electron10/, message: 'Промокод ELECTRON10 даёт скидку 10% на товары. Введи его в калькуляторе корзины.', links: [['Применить в корзине', 'cart.html']] },
    { pattern: /возврат|верну|гаранти/, message: 'Условия возврата описаны в разделе вопросов о магазине.', links: [['Вопросы о доставке и возврате', 'index.html#faq']] },
    { pattern: /избран|сохран|сравн/, message: 'Сохраняй товары сердечком, а для сравнения отмечай до трёх моделей значком с колонками.', links: [['Избранное', 'favorites.html'], ['Сравнение', 'compare.html']] }
  ];

  function answerFor(question) {
    const text = question.toLocaleLowerCase('ru-RU');
    const topic = topics.find(({ pattern }) => pattern.test(text));
    if (topic) return topic;

    const matches = (window.ShopProducts || []).filter(({ legacy, name }) => {
      const model = name.toLocaleLowerCase('ru-RU');
      return !legacy && (text.includes(model) || (text.length > 2 && model.includes(text)));
    }).slice(0, 3);
    if (matches.length) {
      return {
        message: 'В каталоге нашёл такие модели.',
        links: matches.map(({ name, id, price }) => [
          name + ' · ' + window.Shop.formatPrice(price), 'product-' + encodeURIComponent(id) + '.html'
        ])
      };
    }

    return {
      message: 'Могу помочь с каталогом, доставкой, промокодом и оформлением заказа. Если ищешь модель, попробуй ввести её название.',
      links: [['Поиск по каталогу', 'catalog.html?q=' + encodeURIComponent(question) + '#search']]
    };
  }

  function addAssistant() {
    document.body.insertAdjacentHTML('beforeend', `
      <button class="corner-button assistant-toggle" type="button" aria-label="Личный ассистент"
        title="Личный ассистент" aria-controls="shop-assistant" aria-expanded="false">${icon('message')}</button>
      <button class="corner-button back-to-top" type="button" aria-label="Наверх" title="Наверх">
        <img src="images/up-arrow.png" width="32" height="32" alt="">
        <span aria-hidden="true">UP</span>
      </button>
      <dialog class="assistant-panel" id="shop-assistant" aria-labelledby="assistant-title">
        <header class="assistant-header">
          <span class="assistant-symbol">${icon('message')}</span>
          <h2 id="assistant-title">Личный ассистент</h2>
          <button class="icon-button" type="button" data-assistant-close aria-label="Закрыть ассистента">${icon('close')}</button>
        </header>
        <div class="assistant-log" role="log" aria-label="Сообщения ассистента">
          <div class="assistant-bubble">Привет! Помогу найти товар и отвечу на вопросы о заказе.</div>
        </div>
        <div class="assistant-topics"></div>
        <form class="assistant-form">
          <label for="assistant-question" class="sr-only">Вопрос ассистенту</label>
          <input id="assistant-question" placeholder="Напиши вопрос" maxlength="180" required autocomplete="off">
          <button class="icon-button" type="submit" aria-label="Отправить вопрос">${icon('send')}</button>
        </form>
      </dialog>`);

    const toggle = document.querySelector('.assistant-toggle');
    const panel = document.getElementById('shop-assistant');
    const log = panel.querySelector('.assistant-log');
    const input = document.getElementById('assistant-question');

    function ask(question) {
      const prompt = document.createElement('div');
      prompt.className = 'assistant-bubble assistant-bubble--user';
      prompt.textContent = question;

      const reply = document.createElement('div');
      reply.className = 'assistant-bubble';
      const { message, links } = answerFor(question);
      reply.textContent = message;
      for (const [label, href] of links) {
        const link = document.createElement('a');
        link.className = 'text-link';
        link.href = href;
        link.textContent = label;
        reply.append(link);
      }
      log.append(prompt, reply);
      log.scrollTop = log.scrollHeight;
    }

    for (const { question } of topics.filter(({ question }) => question)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = question;
      button.addEventListener('click', () => ask(question));
      panel.querySelector('.assistant-topics').append(button);
    }

    toggle.addEventListener('click', () => {
      if (panel.open) {
        panel.close();
      } else {
        panel.show();
        toggle.setAttribute('aria-expanded', 'true');
        panel.querySelector('[data-assistant-close]').focus();
      }
    });
    panel.querySelector('[data-assistant-close]').addEventListener('click', () => panel.close());
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') panel.close();
    });
    panel.addEventListener('close', () => {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    });
    panel.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const question = input.value.trim();
      if (!question) return;
      ask(question);
      input.value = '';
    });
    document.querySelector('.back-to-top').addEventListener('click', () => window.scrollTo({ top: 0 }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.header-actions');
    if (!header) return;
    const currentPage = root.dataset.page === 'account' ? 'aria-current="page"' : '';
    header.insertAdjacentHTML('beforeend', `
      <a class="icon-button header-account" href="account.html" aria-label="Личный кабинет"
        title="Личный кабинет" ${currentPage}>${icon('account')}</a>
      <button class="icon-button theme-toggle" type="button" aria-label="Тёмная тема"
        aria-pressed="false">${icon('moon', 'theme-moon')}${icon('sun', 'theme-sun')}</button>`);
    const button = header.querySelector('.theme-toggle');

    function updateToggle() {
      const isDark = root.dataset.theme === 'dark';
      button.setAttribute('aria-pressed', String(isDark));
      button.title = isDark ? 'Включить светлую тему' : 'Включить тёмную тему';
    }
    updateToggle();

    function saveTheme(theme) {
      applyTheme(theme);
      updateToggle();
      try {
        localStorage.setItem(themeKey, theme);
      } catch {
        // Текущая страница остаётся в выбранной теме.
      }
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    button.addEventListener('click', () => {
      if (root.hasAttribute('data-theme-motion')) return;
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      if (!document.startViewTransition || reducedMotion.matches) {
        saveTheme(theme);
        return;
      }

      const bounds = button.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const radius = Math.ceil(Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      )) + 2;
      root.style.setProperty('--theme-wave-origin', `${x}px ${y}px`);
      root.style.setProperty('--theme-wave-size', `${radius}px`);
      root.dataset.themeMotion = theme === 'dark' ? 'expand' : 'contract';

      const transition = document.startViewTransition(() => saveTheme(theme));
      transition.ready.catch(() => {});
      transition.finished.finally(() => {
        delete root.dataset.themeMotion;
        root.style.removeProperty('--theme-wave-origin');
        root.style.removeProperty('--theme-wave-size');
      }).catch(() => {});
    });
    window.addEventListener('storage', (event) => {
      if (event.key !== themeKey) return;
      applyTheme(event.newValue === 'dark' ? 'dark' : 'light');
      updateToggle();
    });
    addAssistant();
  });
})();

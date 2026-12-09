(() => {
  'use strict';

  const profileKey = 'electron.profile';
  const ordersKey = 'electron.orders';

  function getProfile() {
    try {
      const profile = JSON.parse(localStorage.getItem(profileKey));
      return {
        name: typeof profile?.name === 'string' ? profile.name : '',
        email: typeof profile?.email === 'string' ? profile.email : ''
      };
    } catch {
      return { name: '', email: '' };
    }
  }

  function validOrders() {
    return window.Shop.readList(ordersKey).filter((order) => order
      && typeof order.date === 'string' && Number.isFinite(Date.parse(order.date))
      && Number.isFinite(order.total) && typeof order.items === 'string');
  }

  function recordOrder(total, delivery, items) {
    try {
      const order = { date: new Date().toISOString(), total, delivery, items };
      window.Shop.saveList(ordersKey, [order, ...validOrders()].slice(0, 20));
      return true;
    } catch {
      return false;
    }
  }

  window.ShopAccount = { getProfile, recordOrder };

  const form = document.getElementById('profile-form');
  if (!form) return;

  const name = form.elements.namedItem('name');
  const email = form.elements.namedItem('email');
  const status = document.getElementById('profile-status');
  const orderList = document.getElementById('account-orders');
  const orderEmpty = document.getElementById('account-orders-empty');
  const formatter = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

  function renderProfile() {
    const profile = getProfile();
    name.value = profile.name;
    email.value = profile.email;
  }

  function renderOrders() {
    const orders = validOrders();
    orderEmpty.hidden = orders.length > 0;
    const { element } = window.ShopUI;
    orderList.replaceChildren(...orders.map((order) => element('li', { class: 'account-order' }, [
      element('div', { class: 'account-order-summary' }, [
        element('time', { datetime: order.date }, [formatter.format(Date.parse(order.date))]),
        element('strong', {}, [window.Shop.formatPrice(order.total)])
      ]),
      element('p', {}, [order.items]),
      element('p', {}, [order.delivery === 'courier' ? 'Курьер' : 'Самовывоз'])
    ])));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const profileName = name.value.trim();
    if (profileName.length < 2) {
      status.setAttribute('data-error', '');
      status.textContent = 'Введи имя из двух или более символов.';
      name.focus();
      return;
    }
    try {
      localStorage.setItem(profileKey, JSON.stringify({ name: profileName, email: email.value.trim() }));
      status.removeAttribute('data-error');
      status.textContent = 'Профиль сохранён.';
    } catch {
      status.setAttribute('data-error', '');
      status.textContent = 'Браузер не разрешил сохранить профиль.';
    }
  });

  renderProfile();
  renderOrders();
  window.addEventListener('pageshow', renderOrders);
  window.addEventListener('storage', (event) => {
    if (event.key === ordersKey || event.key === null) renderOrders();
  });
})();

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync('js/data.js', 'utf8'), context);
vm.runInContext(fs.readFileSync('js/cart.js', 'utf8'), context);
const quote = context.window.ShopCart.quoteLocal;
const products = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));

test('quotes catalog prices, percentage discount and paid courier delivery', () => {
  const result = quote(products, [{ id: 'phase-75', quantity: 1 }], 'courier', ' electron10 ');
  assert.equal(result.subtotal, 8490);
  assert.equal(result.discount, 849);
  assert.equal(result.shipping, 490);
  assert.equal(result.total, 8131);
});

test('applies free delivery above the threshold and zero delivery to an empty cart', () => {
  assert.equal(quote(products, [{ id: 'phase-75', quantity: 2 }], 'courier', '').total, 16980);
  assert.equal(quote(products, [], 'courier', '').total, 0);
});

test('omits an unknown SKU and caps duplicate items at stock', () => {
  const result = quote(products, [
    { id: 'phase-75', quantity: 8 },
    { id: 'phase-75', quantity: 8 },
    { id: 'invalid', quantity: 99 }
  ], 'pickup', 'bad-code');
  assert.equal(result.count, 10);
  assert.equal(result.promoValid, false);
  assert.equal(result.total, 84900);
});

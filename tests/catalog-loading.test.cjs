const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const canonical = JSON.parse(fs.readFileSync('data/products.json', 'utf8'));
const bundledScript = fs.readFileSync('js/products.js', 'utf8');
const loaderScript = fs.readFileSync('js/data.js', 'utf8');

function setup(protocol, fetch) {
  const context = vm.createContext({ window: {}, location: { protocol }, fetch, AbortSignal });
  vm.runInContext(bundledScript, context);
  vm.runInContext(loaderScript, context);
  return context.window.Shop;
}

test('opens the full catalog from disk without starting a fetch', async () => {
  let requests = 0;
  const shop = setup('file:', async () => { requests++; throw new Error('Unsupported file request'); });
  assert.equal(JSON.stringify(await shop.loadProducts()), JSON.stringify(canonical));
  assert.equal(requests, 0);
});

test('keeps the catalog usable when HTTP returns no valid data', async () => {
  const shop = setup('https:', async () => ({ ok: false }));
  assert.equal(JSON.stringify(await shop.loadProducts()), JSON.stringify(canonical));
});

test('uses the current products from a healthy HTTP endpoint', async () => {
  const updated = [{ ...canonical[0], price: 60000 }];
  const shop = setup('https:', async () => ({ ok: true, json: async () => updated }));
  assert.equal(await shop.loadProducts(), updated);
});

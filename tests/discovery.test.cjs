const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync('js/discovery.js', 'utf8'), context);
const { compareRows } = context.window.ShopDiscovery;
const products = JSON.parse(fs.readFileSync('data/products.json', 'utf8')).filter((p) => !p.legacy);

test('keeps storage differences and hides shared device category', () => {
  const phones = products.filter((p) => p.category === 'phones');
  const rows = compareRows(phones, true);
  assert.equal(rows.find((row) => row.label === 'Накопитель').values.join(','), '128 ГБ,256 ГБ');
  assert.equal(rows.some((row) => row.label === 'Категория'), false);
});

test('labels missing specifications when comparing unlike devices', () => {
  const devices = products.filter((p) => ['airpods-4', 'playstation-5-slim'].includes(p.id));
  const rows = compareRows(devices, true);
  assert.equal(rows.find((row) => row.label === 'Дисковод').values.join(','), 'Установлен,—');
});

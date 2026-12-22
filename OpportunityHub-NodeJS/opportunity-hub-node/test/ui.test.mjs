import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { icon, categoryInfo } from '../public/icons.js';
import { artwork } from '../public/art.js';
import { makeSeed } from '../src/seed.mjs';

test('client renders discovery, filters, details and guest actions', async () => {
  const elements = new Map(), events = {}, windowEvents = {}, storage = new Map();
  function element(key) {
    if (!elements.has(key)) elements.set(key, {
      innerHTML: '', open: false, textContent: '',
      classList: { toggle() {}, add() {}, remove() {} },
      querySelector() { return null; },
      showModal() { this.open = true; }, close() { this.open = false; },
      addEventListener() {}, remove() {}
    });
    return elements.get(key);
  }
  let hash = '';
  const location = { get hash() { return hash; }, set hash(v) { hash = v.startsWith('#') ? v : '#' + v; } };
  const document = {
    title: '', querySelector: element, querySelectorAll: () => [],
    addEventListener: (name, fn) => { events[name] = fn; },
    getElementById: element, createElement: () => element('created'),
    body: { append() {} }
  };
  const data = { opportunities: makeSeed(), user: null, saved: [], applications: [], teams: [], listings: [], review: [] };
  const context = {
    document, location, window: { scrollTo() {}, addEventListener: (name, fn) => { windowEvents[name] = fn; } },
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    fetch: async () => ({ ok: true, json: async () => data }), icon, categoryInfo, artwork,
    requestAnimationFrame() {}, setTimeout: () => 0, clearTimeout() {}, console
  };
  let source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  source = source.replace(/^import .*;$/gm, '');
  vm.runInNewContext(source, context);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(element('#main').innerHTML, /Every opportunity/);
  assert.match(element('#main').innerHTML, /Explore by category/);
  assert.match(element('#main').innerHTML, /Robotics Design Challenge/);
  const click = async (action, dataset = {}) => {
    const target = { closest: () => ({ dataset: { act: action, ...dataset } }) };
    await events.click({ target, preventDefault() {} });
  };
  await click('save', { id: 'demo-1' });
  assert.match(storage.get('hub-saved'), /demo-1/);
  await click('compare-add', { id: 'demo-1' });
  assert.match(storage.get('hub-compare'), /demo-1/);
  await click('category', { value: 'Hackathons' });
  windowEvents.hashchange();
  assert.match(element('#main').innerHTML, /Explore opportunities/);
  assert.match(element('#main').innerHTML, /Build for Tomorrow Hackathon/);
  assert.doesNotMatch(element('#main').innerHTML, /Robotics Design Challenge/);
  location.hash = '#opportunity/demo-1'; windowEvents.hashchange();
  assert.match(element('#main').innerHTML, /About this opportunity/);
  assert.match(element('#main').innerHTML, /fictional sample listing/);
  await click('track', { id: 'demo-1' });
  assert.equal(element('#dialog').open, true);
  assert.match(element('#dialog-content').innerHTML, /Sign in/);
});

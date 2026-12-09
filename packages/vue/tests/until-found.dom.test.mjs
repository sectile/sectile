import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestWindow } from './happy-dom.mjs';
const window = createTestWindow({ url: 'https://until-found.test/' });
for (const name of ['window', 'document', 'Element', 'HTMLElement', 'SVGElement', 'Node', 'Event', 'MutationObserver']) {
  globalThis[name] = name === 'window' ? window : window[name];
}
// happy-dom's `hidden` setter is boolean-only; supporting browsers follow the HTML
// setter, which keeps the "until-found" keyword. Vue patches `hidden` as a property.
const hiddenProperty = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'hidden');
Object.defineProperty(window.HTMLElement.prototype, 'hidden', {
  configurable: true,
  get() { const value = this.getAttribute('hidden'); return value === 'until-found' ? value : value !== null; },
  set(value) {
    if (value === 'until-found') this.setAttribute('hidden', 'until-found');
    else hiddenProperty.set.call(this, value);
  },
});
const { createApp, createSSRApp, h, nextTick, ref } = await import('vue');
const { renderToString } = await import('@vue/server-renderer');
const { DisclosureContent, DisclosureRoot, DisclosureTrigger } = await import('../.verification-dist/disclosure.js');
const { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } = await import('../.verification-dist/accordion.js');

// The browser fires `beforematch` while `hidden` is still set, then removes it.
async function find(panel) {
  panel.dispatchEvent(new window.Event('beforematch', { bubbles: true }));
  panel.removeAttribute('hidden');
  await new Promise(resolve => setTimeout(resolve, 0));
  await nextTick();
}

const disclosure = (props, content = {}) => h(DisclosureRoot, { contentId: 'details', ...props }, {
  default: () => [h(DisclosureTrigger, null, () => 'Details'), h(DisclosureContent, { hiddenUntilFound: true, ...content }, () => 'Needle')],
});

test('Vue content renders the DOM-provided until-found value on the server', async () => {
  assert.match(await renderToString(createSSRApp({ render: () => disclosure({ defaultValue: false }) })), /id="details"[^>]*hidden="until-found"/u);
  assert.doesNotMatch(await renderToString(createSSRApp({ render: () => disclosure({ defaultValue: true }) })), /hidden/u);
  assert.match(await renderToString(createSSRApp({ render: () => disclosure({ defaultValue: false }, { hiddenUntilFound: false }) })), /id="details"[^>]*hidden(?!=)/u);
});

test('Vue disclosure opens on a find match and a controlled owner can refuse or accept later', async (t) => {
  const host = document.createElement('div'); document.body.append(host);
  const model = ref(false), proposals = [];
  let accept = false;
  const app = createApp({ render: () => disclosure({ modelValue: model.value, 'onUpdate:modelValue': (value) => { proposals.push(value); if (accept) model.value = value; } }) });
  app.mount(host);
  t.after(() => { app.unmount(); host.remove(); });
  const panel = host.querySelector('#details');
  assert.equal(panel.getAttribute('hidden'), 'until-found');
  await find(panel);
  assert.deepEqual(proposals, [true]);
  assert.equal(panel.getAttribute('hidden'), 'until-found', 'refusal restores the closed value');
  accept = true;
  await find(panel);
  assert.equal(model.value, true);
  assert.equal(panel.hasAttribute('hidden'), false, 'a later acceptance is not undone');
});

test('Vue accordion opens the found item through Core expansion', async (t) => {
  const host = document.createElement('div'); document.body.append(host);
  const app = createApp({ render: () => h(AccordionRoot, { items: ['a', 'b'], defaultValue: 'a' }, {
    default: () => ['a', 'b'].map(value => h(AccordionItem, { value, key: value }, { default: () => [
      h(AccordionHeader, null, () => h(AccordionTrigger, null, () => value)),
      h(AccordionContent, { hiddenUntilFound: true, 'data-content': value }, () => `${value} needle`),
    ] })),
  }) });
  app.mount(host);
  t.after(() => { app.unmount(); host.remove(); });
  const [first, second] = ['a', 'b'].map(value => host.querySelector(`[data-content="${value}"]`));
  assert.equal(first.hasAttribute('hidden'), false); assert.equal(second.getAttribute('hidden'), 'until-found');
  await find(second);
  assert.equal(second.hasAttribute('hidden'), false);
  assert.equal(first.getAttribute('hidden'), 'until-found', 'single expansion closes the previous item');
});

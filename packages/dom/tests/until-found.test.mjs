import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { createAccordion, getAccordionPanelAttributes } from '../.verification-dist/accordion.js';
import { createDisclosure, getDisclosureContentAttributes } from '../.verification-dist/disclosure.js';
import { connectFoundReveal } from '../.verification-dist/presence.js';

// The browser fires `beforematch` while `hidden` is still set, then removes it.
async function find(panel) {
  panel.dispatchEvent(new panel.ownerDocument.defaultView.Event('beforematch', { bubbles: true }));
  panel.removeAttribute('hidden');
  await new Promise(resolve => setTimeout(resolve, 0));
}

test('until-found projections stay opt-in and closed-only', () => {
  assert.equal(getDisclosureContentAttributes({ open: false }).hidden, true);
  assert.equal(getDisclosureContentAttributes({ open: false }, { hiddenUntilFound: true }).hidden, 'until-found');
  assert.equal(getDisclosureContentAttributes({ open: true }, { hiddenUntilFound: true }).hidden, false);
  const state = { has: id => id === 'open' };
  assert.equal(getAccordionPanelAttributes(state, 'closed', { hiddenUntilFound: true }).hidden, 'until-found');
  assert.equal(getAccordionPanelAttributes(state, 'open', { hiddenUntilFound: true }).hidden, false);
});

test('a found disclosure opens through Core and a controlled refusal re-hides after the reveal', async () => {
  const window = new Window(), document = window.document;
  const trigger = document.createElement('button'), panel = document.createElement('div');
  document.body.append(trigger, panel);
  const open = createDisclosure({ trigger, panel, hiddenUntilFound: true });
  assert.equal(panel.getAttribute('hidden'), 'until-found');
  await find(panel);
  assert.equal(open.getSnapshot().state.open, true); assert.equal(panel.hasAttribute('hidden'), false);
  open.disconnect();

  const proposals = [];
  const refused = createDisclosure({ trigger, panel, open: false, hiddenUntilFound: true, onOpenChange: value => proposals.push(value) });
  await find(panel);
  assert.deepEqual(proposals, [true]);
  assert.equal(refused.getSnapshot().state.open, false);
  assert.equal(panel.getAttribute('hidden'), 'until-found', 'the closed projection returns after the browser reveal');
  refused.disconnect();
  await find(panel);
  assert.deepEqual(proposals, [true], 'disconnect removes the find listener');
  window.close();
});

test('a found accordion panel follows Core expansion and refusal', async () => {
  const window = new Window(), document = window.document;
  const root = document.createElement('div'), first = document.createElement('div'), second = document.createElement('div');
  root.append(first, second); document.body.append(root);
  const accordion = createAccordion({ root, items: ['a', 'b'], defaultValue: ['a'], hiddenUntilFound: true });
  const paint = () => { accordion.setPanelAttributes(first, 'a'); accordion.setPanelAttributes(second, 'b'); };
  paint();
  assert.equal(first.hasAttribute('hidden'), false); assert.equal(second.getAttribute('hidden'), 'until-found');
  await find(second); paint();
  assert.deepEqual(accordion.getSnapshot().state.openIDs, ['b'], 'single expansion stays with Core');
  assert.equal(first.getAttribute('hidden'), 'until-found');

  const refused = createAccordion({ root, items: ['a', 'b'], value: ['b'], hiddenUntilFound: true });
  accordion.disconnect();
  refused.setPanelAttributes(first, 'a');
  await find(first);
  assert.deepEqual(refused.getSnapshot().state.openIDs, ['b']);
  assert.equal(first.getAttribute('hidden'), 'until-found');
  refused.disconnect();
  window.close();
});

test('a found reveal checks the owner again before restoring', async () => {
  const window = new Window(), panel = window.document.createElement('div');
  window.document.body.append(panel); panel.setAttribute('hidden', 'until-found');
  let open = false, restores = 0;
  // A controlled owner accepts after the request returns, before the reveal completes.
  const disconnect = connectFoundReveal(panel, { open: () => { queueMicrotask(() => { open = true; }); }, isOpen: () => open, restore: () => { restores++; } });
  await find(panel);
  assert.equal(restores, 0);
  disconnect();
  window.close();
});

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

test('nested accordions handle only their own found panels and keep focus in place', async () => {
  const window = new Window(), document = window.document;
  const outer = document.createElement('div'), outerA = document.createElement('div'), outerB = document.createElement('div');
  const inner = document.createElement('div'), innerA = document.createElement('div'), innerB = document.createElement('div');
  const trigger = document.createElement('button'), elsewhere = document.createElement('button');
  inner.append(innerA, innerB); outerA.append(inner); outer.append(trigger, outerA, outerB); document.body.append(outer, elsewhere);
  // The same ids on both levels: the outer owner must not read the inner token as its own.
  const outerAccordion = createAccordion({ root: outer, items: ['a', 'b'], defaultValue: ['a'], hiddenUntilFound: true });
  const innerAccordion = createAccordion({ root: inner, items: ['a', 'b'], defaultValue: ['a'], hiddenUntilFound: true });
  outerAccordion.setTriggerAttributes(trigger, { id: 'b', panelID: 'outer-b' });
  outerAccordion.setPanelAttributes(outerA, 'a'); outerAccordion.setPanelAttributes(outerB, 'b');
  innerAccordion.setPanelAttributes(innerA, 'a'); innerAccordion.setPanelAttributes(innerB, 'b');
  elsewhere.focus();
  await find(innerB);
  assert.deepEqual(outerAccordion.getSnapshot().state.openIDs, ['a']);
  assert.deepEqual(innerAccordion.getSnapshot().state.openIDs, ['b']);
  await find(outerB);
  assert.deepEqual(outerAccordion.getSnapshot().state.openIDs, ['b']);
  assert.ok(document.activeElement === elsewhere, 'a find-in-page match does not move focus to the trigger');
  outerAccordion.disconnect(); innerAccordion.disconnect();
  window.close();
});

test('a nested disclosure match does not request the outer disclosure', async () => {
  const window = new Window(), document = window.document;
  const outerTrigger = document.createElement('button'), outerPanel = document.createElement('div');
  const innerTrigger = document.createElement('button'), innerPanel = document.createElement('div');
  outerPanel.append(innerTrigger, innerPanel); document.body.append(outerTrigger, outerPanel);
  const requests = [];
  const outer = createDisclosure({ trigger: outerTrigger, panel: outerPanel, open: true, hiddenUntilFound: true, onOpenChange: value => requests.push(value) });
  const inner = createDisclosure({ trigger: innerTrigger, panel: innerPanel, hiddenUntilFound: true });
  await find(innerPanel);
  assert.equal(inner.getSnapshot().state.open, true);
  assert.deepEqual(requests, []);
  outer.disconnect(); inner.disconnect();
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

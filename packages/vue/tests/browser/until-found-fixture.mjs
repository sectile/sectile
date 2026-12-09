// Find-in-page reveal of `hidden="until-found"` panels through the browser's own
// match path. The runner navigates here with a text fragment.
import { createAccordion } from '@sectile/dom/accordion';
import { createDisclosure } from '@sectile/dom/disclosure';

const element = (id) => document.getElementById(id);
const log = [];
const disclosure = createDisclosure({
  trigger: element('disclosure-trigger'), panel: element('disclosure-panel'), panelID: 'disclosure-panel', hiddenUntilFound: true,
});
// A controlled accordion that never accepts: the browser reveal must be undone.
const accordion = createAccordion({
  root: element('accordion'), items: ['a'], value: [], hiddenUntilFound: true,
  onValueChange: (change) => log.push(['proposal', [...change.value]]),
});
accordion.setTriggerAttributes(element('accordion-trigger'), { id: 'a', panelID: 'accordion-panel' });
accordion.setPanelAttributes(element('accordion-panel'), 'a', { panelID: 'accordion-panel' });
for (const id of ['disclosure-panel', 'accordion-panel']) {
  element(id).addEventListener('beforematch', () => log.push(['beforematch', id]));
}

window.sectileUntilFound = () => ({
  supported: 'onbeforematch' in HTMLElement.prototype,
  log,
  disclosure: { open: disclosure.getSnapshot().state.open, hidden: element('disclosure-panel').getAttribute('hidden') },
  accordion: { open: accordion.getSnapshot().state.openIDs.length !== 0, hidden: element('accordion-panel').getAttribute('hidden') },
});

import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'

await assertEntries('src', {
  directories: ['editing', 'internal', 'structures'],
  files: ['accordion.ts', 'adapter-runtime.ts', 'alert-dialog.ts', 'carousel.ts', 'cascade-list.ts', 'cascade-select.ts', 'cell-controller.ts', 'checkbox-group.ts', 'checkbox.ts', 'choice-controller.ts', 'collection-window.ts', 'color-picker.ts', 'combobox.ts', 'data-source.ts', 'dialog.ts', 'disclosure.ts', 'drawer.ts', 'editable.ts', 'error-code.ts', 'feed.ts', 'grid-control.ts', 'identity.ts', 'index.ts', 'interaction.ts', 'layer-stack.ts', 'listbox.ts', 'menu-button.ts', 'menu.ts', 'menubar.ts', 'meter-group.ts', 'meter.ts', 'multi-thumb-slider.ts', 'navigation-menu.ts', 'number-field.ts', 'owned-controller.ts', 'page-source.ts', 'pagination.ts', 'pin-input.ts', 'popover.ts', 'popup-controller.ts', 'progress.ts', 'quantity-field.ts', 'radio-group.ts', 'reorder.ts', 'result.ts', 'revision.ts', 'select.ts', 'selection.ts', 'shared.ts', 'slider.ts', 'spin-button.ts', 'switch.ts', 'tabs.ts', 'tags-input.ts', 'text-match.ts', 'text.ts', 'timer.ts', 'toast.ts', 'toggle-button.ts', 'toggle-group.ts', 'toolbar.ts', 'tooltip.ts', 'transfer.ts', 'tree-grid.ts', 'tree-select.ts', 'tree-view.ts', 'typeahead.ts', 'units.ts', 'value-controller.ts', 'window-splitter.ts'],
})
await assertEntries('src/editing', {
  directories: [],
  files: ['color-text.ts', 'number-field-format.ts', 'tel-format.ts', 'tel-text.ts'],
})
await assertEntries('src/internal', {
  directories: ['composites', 'editing', 'kernel', 'reference', 'runtime', 'state'],
  files: [],
})
await assertEntries('src/internal/reference', {
  directories: ['composites', 'editing', 'state', 'structures'],
  files: [],
})
await assertEntries('tests', {
  directories: ['composites', 'differential', 'editing', 'runtime', 'state', 'structures'],
  files: ['support.mjs'],
})

console.log(JSON.stringify({
  status: 'passed',
  sourceLayers: 7,
  referenceLayers: 4,
  testLayers: 6,
}, null, 2))

async function assertEntries(directory, expected) {
  const entries = await readdir(directory, { withFileTypes: true })
  const actual = {
    directories: entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort(),
    files: entries.filter((entry) => entry.isFile()).map((entry) => entry.name).sort(),
  }
  assert.deepEqual(actual, expected, `${directory} violates the declared semantic layout`)
}

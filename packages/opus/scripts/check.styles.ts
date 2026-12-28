import { globSync, readFileSync } from 'node:fs'
import { checkStyleSource, type StyleCheckOptions } from '../src/styles/style-check.ts'

const roleOwners: Record<string, StyleCheckOptions['roleOwner']> = {
  'src/styles/roles.css': true,
  'src/styles/input-state.css': (selector, property) =>
    property === 'cursor' && selector.startsWith(':where([data-opus-style-role], [data-scope][data-part], [data-opus-input-state]')
    || ['color', 'opacity'].includes(property) && selector.endsWith('::placeholder'),
  'src/styles/selection-menu.css': (_selector, property, roles) =>
    !property.startsWith('--opus-button-') && roles.length > 0
    && roles.every(role => role === 'selection-panel' || role === 'choice-row'),
  'src/styles/field-control.css': (selector, property, roles) =>
    !property.startsWith('--opus-button-') && roles.length === 1 && roles[0] === 'field'
    || property === '--opus-button-icon-radius' && selector === ':where(.opus-field-control.opus-inset-frame .opus-button[data-opus-control-shape="square"])',
  // The clear control and reorder handle retain their native interaction styles.
  'src/styles/clearable.css': (selector, property) => selector === '.opus-clear-button.opus-button'
    && ['--opus-button-icon-radius', 'min-block-size', 'color'].includes(property),
  'src/styles/reorder.css': (selector, property) =>
    selector.startsWith('.opus-button[data-scope$="-reorder"][data-part="handle"]')
    && ['border-radius', 'cursor', 'outline', 'outline-offset', 'background', 'color'].includes(property),
  'src/styles/inset-icon.css': (_selector, property, roles) =>
    roles.length > 0 && roles.every(role => role === 'button' || role === 'choice-row')
    && ['inline-size', 'block-size', 'opacity'].includes(property),
  'src/styles/overlay-surface.css': (selector, property, roles) =>
    roles.length === 1 && roles[0] === 'selection-panel' && property === 'opacity'
    && selector.startsWith(':where(\n  .opus-select-content,') && selector.includes(')[data-state] &'),
}

// The documentation app checks its own styles against the published stylesheet.
const files = globSync('src/**/*.{css,vue}')
const diagnostics = files.flatMap(file => checkStyleSource(readFileSync(file, 'utf8'), file, {
  library: true,
  roleOwner: roleOwners[file],
  requireHoverMedia: true,
  requireSharedFeedbackState: true,
}))

for (const { file, line, column, rule, message } of diagnostics) {
  console.error(`${file}:${line}:${column} [${rule}] ${message}`)
}
if (diagnostics.length) process.exitCode = 1
else console.log(`Checked ${files.length} CSS and Vue sources`)

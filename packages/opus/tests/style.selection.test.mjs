import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { parse } from 'postcss'
import { build } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { renderedElements } from './rendered.markup.mjs'
import {
  Accordion, Button, Calendar, Carousel, DateField, DateFieldTrigger, DateRangeField, DescriptionList, Form, FormField, Listbox,
  MultiThumbSlider, NavigationMenu, RangeCalendar, Rating, Select, SequenceReorder, Sheet, Slider, SheetContent, Tabs, TextField, ToggleButton, Toolbar, ToolbarItem, styleRoles,
} from '@sectile/opus'
import sectileOpus from '@sectile/opus/vite'
import { createStyleSelection } from '../dist/styles/style-selection.js'

const dist = new URL('../dist/', import.meta.url)
const css = await readFile(new URL('styles.css', dist), 'utf8')
const manifest = JSON.parse(await readFile(new URL('style.manifest.json', dist), 'utf8'))
const Icon = () => h('svg')
const date = { year: 2026, month: 8, day: 22 }
const items = ['first', 'second']

function render(component, props, content) {
  return renderToString(createSSRApp({ render: () => h(component, props, content) }))
}

function rules(stylesheet) {
  const list = []
  parse(stylesheet).walkRules(rule => { list.push(rule.toString()) })
  return list
}

test('the stylesheet and every selection state the layer order before any layer opens', () => {
  // Component state rules live in opus.sectile and must outrank the opus.controls normalization.
  const order = ['opus.base', 'opus.controls', 'opus.sectile']
  for (const stylesheet of [css, createStyleSelection(manifest, ['Calendar']).select(css)]) {
    const first = parse(stylesheet).nodes.find(node => node.type === 'atrule' && node.name === 'layer')
    assert.equal(first?.nodes, undefined, 'The first layer rule must be the order statement.')
    assert.deepEqual(first.params.split(',').map(name => name.trim()), order)
  }
})

test('selecting every component keeps the whole stylesheet', () => {
  assert.equal(createStyleSelection(manifest, Object.keys(manifest.components)).select(css), css)
})

test('a selection keeps its rules in stylesheet order and leaves out other component families', () => {
  const selected = createStyleSelection(manifest, ['Button']).select(css)
  assert.ok(selected.length < css.length / 2, `Button kept ${selected.length} of ${css.length} bytes`)
  assert.match(selected, /\.opus-button\b/)
  assert.doesNotMatch(selected, /\.opus-chart-plot\b/)
  assert.doesNotMatch(selected, /\.opus-tabular-empty\b/)
  let position = 0
  for (const rule of rules(selected)) {
    position = css.indexOf(rule, position)
    assert.notEqual(position, -1, `Rule is missing or out of order: ${rule.slice(0, 120)}`)
    position += rule.length
  }
})

test('a partial scope match stays only with a component that renders one of the scopes it covers', () => {
  const patterns = [['DateField', '[data-scope$=-picker]'], ['SequenceReorder', '[data-scope$=-reorder]'], ['RangeCalendar', '[data-scope^=month-]']]
  const keeps = (components, pattern) => createStyleSelection(manifest, components).select(`${pattern}{color:red}`) !== ''
  for (const [owner, pattern] of patterns) {
    assert.ok(css.includes(pattern), `${pattern} is no longer a pattern of the stylesheet`)
    assert.equal(keeps(['Button'], pattern), false, pattern)
    assert.equal(keeps([owner], pattern), true, `${owner} ${pattern}`)
  }
  // An application scope the package never renders is not the selection's to remove.
  assert.equal(keeps(['Button'], '[data-scope$=-gallery]'), true)
})

test('style roles stay available to app elements without their components', () => {
  const selection = createStyleSelection(manifest, [])
  const roleClasses = Object.values(styleRoles).flatMap(slots => Object.values(slots).flatMap(slot => slot.class.split(/\s+/)))
  assert.ok(roleClasses.length > 0)
  for (const name of roleClasses) assert.ok(selection.allows(name), name)
})

test('unknown component names are rejected', () => {
  assert.throws(() => createStyleSelection(manifest, ['Buton']), /Unknown Sectile Opus components in style selection: Buton/)
})

test('rendered markup only uses class names and data attributes its own selection keeps', async () => {
  const cases = [
    [['Button'], Button, { icon: Icon, label: 'Save', loading: true, block: true }],
    [['TextField'], TextField, { label: 'Search', icon: Icon }],
    [['Form', 'FormField', 'TextField'], Form, {}, () => h(FormField, { label: 'Name' }, () => h(TextField))],
    [['Listbox'], Listbox, { label: 'Environment', options: [{ value: 'prod', label: 'Production' }] }],
    [['Rating'], Rating, { label: 'Satisfaction', options: ['1', '2', '3'].map(value => ({ value, label: value })) }],
    [['Select'], Select, { label: 'Environment', options: [{ value: 'prod', label: 'Production' }] }],
    [['Tabs'], Tabs, { items, defaultValue: 'first' }, { panel: ({ item }) => item.value }],
    [['Accordion'], Accordion, { items, defaultValue: 'first' }, { panel: ({ item }) => item.value }],
    [['Carousel'], Carousel, { slides: items, defaultValue: 'first', slideWidth: '16rem', indicators: true, autoplay: true }],
    [['NavigationMenu'], NavigationMenu, {
      label: 'Main navigation', presentation: 'popover', current: 'home',
      items: [{ id: 'home', label: 'Home', href: '/' }, { id: 'guides', label: 'Guides', children: [{ id: 'color', label: 'Color', href: '/color' }] }],
    }],
    [['Sheet'], Sheet, { defaultOpen: true }, () => h(SheetContent, null, () => 'Sheet content')],
    [['DescriptionList'], DescriptionList, { items: [{ id: 'name', label: 'Name', value: 'Alpha' }] }],
    [['Calendar'], Calendar, { defaultValue: date }],
    ...['week', 'month', 'year'].flatMap(granularity => [
      [['Calendar'], Calendar, { granularity, defaultValue: date }],
      [['RangeCalendar'], RangeCalendar, { granularity }],
    ]),
    ...['month', 'year'].flatMap(granularity => [
      [['DateField'], DateField, { label: 'Period', picker: true, granularity }],
      [['DateRangeField'], DateRangeField, { label: 'Period', picker: true, granularity }],
    ]),
    [['SequenceReorder'], SequenceReorder, { items: ['a', 'b'], label: 'Order' }, { item: ({ item }) => String(item) }],
    [['Slider'], Slider, { label: 'Brightness', defaultValue: '40' }],
    [['MultiThumbSlider'], MultiThumbSlider, { thumbs: ['low', 'high'], defaultValue: ['20', '80'] }],
    [['DateField'], DateField, { defaultValue: date }, () => h(DateFieldTrigger, { label: 'Delivery date' })],
    [['Toolbar', 'ToggleButton'], Toolbar, { items: ['bold'], label: 'Formatting' }, () => h(ToolbarItem, {
      value: 'bold', label: 'Bold', asChild: true,
    }, () => h(ToggleButton, { icon: Icon }))],
  ]
  for (const [names, component, props, content] of cases) {
    const selection = createStyleSelection(manifest, names)
    const missing = new Set()
    for (const { attrs } of renderedElements(await render(component, props, content))) {
      for (const name of (attrs.get('class') ?? '').split(/\s+/)) {
        if (name.startsWith('opus-') && !selection.allows(name)) missing.add(name)
      }
      for (const [name, value] of attrs) {
        if (!name.startsWith('data-')) continue
        if (!selection.allows(name)) missing.add(name)
        if (value && !selection.allows(`${name}=${value}`)) missing.add(`${name}=${value}`)
      }
    }
    assert.deepEqual([...missing], [], `${names.join(' + ')} renders hooks its selection drops`)
  }
})

test('the Vite plugin serves only the selected rules for every request of the package stylesheet', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sectile-opus-style-selection-'))
  const installed = join(root, 'node_modules', '@sectile', 'opus')
  // Nuxt links the resolved file path in development and asks for `?inline` when it inlines global styles.
  const file = join(installed, 'dist', 'styles.css')
  try {
    await mkdir(dirname(installed), { recursive: true })
    await symlink(fileURLToPath(new URL('../', import.meta.url)), installed, 'dir')
    await writeFile(join(root, 'index.html'), '<!doctype html><script type="module" src="/main.js"></script>')
    await writeFile(join(root, 'main.js'), [
      `import ${JSON.stringify(file)};`,
      `import inline from ${JSON.stringify(`${file}?inline`)};`,
      'document.body.dataset.styles = inline;',
    ].join('\n'))
    await build({
      root,
      logLevel: 'silent',
      configFile: false,
      build: { outDir: join(root, 'dist') },
      plugins: [sectileOpus({
        css: { components: ['Button'] }, components: false, composables: false, utilities: false, dts: false,
      })],
    })
    const assets = join(root, 'dist', 'assets')
    const files = await readdir(assets)
    const stylesheets = files.filter(name => name.endsWith('.css'))
    const scripts = files.filter(name => name.endsWith('.js'))
    assert.equal(stylesheets.length, 1)
    assert.equal(scripts.length, 1)
    for (const name of [...stylesheets, ...scripts]) {
      const output = await readFile(join(assets, name), 'utf8')
      assert.match(output, /\.opus-button\b/, name)
      assert.doesNotMatch(output, /\.opus-chart-plot\b/, name)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

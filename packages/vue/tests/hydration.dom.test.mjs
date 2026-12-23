import assert from 'node:assert/strict'
import test from 'node:test'
import { createTestWindow } from './happy-dom.mjs'

const browserWindow = createTestWindow({ url: 'https://sectile.dev/' })
Object.assign(globalThis, {
  window: browserWindow,
  document: browserWindow.document,
  Node: browserWindow.Node,
  Element: browserWindow.Element,
  HTMLElement: browserWindow.HTMLElement,
  HTMLButtonElement: browserWindow.HTMLButtonElement,
  HTMLFormElement: browserWindow.HTMLFormElement,
  HTMLInputElement: browserWindow.HTMLInputElement,
  SVGElement: browserWindow.SVGElement,
  Event: browserWindow.Event,
  FormData: browserWindow.FormData,
  MutationObserver: browserWindow.MutationObserver,
  getComputedStyle: browserWindow.getComputedStyle.bind(browserWindow),
})

const { createSSRApp, defineComponent, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('@vue/server-renderer')
const { DisclosureContent, DisclosureRoot, DisclosureTrigger } = await import('../.verification-dist/disclosure.js')
const { DialogContent, DialogDescription, DialogRoot, DialogTitle, DialogTrigger } = await import('../.verification-dist/overlay/dialog.js')
const { PinInputInput, PinInputRoot } = await import('../.verification-dist/pin-input.js')
const { FormField, FormFieldSelector, FormRoot, FormSelector, FormSummary } = await import('../.verification-dist/form.js')
const { TextField } = await import('../.verification-dist/text.js')
const { GridCell, GridRoot, GridRow } = await import('../.verification-dist/grid.js')
const { TreeViewGroup, TreeViewItem, TreeViewRoot } = await import('../.verification-dist/tree-view.js')
const { ToolbarItem, ToolbarRoot } = await import('../.verification-dist/toolbar.js')
const { MenuItem, MenuRoot } = await import('../.verification-dist/menu.js')

async function hydrate(component) {
  const html = await renderToString(createSSRApp(component))
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  const warnings = []
  const app = createSSRApp(component)
  app.config.warnHandler = (message) => { warnings.push(message) }
  app.mount(host)
  await nextTick()
  return { app, host, html, warnings }
}

test('[HYD-03] host-generated IDs preserve server-to-client identity', async () => {
  const component = {
    render: () => h(DisclosureRoot, null, {
      default: () => [
        h(DisclosureTrigger, null, { default: () => 'Details' }),
        h(DisclosureContent, null, { default: () => 'Content' }),
      ],
    }),
  }
  const rendered = await hydrate(component)
  try {
    const trigger = rendered.host.querySelector('[data-part="trigger"]')
    const content = rendered.host.querySelector('[data-part="content"]')
    assert.ok(trigger instanceof HTMLButtonElement)
    assert.ok(content instanceof HTMLElement)
    assert.equal(trigger.getAttribute('aria-controls'), content.id)
    assert.match(rendered.html, new RegExp(`id="${content.id}"`))
    assert.deepEqual(rendered.warnings, [])
  } finally {
    rendered.app.unmount()
    rendered.host.remove()
  }
})

test('[HYD-04] conditional popup presence hydrates both initial variants', async () => {
  for (const open of [false, true]) {
    const component = {
      render: () => h(DialogRoot, {
        defaultOpen: open,
        modal: false,
        label: 'Hydration dialog',
        unmountOnExit: true,
      }, {
        default: () => [
          h(DialogTrigger, null, { default: () => 'Open' }),
          h(DialogContent, null, { default: () => 'Conditional content' }),
        ],
      }),
    }
    const rendered = await hydrate(component)
    try {
      const content = rendered.host.querySelector('[data-part="content"]')
      assert.equal(content !== null, open)
      if (content instanceof HTMLElement) {
        assert.equal(content.hidden, false)
        assert.equal(content.inert, false)
        assert.equal(content.getAttribute('aria-hidden'), null)
      }
      assert.deepEqual(rendered.warnings, [])
    } finally {
      rendered.app.unmount()
      rendered.host.remove()
    }
  }
})

test('[HYD-11] default-open overlay references are added after mount', async () => {
  const view = defineComponent({
    render: () => h(DialogRoot, { defaultOpen: true }, {
      default: () => [
        h(DialogContent, null, { default: () => [
          h(DialogTitle, null, { default: () => 'Title' }),
          h(DialogDescription, null, { default: () => 'Description' }),
        ] }),
        h(DialogTrigger, null, { default: () => 'Open' }),
      ],
    }),
  })
  const markup = await renderToString(createSSRApp(view))
  assert.doesNotMatch(markup, /aria-(?:controls|labelledby|describedby)=/)
  assert.match(markup, /data-placement="free"/)

  const warnings = []
  const host = document.createElement('div')
  host.innerHTML = markup
  document.body.append(host)
  const app = createSSRApp(view)
  app.config.warnHandler = (message) => { warnings.push(message) }
  app.mount(host)
  await nextTick()
  await nextTick()
  const content = host.querySelector('[data-part="content"]')
  assert.equal(host.querySelector('[data-part="trigger"]').getAttribute('aria-controls'), content.id)
  assert.equal(content.getAttribute('aria-labelledby'), host.querySelector('[data-part="title"]').id)
  assert.equal(content.getAttribute('aria-describedby'), host.querySelector('[data-part="description"]').id)
  assert.deepEqual(warnings, [])
  app.unmount()
  host.remove()
})

const drawers = await import('../.verification-dist/overlay/drawer.js')
const popovers = await import('../.verification-dist/overlay/popover.js')
const dialogs = await import('../.verification-dist/overlay/dialog.js')
for (const [placement, name, parts] of [['free', 'Dialog', dialogs], ['edge', 'Drawer', drawers], ['anchored', 'Popover', popovers]]) {
  const part = (suffix) => parts[`${name}${suffix}`]
  test(`[HYD-11] a ${placement} overlay hydrates closed, open and portaled without replacing its elements`, async () => {
    for (const defaultOpen of [false, true]) for (const portaled of [false, true]) {
      const label = JSON.stringify({ defaultOpen, portaled })
      const content = () => h(part('Content'), null, { default: () => [
        h(part('Title'), null, { default: () => 'Title' }),
        h(part('Description'), null, { default: () => 'Description' }),
      ] })
      const component = { render: () => h(part('Root'), { defaultOpen }, { default: () => [
        h(part('Trigger'), null, { default: () => 'Open' }),
        portaled ? h(part('Portal'), { to: '#overlay-target' }, { default: content }) : content(),
      ] }) }
      const context = {}
      const html = await renderToString(createSSRApp(component), context)
      const host = document.createElement('div'), target = document.createElement('div')
      target.id = 'overlay-target'
      host.innerHTML = html
      target.innerHTML = context.teleports?.['#overlay-target'] ?? ''
      document.body.append(host, target)
      const surfaces = portaled ? target : host
      const find = () => [host.querySelector('[data-part="trigger"]'), ...['content', 'title', 'description'].map((value) => surfaces.querySelector(`[data-part="${value}"]`))]
      const rendered = find()
      assert.ok(rendered.every((element) => element !== null), label)
      assert.equal(rendered[1].dataset.placement, placement, label)
      const warnings = []
      // Vue reports what it had to replace through the console.
      const error = console.error
      console.error = (...values) => { warnings.push(values.join(' ')) }
      const app = createSSRApp(component)
      app.config.warnHandler = (message) => { warnings.push(message) }
      try {
        app.mount(host)
        for (let index = 0; index < 4; index += 1) await nextTick()
        const hydrated = find()
        hydrated.forEach((element, index) => { assert.ok(element === rendered[index], `${label}: ${index} was replaced`) })
        const [trigger, surface, title, description] = hydrated
        assert.equal(surface.dataset.state, defaultOpen ? 'open' : 'closed', label)
        assert.equal(trigger.getAttribute('aria-controls'), surface.id, label)
        assert.equal(surface.getAttribute('aria-labelledby'), title.id, label)
        assert.equal(surface.getAttribute('aria-describedby'), description.id, label)
        assert.deepEqual(warnings, [], label)
      } finally {
        console.error = error
        app.unmount()
        host.remove()
        target.remove()
      }
    }
  })
}

const menuModule = await import('../.verification-dist/menu.js')
const selectModule = await import('../.verification-dist/select.js')
const cascadeModule = await import('../.verification-dist/cascade-select.js')
const timeModule = await import('../.verification-dist/temporal/time-picker.js')
const dateModule = await import('../.verification-dist/temporal/date-picker.js')
const nodes = [{ id: 'first', parentID: null }]
for (const [scope, name, parts, props, body] of [
  ['dialog', 'Dialog', dialogs, {}, () => 'Body'],
  ['popover', 'Popover', popovers, {}, () => 'Body'],
  ['menu-button', 'MenuButton', menuModule, { items: nodes }, () => h(menuModule.MenuButtonList, null, { default: () => h(MenuItem, { value: 'first' }, { default: () => 'First' }) })],
  ['context-menu', 'ContextMenu', menuModule, { items: nodes }, () => h(menuModule.ContextMenuList, null, { default: () => h(MenuItem, { value: 'first' }, { default: () => 'First' }) })],
  ['select', 'Select', selectModule, { items: ['first'], label: 'Choice' }, () => h(selectModule.SelectViewport, null, { default: () => h(selectModule.SelectItem, { value: 'first' }, { default: () => 'First' }) })],
  ['cascade-select', 'CascadeSelect', cascadeModule, { nodes, label: 'Choice' }, () => h(cascadeModule.CascadeSelectColumn, { depth: 0 })],
  ['time-picker', 'TimePicker', timeModule, { unmountOnExit: false }, () => 'Body'],
  ['date-picker', 'DatePicker', dateModule, { label: 'Date', unmountOnExit: false }, () => 'Body'],
]) {
  const part = (suffix) => parts[`${name}${suffix}`]
  test(`[HYD-11] ${scope} hydrates the sheet value it is given and follows a change after mount`, async () => {
    const closed = []
    for (const defaultOpen of [false, true]) for (const initial of [false, true]) for (const portaled of [false, true]) {
      const label = JSON.stringify({ defaultOpen, initial, portaled })
      const sheet = shallowRef(initial)
      const surface = () => [h(part('Overlay')), h(part('Content'), null, { default: () => [h(part('Handle')), h(part('Close'), null, { default: () => 'Close' }), body()] })]
      const component = { render: () => h(part('Root'), { ...props, defaultOpen, sheet: sheet.value }, { default: () => [
        h(part('Trigger'), null, { default: () => 'Open' }),
        portaled ? h(part('Portal'), { to: '#sheet-target' }, { default: surface }) : surface(),
      ] }) }
      const context = {}
      const html = await renderToString(createSSRApp(component), context)
      const teleported = context.teleports?.['#sheet-target'] ?? ''
      const base = scope === 'dialog' ? 'free' : 'anchored'
      const markup = portaled ? teleported : html
      assert.match(markup, new RegExp(`data-placement="${defaultOpen && initial ? 'edge' : base}"`, 'u'), label)
      assert.equal(markup.includes('data-part="handle"'), defaultOpen && initial, label)
      if (!defaultOpen) closed.push(`${portaled}:${html}${teleported}`)

      const host = document.createElement('div'), target = document.createElement('div')
      target.id = 'sheet-target'
      host.innerHTML = html
      target.innerHTML = teleported
      document.body.append(host, target)
      const surfaces = portaled ? target : host
      const find = () => [host.querySelector('[data-part="trigger"]'), surfaces.querySelector('[data-part="content"]')]
      const rendered = find()
      const warnings = [], error = console.error
      console.error = (...values) => { warnings.push(values.join(' ')) }
      const app = createSSRApp(component)
      app.config.warnHandler = (message) => { warnings.push(message) }
      const settle = async () => { for (let index = 0; index < 4; index += 1) await nextTick() }
      try {
        app.mount(host)
        await settle()
        find().forEach((element, index) => { assert.ok(element !== null && element === rendered[index], `${label}: ${index} was replaced`) })
        sheet.value = true
        await settle()
        const [, content] = find()
        assert.ok(content === rendered[1], label)
        assert.equal(content.dataset.state, defaultOpen ? 'open' : 'closed', label)
        if (defaultOpen) assert.equal(content.dataset.placement, 'edge', label)
        assert.equal(surfaces.querySelector('[data-part="handle"]') !== null, defaultOpen, label)
        assert.deepEqual(warnings, [], label)
      } finally {
        console.error = error
        app.unmount()
        host.remove()
        target.remove()
      }
    }
    // Neither the surface nor the trigger of a closed root depends on the value.
    assert.deepEqual(closed.slice(2), closed.slice(0, 2))
  })
}

test('[HYD-05] hidden form controls preserve SSR hydration and submission state', async () => {
  const component = {
    render: () => h('form', { id: 'pin-form' }, [
      h(PinInputRoot, {
        length: 4,
        defaultValue: '1234',
        name: 'pin',
      }, {
        default: () => Array.from({ length: 4 }, (_, index) => h(PinInputInput, { index })),
      }),
    ]),
  }
  const rendered = await hydrate(component)
  try {
    const hidden = rendered.host.querySelector('input[type="hidden"][name="pin"]')
    assert.ok(hidden instanceof HTMLInputElement)
    assert.equal(hidden.value, '1234')
    assert.equal(rendered.host.querySelectorAll('[data-part="input"]').length, 4)
    assert.equal(new FormData(rendered.host.querySelector('form')).get('pin'), '1234')
    assert.deepEqual(rendered.warnings, [])
  } finally {
    rendered.app.unmount()
    rendered.host.remove()
  }
})

test('[HYD-07] Form hydration registers one participant and preserves controlled ownership', async () => {
  const states = []
  const component = {
    render: () => h(FormRoot, {
      id: 'account-form',
      onStateChange: (state) => states.push(state),
    }, {
      default: () => h(FormField, {
        id: 'email',
        name: ['profile', 'email'],
      }, {
        default: () => [
          h(TextField, {
            modelValue: 'owner@sectile.dev',
            'onUpdate:modelValue': () => {},
          }),
          h(FormFieldSelector, {
            id: 'email',
            select: (field) => field?.valid ?? true,
          }, { default: ({ selected }) => h('output', { 'data-field-valid': '' }, String(selected)) }),
          h(FormSelector, {
            select: (state) => state.submission.status,
          }, { default: ({ selected }) => h('output', { 'data-submit-status': '' }, selected) }),
        ],
      }),
    }),
  }
  const rendered = await hydrate(component)
  try {
    await nextTick()
    const form = rendered.host.querySelector('form')
    const input = rendered.host.querySelector('input')
    assert.ok(form instanceof HTMLFormElement)
    assert.ok(input instanceof HTMLInputElement)
    assert.equal(input.name, 'profile.email')
    assert.equal(input.value, 'owner@sectile.dev')
    assert.equal(new FormData(form).get('profile.email'), 'owner@sectile.dev')
    assert.equal(states.at(-1).fields.length, 1)
    assert.equal(states.at(-1).fields[0].id, 'email')
    assert.equal(rendered.host.querySelector('[data-field-valid]').textContent, 'true')
    assert.equal(rendered.host.querySelector('[data-submit-status]').textContent, 'idle')
    assert.deepEqual(rendered.warnings, [])
  } finally {
    rendered.app.unmount()
    rendered.host.remove()
  }
})

test('[HYD-07] Form summary hydrates as the same registered alert region the DOM owner keeps', async () => {
  const component = { render: () => h(FormRoot, null, { default: () => h(FormSummary) }) }
  const rendered = await hydrate(component)
  try {
    const summary = rendered.host.querySelector('[data-part="summary"]')
    assert.match(rendered.html, /data-part="summary"/)
    assert.equal(summary.getAttribute('role'), 'alert')
    assert.equal(summary.getAttribute('aria-live'), null)
    assert.match(rendered.html.match(/<[^>]+data-part="summary"[^>]*>/)?.[0], /role="alert"/)
    assert.deepEqual(rendered.warnings, [])
  } finally {
    rendered.app.unmount()
    rendered.host.remove()
  }
})

function accessibilityState(host) {
  return [...host.querySelectorAll('*')].map((element) => [...element.attributes]
    .filter(({ name }) => name === 'role' || name === 'tabindex' || name.startsWith('aria-'))
    .map(({ name, value }) => `${name}=${value}`).sort().join(' ')).filter((entry) => entry.length > 0)
}

test('[HYD-10] roving composites hydrate with the keyboard entry and accessibility state they rendered', async () => {
  const nodes = [{ id: 'root', parentID: null }, { id: 'leaf', parentID: 'root' }]
  const cases = {
    grid: () => h(GridRoot, { rows: [['a', 'b'], ['c', 'd']], label: 'Cells', defaultHighlightedValue: 'b' }, {
      default: () => [['a', 'b'], ['c', 'd']].map((row) => h(GridRow, null, { default: () => row.map((value) => h(GridCell, { value }, { default: () => value })) })),
    }),
    tree: () => h(TreeViewRoot, { nodes, label: 'Files', defaultExpandedValues: ['root'] }, {
      default: () => [h(TreeViewItem, { value: 'root' }, { default: () => 'Root' }), h(TreeViewGroup, { for: 'root' }, { default: () => h(TreeViewItem, { value: 'leaf' }, { default: () => 'Leaf' }) })],
    }),
    toolbar: () => h(ToolbarRoot, { items: ['cut', 'copy'], disabledItems: ['cut'], label: 'Edit' }, {
      default: () => [h(ToolbarItem, { value: 'cut' }, { default: () => 'Cut' }), h(ToolbarItem, { value: 'copy' }, { default: () => 'Copy' })],
    }),
    menu: () => h(MenuRoot, { items: [{ id: 'copy' }, { id: 'delete' }], label: 'Actions' }, {
      default: () => [h(MenuItem, { value: 'copy' }, { default: () => 'Copy' }), h(MenuItem, { value: 'delete' }, { default: () => 'Delete' })],
    }),
  }
  for (const [name, render] of Object.entries(cases)) {
    const html = await renderToString(createSSRApp({ render }))
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const server = accessibilityState(host)
    const warnings = []
    const app = createSSRApp({ render })
    app.config.warnHandler = (message) => { warnings.push(message) }
    try {
      app.mount(host)
      for (let turn = 0; turn < 3; turn++) await nextTick()
      assert.equal(host.querySelectorAll('[tabindex="0"]').length, 1, `${name}: one server-rendered Tab stop`)
      assert.deepEqual(accessibilityState(host), server, `${name}: hydrated accessibility state`)
      assert.deepEqual(warnings, [], `${name}: hydration warnings`)
      if (name === 'grid') {
        host.querySelector('[tabindex="0"]').dispatchEvent(new browserWindow.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ArrowLeft' }))
        await nextTick()
        assert.equal(host.querySelector('[tabindex="0"]')?.textContent, 'a', 'grid: the hydrated connection owns roving entry')
      }
    } finally {
      app.unmount()
      host.remove()
    }
  }
})

test('[HYD-TXT] the text field family hydrates without mismatches and the connections own the platform state afterwards', async () => {
  const { PasswordFieldInput, PasswordFieldRoot, PasswordFieldToggle } = await import('../.verification-dist/password-field.js')
  const { SearchField } = await import('../.verification-dist/search-field.js')
  const { EmailField } = await import('../.verification-dist/email-field.js')
  const { URLField } = await import('../.verification-dist/url-field.js')
  const { TelField } = await import('../.verification-dist/tel-field.js')
  const fields = {
    password: () => h(PasswordFieldRoot, { defaultRevealed: true }, { default: () => [h(PasswordFieldInput, { autocomplete: 'current-password', defaultValue: 'secret' }), h(PasswordFieldToggle, { label: 'Show' })] }),
    search: () => h(SearchField, { defaultValue: 'seoul', name: 'q' }),
    email: () => h(EmailField, { defaultValue: 'a@b.co', required: true }),
    url: () => h(URLField, { defaultValue: 'https://example.com' }),
    tel: () => h(TelField, { defaultValue: '0212345678', name: 'phone' }),
  }
  for (const [name, field] of Object.entries(fields)) {
    const { app, host, warnings } = await hydrate({ render: field })
    try {
      assert.deepEqual(warnings, [], `${name}: hydration warnings`)
      const input = host.querySelector('input:not([type="hidden"])') ?? host.querySelector('input')
      assert.ok(input instanceof HTMLInputElement, name)
      if (name === 'password') {
        assert.equal(input.type, 'text'); host.querySelector('button').click(); await nextTick()
        assert.equal(input.type, 'password', 'password: the hydrated connection owns the type')
      }
    } finally {
      app.unmount()
      host.remove()
    }
  }
})

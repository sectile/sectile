/*
 * One table says what each key of a control means. The page, the terminal and the bare Core control go through the same
 * keys, and all three must hold the same state and tell their owner the same. The table is written here on its own, so
 * a wrong key in both hosts shows as well.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { usesKey } from '@sectile/dom/interaction'
import { createGrid } from '@sectile/core/grid'
import { createMenuModel } from '@sectile/core/menu'
import { createSequence } from '@sectile/core/sequence'
import { createTree } from '@sectile/core/tree'
import { createPropertyRandom } from '../support/property.mjs'

const NAMES = {
  up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', home: 'Home', end: 'End',
  'page-up': 'PageUp', 'page-down': 'PageDown', enter: 'Enter', space: ' ', escape: 'Escape',
  backspace: 'Backspace', delete: 'Delete',
}
const ACROSS = { left: 'previous', right: 'next' }
const DOWN = { up: 'previous', down: 'next' }
const ENDS = { home: 'first', end: 'last' }
const RANGE = { up: 'increment', down: 'decrement', home: 'home', end: 'end' }
const PRESS = (event) => ({ enter: event, space: event })
const ITEMS = { items: ['a', 'b', 'c', 'd'], disabledItems: ['b'] }
const NODES = [
  { id: 'r', parentID: null }, { id: 'x', parentID: 'r' }, { id: 'y', parentID: 'r' },
  { id: 's', parentID: null }, { id: 't', parentID: null }, { id: 'u', parentID: 't' },
]
const LIMITS = { min: '0', max: '10', step: '1' }
/** With no branch open, Escape is for what is around a menu that is always there. */
const escapes = (openPath) => openPath.length === 0 ? {} : { escape: 'escape' }

/**
 * `means` names the event of each key; one that is absent belongs to the application. `turned` is what differs in the
 * other orientation, `owned` what an owner holds at first and gives back later, `policies` the rules that are not the
 * default ones, and `core` what the bare control is made with where that is not the same as for a host.
 */
const CONTROLS = {
  tabs: {
    create: 'Tabs', options: ITEMS, told: ['onValueChange', 'onHighlightedValueChange'],
    means: { ...ACROSS, ...ENDS, ...PRESS('activate') },
    turned: { orientation: 'vertical', means: { ...DOWN, ...ENDS, ...PRESS('activate') } },
    owned: [{ value: 'a' }, { value: 'c' }], policies: { boundary: 'stop', activationMode: 'manual' },
  },
  'radio-group': {
    create: 'RadioGroup', options: ITEMS, told: ['onValueChange', 'onHighlightedValueChange'],
    means: { ...ACROSS, ...DOWN, ...ENDS, ...PRESS('check') },
    owned: [{ value: 'a' }, { value: 'c' }], policies: { boundary: 'stop' },
  },
  'toggle-group': {
    create: 'ToggleGroup', options: ITEMS, told: ['onValueChange', 'onHighlightedValueChange'],
    means: { ...ACROSS, ...ENDS, ...PRESS('press') },
    turned: { orientation: 'vertical', means: { ...DOWN, ...ENDS, ...PRESS('press') } },
    owned: [{ value: ['a'] }, { value: ['c'] }], policies: { boundary: 'wrap', selectionMode: 'multiple' },
  },
  'checkbox-group': {
    create: 'CheckboxGroup', options: ITEMS, told: ['onValueChange', 'onHighlightedValueChange'],
    means: { ...DOWN, ...ENDS, space: 'toggle' },
    turned: { orientation: 'horizontal', means: { ...ACROSS, ...ENDS, space: 'toggle' } },
    owned: [{ value: ['a'] }, { value: ['c', 'd'] }], policies: { boundary: 'wrap' },
  },
  toolbar: {
    create: 'Toolbar', options: ITEMS, told: ['onInvoke', 'onHighlightedValueChange'],
    means: { ...ACROSS, ...ENDS, ...PRESS('invoke') },
    turned: { orientation: 'vertical', means: { ...DOWN, ...ENDS, ...PRESS('invoke') } },
    owned: [{ highlightedValue: 'a' }, { highlightedValue: 'c' }], policies: { boundary: 'wrap' },
  },
  accordion: {
    create: 'Accordion', options: ITEMS, told: ['onExpandedValuesChange', 'onHighlightedValueChange'],
    means: { ...DOWN, ...ENDS, ...PRESS('toggle') },
    owned: [{ expandedValues: ['a'] }, { expandedValues: ['c'] }], policies: { boundary: 'wrap', selectionMode: 'multiple' },
  },
  listbox: {
    create: 'Listbox', options: ITEMS, told: ['onValueChange', 'onHighlightedValueChange'],
    means: ({ selection }) => ({ ...DOWN, ...ENDS, space: 'toggle', enter: 'activate', ...(selection.selected.length > 0 ? { escape: 'clear' } : {}) }),
    owned: [{ value: ['a'] }, { value: ['c'] }], policies: { boundary: 'wrap', selectionMode: 'multiple' },
  },
  carousel: {
    create: 'Carousel', options: { slides: ITEMS.items }, told: ['onValueChange', 'onPausedChange'],
    means: { ...ACROSS, ...ENDS, space: 'toggle-pause' },
    turned: { orientation: 'vertical', means: { ...DOWN, ...ENDS, space: 'toggle-pause' } },
    owned: [{ value: 'a' }, { value: 'c' }], policies: { wrap: false },
  },
  feed: {
    create: 'Feed', options: { items: ITEMS.items }, told: ['onHighlightedValueChange'],
    means: { ...DOWN, 'page-up': 'previous', 'page-down': 'next' },
  },
  grid: {
    create: 'GridControl', coreName: 'Grid', coreModule: 'grid-control',
    options: { rows: [['a', 'b', 'c'], ['d', null, 'e'], ['f', 'g', 'h']], disabledItems: ['b'] },
    core: ({ rows, ...options }) => ({ ...options, grid: createGrid(rows) }),
    told: ['onHighlightedValueChange', 'onValueChange'],
    means: ({ editMode }) => editMode === 'editing' ? { enter: 'commit-edit', escape: 'cancel-edit' } : {
      up: 'up', down: 'down', left: 'left', right: 'right', home: 'row-start', end: 'row-end', space: 'select', enter: 'start-edit',
    },
    owned: [{ highlightedValue: 'a' }, { highlightedValue: 'e' }], policies: { boundary: 'wrap-axis' },
  },
  'tree-view': {
    create: 'TreeView', options: { nodes: NODES, disabledItems: ['s'] },
    core: ({ nodes, ...options }) => ({ ...options, tree: createTree(nodes) }),
    told: ['onValueChange', 'onHighlightedValueChange', 'onExpandedValuesChange'],
    means: { ...DOWN, ...ENDS, left: 'left', right: 'right', space: 'toggle-select' },
    owned: [{ value: ['x'] }, { value: ['t'] }], policies: { selectionMode: 'multiple' },
  },
  menu: {
    create: 'Menu', options: { items: NODES, disabledItems: ['s'] },
    core: ({ items, ...options }) => ({ ...options, model: createMenuModel(items), persistent: true }),
    told: ['onInvoke', 'onHighlightedValueChange', 'onOpenPathChange'],
    means: ({ openPath }) => ({ ...DOWN, ...ENDS, ...PRESS('invoke'), right: 'open-submenu', left: 'close-submenu', ...escapes(openPath) }),
    policies: { boundary: 'stop' },
  },
  // Its first level lies in a row, and what belongs to an item opens below it.
  'navigation-menu': {
    create: 'NavigationMenu', coreName: 'Menu', coreModule: 'menu', options: { items: NODES, disabledItems: ['s'] },
    core: ({ items, ...options }) => ({ ...options, model: createMenuModel(items), persistent: true }),
    told: ['onInvoke', 'onHighlightedValueChange', 'onOpenPathChange'],
    means: ({ cursor: { current }, openPath }) => ({
      ...ENDS, ...PRESS('invoke'), ...escapes(openPath),
      ...(NODES.find(({ id }) => id === current)?.parentID == null
        ? { right: 'next-root', left: 'previous-root', down: 'open-submenu', up: 'previous-root' }
        : { ...DOWN, right: 'open-submenu', left: 'close-submenu' }),
    }),
    policies: { boundary: 'stop' },
  },
  slider: {
    create: 'Slider', options: { ...LIMITS, defaultValue: '4' }, told: ['onValueChange'],
    means: { ...RANGE, right: 'increment', left: 'decrement', 'page-up': 'page-up', 'page-down': 'page-down' },
    owned: [{ value: '4' }, { value: '7' }], policies: { largeStep: 3 },
  },
  'multi-thumb-slider': {
    create: 'MultiThumbSlider', options: { ...LIMITS, thumbs: ['low', 'high'], defaultValues: ['2', '8'] }, told: ['onValuesChange'],
    means: { ...RANGE, right: 'increment', left: 'decrement' },
    owned: [{ values: ['2', '8'] }, { values: ['4', '5'] }], policies: { minGap: 2 },
  },
  'spin-button': {
    create: 'SpinButton', options: { ...LIMITS, defaultValue: '4' }, told: ['onValueChange'], controller: true,
    keys: ['up', 'down', 'home', 'end', 'page-up', 'page-down', 'enter', 'escape'],
    means: { ...RANGE, 'page-up': 'page-up', 'page-down': 'page-down', enter: 'commit' },
    owned: [{ value: '4' }, { value: '7' }], policies: { largeStep: 3 },
  },
  'pin-input': {
    create: 'PinInput', options: { length: 3, defaultValue: '12' }, told: ['onValueChange', 'onComplete'], controller: true,
    means: { ...ACROSS, backspace: 'backspace', delete: 'delete' }, types: (text) => ({ type: 'input', value: text }), texts: ['7', '45', '123'],
    owned: [{ value: '12' }, { value: '987' }], policies: { accept: (character) => character < '7' },
  },
  'tags-input': {
    create: 'TagsInput', options: { defaultValue: ['a', 'b', 'c'] }, told: ['onValueChange'], controller: true,
    // The page keeps the arrows of a text and takes Backspace only at its start, where nothing is left to remove.
    input: ({ draft, current }) => current === null ? { caret: draft === '' ? 'start' : 'inside' } : {},
    keys: ['enter', 'backspace'],
    means: ({ tags, draft, current }) => ({
      enter: current === null ? { type: 'add' } : undefined,
      backspace: current !== null ? 'remove-current' : draft === '' && tags.length > 0 ? 'remove-last' : undefined,
    }),
    owned: [{ value: ['a', 'b'] }, { value: ['z'] }], policies: { max: 2 },
  },
  editable: {
    create: 'Editable', options: { defaultValue: 'ab' }, told: ['onValueChange', 'onEditingChange'], controller: true,
    input: ({ editing }) => ({ target: editing ? 'input' : 'preview' }), keys: ['enter', 'escape'],
    means: ({ editing }) => ({ enter: editing ? 'commit' : 'start-edit', escape: editing ? 'cancel' : undefined }),
    owned: [{ value: 'ab' }, { value: 'xyz' }], policies: { maxLength: 4 },
  },
}

for (const [name, control] of Object.entries(CONTROLS)) {
  test(`every key means the same for ${name} on a page, in a terminal and in Core`, async () => {
    const modes = {
      default: [{}, {}], disabled: [{ disabled: true }, {}], 'read-only': [{ readOnly: true }, {}],
      ...(control.owned === undefined ? {} : { owned: control.owned }),
      ...(control.policies === undefined ? {} : { policies: [{ policies: control.policies }, {}] }),
      ...(control.turned === undefined ? {} : { turned: [{ orientation: control.turned.orientation }, {}] }),
    }
    for (const [mode, [given, later]] of Object.entries(modes)) {
      const { page, terminal, core } = await createAll(name, control, { ...control.options, ...given })
      const random = createPropertyRandom(0x6B65), keys = control.keys ?? Object.keys(NAMES), met = new Set()
      for (let step = 0; step < 600; step += 1) {
        const { state } = core.control.getSnapshot(), turned = mode === 'turned' ? control.turned : control
        const text = control.texts !== undefined && random.int(0, 3) === 0 ? random.pick(control.texts) : undefined
        const key = text ?? random.pick(keys), where = `${name}, ${mode}, step ${step}, ${key} in ${show(state)}`
        const means = typeof turned.means === 'function' ? turned.means(state) : turned.means
        const event = text === undefined ? means[key] : control.types(text)
        const expected = event === undefined ? null : core.control.handleEvent(event)
        const used = [text === undefined ? page.press(key, state) : page.send(event), terminal.control.handleKeyboardInput({ key, ...(text === undefined ? {} : { text }) })]
        // A page also takes a key that the control refuses, or it would scroll. A terminal leaves it to the application.
        if (text === undefined) assert.deepEqual(used, expected === null ? [false, false] : [usesKey(expected), expected.ok], where)
        assert.deepEqual([show(page.control.getSnapshot().state), show(terminal.control.getSnapshot().state)], Array(2).fill(show(core.control.getSnapshot().state)), where)
        const news = core.told.splice(0)
        assert.deepEqual([page.told.splice(0), terminal.told.splice(0)], [news, news], where)
        met.add(show(state))
        if (step === 400 && mode === 'owned') for (const { control: host } of [page, terminal, core]) {
          assert.equal((host.syncControlledValues?.(later) ?? host.syncControlledValue(...Object.values(later))).ok, true, where)
        }
      }
      assert.ok(mode === 'disabled' ? met.size === 1 : mode === 'read-only' || met.size > 1, `${name}, ${mode}: ${met.size} states`)
      for (const { control: { destroy } } of [page, terminal]) destroy?.()
    }
  })
}

const START = { year: 2026, month: 5, day: 20 }
/** How far each key of a calendar goes, in days or in months. The first and the last cell of a row are told by `among`. */
const PERIODS = {
  day: { days: { left: -1, right: 1, up: -7, down: 7 }, months: { 'page-up': -1, 'page-down': 1 } },
  week: { days: { left: -1, right: 1, up: -7, down: 7 }, months: { 'page-up': -1, 'page-down': 1 } },
  month: { months: { left: -1, right: 1, up: -3, down: 3, 'page-up': -12, 'page-down': 12 }, among: ({ year }) => [{ year, month: 1 }, { year, month: 12 }] },
  year: { months: { left: -12, right: 12, up: -48, down: 48, 'page-up': -144, 'page-down': 144 } },
}
const CALENDARS = {
  'week-picker': 'week', 'month-picker': 'month', 'year-picker': 'year',
  'date-range-picker': 'day', 'week-range-picker': 'week', 'month-range-picker': 'month', 'year-range-picker': 'year',
  'range-calendar': 'day',
}

for (const [module, unit] of Object.entries(CALENDARS)) {
  const { days = {}, months, among } = PERIODS[unit]
  test(`every key goes equally far in a ${module} on a page and in a terminal`, async () => {
    const name = `create${module.split('-').map((word) => `${word[0].toUpperCase()}${word.slice(1)}`).join('')}`
    const [onPage, inTerminal] = await Promise.all([import(`@sectile/dom/temporal/${module}`), import(`@sectile/terminal/${module}`)])
    const told = [[], []], grid = new Root(), random = createPropertyRandom(0xDA7E), popup = module.endsWith('picker')
    const options = (to) => ({ defaultHighlightedValue: START, ...(popup ? { defaultOpen: true } : {}), onValueChange: (picked) => { to.push(picked) } })
    const page = onPage[name]({ ...options(told[0]), root: new Root(), grid, trigger: new Root() }), terminal = inTerminal[name](options(told[1]))
    const keys = [...Object.keys(days), ...Object.keys(months), ...(among === undefined ? [] : ['home', 'end']), 'enter', 'tab']
    for (let step = 0; step < 600; step += 1) {
      const before = page.getSnapshot().state, { highlighted, open } = before.calendar ?? before, key = random.pick(keys), where = `step ${step}, ${key} in ${show(before)}`
      const used = [grid.press(NAMES[key] ?? 'Tab'), terminal.handleKeyboardInput({ key })], { state } = page.getSnapshot()
      assert.deepEqual(used, Array(2).fill(key !== 'tab'), where)
      assert.equal(show(terminal.getSnapshot().state), show(state), where)
      assert.deepEqual(told[0].splice(0), told[1].splice(0), where)
      const expected = key === 'home' || key === 'end' ? among(highlighted)[key === 'home' ? 0 : 1]
        : key in months ? afterMonths(highlighted, months[key])
          // A picked week is held as its first day.
          : afterDays(highlighted, key === 'enter' && unit === 'week' ? -weekday(highlighted) : days[key] ?? 0)
      assert.deepEqual(periodOf((state.calendar ?? state).highlighted, unit), periodOf(expected, unit), where)
      if (popup) assert.equal(open, true, where)
      if (key === 'enter' && popup) for (const picker of [page, terminal]) assert.equal(picker.handleEvent('open'), true, where)
    }
    page.destroy(); terminal.destroy()
  })
}

function periodOf({ year, month, day }, unit) { return unit === 'year' ? [year] : unit === 'month' ? [year, month] : [year, month, day] }

/** How many days after Monday a day lies. */
function weekday({ year, month, day }) { return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7 }

function afterDays({ year, month, day }, count) {
  const moved = new Date(Date.UTC(year, month - 1, day + count))
  return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() }
}

/** The same day some months away, or the last one of a month that is shorter. */
function afterMonths({ year, month, day }, count) {
  const index = year * 12 + month - 1 + count, last = new Date(Date.UTC(Math.floor(index / 12), index % 12 + 1, 0)).getUTCDate()
  return { year: Math.floor(index / 12), month: index % 12 + 1, day: Math.min(day, last) }
}

/** Controls whose keys differ by nature, since a page moves an item by a drag and a page number by a button. */
const EVENTS = {
  pagination: {
    create: 'createPagination', options: { total: 95, defaultPage: 3, defaultItemsPerPage: 10 }, told: ['onPageChange', 'onItemsPerPageChange'],
    owned: { page: 3 },
    event: (random) => random.pick([
      'first', 'previous', 'next', 'last', { type: 'go-to-page', page: random.int(-1, 13) }, { type: 'set-items-per-page', itemsPerPage: random.pick([0, 5, 10, 25, 1.5]) }, 'nowhere',
    ]),
    core: ({ total }, { applyPaginationEvent, createPaginationModel }) => (state, event) =>
      applyPaginationEvent(createPaginationModel({ total, itemsPerPage: state.itemsPerPage }), state, event),
  },
  reorder: {
    create: 'createReorder', options: { ids: ITEMS.items }, told: ['onOrderChange'],
    event: (random) => {
      const some = () => random.pick([...ITEMS.items, 'nobody'])
      return random.pick([
        { type: 'move-before', id: some(), targetID: some() }, { type: 'move-after', id: some(), targetID: some() },
        { type: 'move-to-start', id: some() }, { type: 'move-to-end', id: some() },
        { type: 'move-items', ids: [some(), some()], beforeID: random.pick([some(), null]) },
      ])
    },
    core: (_, { applySequenceReorderEvent }) => applySequenceReorderEvent,
  },
  'tree reorder': {
    module: 'reorder', create: 'createReorder', options: { kind: 'tree', nodes: NODES }, told: ['onOrderChange'],
    event: (random) => {
      const some = () => random.pick([...NODES.map(({ id }) => id), 'nobody']), beforeID = random.pick([some(), null])
      return random.pick([
        { type: 'move-node', id: some(), parentID: random.pick([some(), null]), beforeID },
        { type: 'move-nodes', ids: [some(), some()], parentID: random.pick([some(), null]), beforeID },
      ])
    },
    core: (_, { applyTreeReorderEvent }) => applyTreeReorderEvent,
  },
  popover: {
    create: 'createPopover', options: {}, told: ['onOpenChange'], owned: { open: false }, modes: ['default', 'owned'],
    event: (random) => random.pick(['open', 'close', 'toggle', { type: 'set-open', open: random.bool() }, { type: 'set-open', open: 'yes' }, 'nowhere']),
    core: (_, { applyPopoverEvent }) => applyPopoverEvent,
  },
  toast: {
    create: 'createToast', options: { defaultDurationMs: 300, maxVisible: 3 }, told: ['onItemsChange', 'onAnnounce', 'onDismiss'], modes: ['default'],
    event: (random) => {
      const id = random.pick(['one', 'two', 'three', 'four']), title = random.pick(['Saved', 'Sent', ''])
      return random.pick([
        { type: 'push', toast: { id, title } }, { type: 'push', toast: { id, title, durationMs: random.pick([100, null, -1]) } },
        { type: 'update', id, toast: { title } }, { type: 'dismiss', id }, 'dismiss-all', { type: 'tick', elapsedMs: random.pick([50, 120, -5]) },
      ])
    },
    core: ({ defaultDurationMs, maxVisible }, { applyToastEvent }) => (state, event) => applyToastEvent(state, event, { defaultDurationMs, maxVisible }),
  },
  timer: {
    create: 'createTimer', options: { startMs: 1_000, targetMs: 0, countdown: true }, told: ['onTick', 'onRunningChange', 'onComplete'], modes: ['default'],
    event: (random) => random.pick(['start', 'pause', 'resume', 'reset', 'restart', 'toggle', { type: 'tick', elapsedMs: random.pick([0, 50, 400, -1]) }, 'nowhere']),
    core: ({ startMs, targetMs, countdown }, { applyTimerEvent }) => (state, event) => applyTimerEvent(state, event, { startMs, targetMs, countdown }),
  },
  'color-picker': {
    create: 'createColorPicker', options: { defaultValue: '#336699' }, told: ['onValueChange', 'onDraftChange', 'onFormatChange'], owned: { value: '#336699' },
    // A text that was given up may go also from a control that became disabled.
    always: 'cancel',
    event: (random) => random.pick([
      'commit', 'cancel', 'increment', 'decrement', 'next-channel', 'previous-channel',
      { type: 'input', text: random.pick(['#ff0000', '#ff', 'rgb(1, 2, 3)', '']) }, { type: 'set-color', value: random.pick(['#00ff00', 'nothing']) },
      { type: 'set-channel', channel: random.pick(['red', 'alpha', 'pink']), value: random.pick([0, 128, 255, 300]) },
      { type: 'set-hue', value: random.pick([0, 200, 400]) }, { type: 'set-area', x: random.pick([0, 0.5, 2]), y: 0.25 },
      { type: 'focus-channel', channel: 'blue' }, { type: 'set-format', format: random.pick(['rgb', 'hsl', 'hex', 'none']) },
    ]),
    core: (_, { applyColorPickerEvent }) => applyColorPickerEvent,
  },
}

for (const [name, { module = name, create, options, told, owned, always, modes = ['default', 'disabled', 'owned'], event: next, core }] of Object.entries(EVENTS)) {
  test(`every event means the same for ${name} on a page, in a terminal and in Core`, async (t) => {
    // The page counts the time itself, so it stands still but for the ticks of the test.
    t.mock.method(performance, 'now', () => 0)
    t.mock.method(globalThis, 'setInterval', () => ({}))
    t.mock.method(globalThis, 'clearInterval', () => {})
    const [onPage, inTerminal, inCore] = await Promise.all(['dom', 'terminal', 'core'].map((from) => import(`@sectile/${from}/${module}`)))
    const apply = core(options, inCore)
    for (const [mode, given] of Object.entries({ default: {}, disabled: { disabled: true }, ...(owned === undefined ? {} : { owned }) })) {
      if (!modes.includes(mode)) continue
      const heard = [[], []], random = createPropertyRandom(0xE7E7), changes = { moved: 0, refused: 0 }
      const listen = (to) => Object.fromEntries(told.map((callback) => [callback, (value) => { to.push([callback, value]) }]))
      const page = onPage[create]({ ...options, ...given, ...listen(heard[0]), root: new Root() }), terminal = inTerminal[create]({ ...options, ...given, ...listen(heard[1]) })
      for (let step = 0; step < 600; step += 1) {
        const { state } = page.getSnapshot(), event = next(random), where = `${name}, ${mode}, step ${step}, ${show(event)} in ${show(state)}`
        const expected = apply(state, event), taken = expected.ok && (mode !== 'disabled' || event === always)
        assert.deepEqual([page.handleEvent(event), terminal.handleEvent(event)], [taken, taken], where)
        const after = page.getSnapshot().state
        assert.equal(show(terminal.getSnapshot().state), show(after), where)
        const news = heard[0].splice(0)
        assert.deepEqual(heard[1].splice(0), news, where)
        if (mode !== 'owned') assert.equal(show(after), show(taken ? expected.value.state : state), where)
        if (!taken) changes.refused += 1
        else if (news.length > 0 || show(after) !== show(state)) changes.moved += 1
      }
      assert.ok(changes.refused > 0 && (mode === 'disabled' ? changes.moved === 0 : changes.moved > 0), `${name}, ${mode}: ${show(changes)}`)
      page.disconnect(); terminal.destroy?.()
    }
  })
}

async function createAll(name, control, options) {
  const [onPage, inTerminal, inCore] = await Promise.all([
    import(`@sectile/dom/${name}`), import(`@sectile/terminal/${name}`), import(`@sectile/core/${control.coreModule ?? name}`),
  ])
  const create = (make) => {
    const told = []
    return { told, control: make(Object.fromEntries(control.told.map((callback) => [callback, (value) => { told.push([callback, value]) }]))) }
  }
  const root = new Root()
  const page = create((callbacks) => control.controller === true
    ? value(onPage[`create${control.create}Controller`]({ ...options, ...callbacks }))
    : onPage[`create${control.create}`]({ ...options, ...callbacks, root }))
  const coreOptions = control.core?.(options) ?? options
  return {
    page: {
      ...page,
      press: (key, state) => control.controller === true
        ? usesKey(page.control.handleKeyboardInput({ key: NAMES[key], ...control.input?.(state) }))
        : root.press(NAMES[key]),
      send: (event) => page.control.handleEvent(event),
    },
    terminal: create((callbacks) => inTerminal[`create${control.create}`]({ ...options, ...callbacks })),
    core: create((callbacks) => value(inCore[`create${control.coreName ?? control.create}Controller`](
      { ...coreOptions, ...(name === 'listbox' ? { domain: createSequence(options.items) } : {}), ...callbacks },
      { toEvent: () => null, toEffect: (command) => command, unsupported: () => { throw new Error('Core gets events only.') } },
    ))),
  }
}

function value(result) {
  if (result.ok) return result.value
  throw new Error(result.error.message)
}

function show(value) { return JSON.stringify(value, (_, part) => part instanceof Set ? [...part] : part) }

/** The element around a control, which gets every key. */
class Root {
  attributes = new Map()
  dataset = {}
  style = { setProperty() {}, removeProperty() {} }
  ownerDocument = { defaultView: null, activeElement: null, hasFocus: () => true, addEventListener() {}, removeEventListener() {} }
  tabIndex = -1
  #listeners = new Map()

  addEventListener(type, listener) { this.#listeners.set(type, [...this.#listeners.get(type) ?? [], listener]) }
  removeEventListener(type, listener) { this.#listeners.set(type, (this.#listeners.get(type) ?? []).filter((other) => other !== listener)) }
  setAttribute(name, text) { this.attributes.set(name, text) }
  getAttribute(name) { return this.attributes.get(name) ?? null }
  hasAttribute(name) { return this.attributes.has(name) }
  removeAttribute(name) { this.attributes.delete(name) }
  querySelector() { return null }
  querySelectorAll() { return [] }
  contains(other) { return other === this }
  closest() { return null }
  matches() { return false }
  getRootNode() { return this.ownerDocument }
  focus() {}

  press(key) {
    const event = { type: 'keydown', key, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true }, stopPropagation() {}, composedPath: () => [this] }
    for (const listener of this.#listeners.get('keydown') ?? []) listener(event)
    return event.defaultPrevented
  }
}

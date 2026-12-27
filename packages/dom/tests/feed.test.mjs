import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { Window } from 'happy-dom'
import { connectFeed, createFeed, createFeedController } from '../.verification-dist/feed.js'

const HEIGHT = 48
const settle = async () => { for (let turn = 0; turn < 6; turn++) await Promise.resolve() }

/** Compares without printing the elements, which would print the whole window. */
const assertFocus = (document, element, message) => {
  const { activeElement } = document
  assert.ok(activeElement === element, `${message ?? 'the focus is elsewhere'}: ${activeElement?.outerHTML.slice(0, 160)}`)
}

/** A page with a feed in a scrolling element. Each article is 48 high and stands below the ones before it. */
async function withFeed(options, run) {
  const window = new Window({ url: 'https://sectile.dev/feed' })
  const { document } = window
  const add = (tag, parent, attributes = {}) => {
    const element = document.createElement(tag)
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value)
    parent.append(element)
    return element
  }
  const outside = add('button', document.body)
  const scroller = add('div', document.body, { style: 'overflow-y: auto' })
  const root = add('div', scroller)
  scroller.getBoundingClientRect = () => ({ top: 0 })
  const requests = [], highlights = [], rows = {}
  let updates = 0
  const render = (ids, bind = true) => {
    for (const id of Object.keys(rows)) {
      if (ids.includes(id)) continue
      rows[id].remove()
      if (bind) feed.releaseItem(rows[id], id)
      delete rows[id]
    }
    for (const id of ids) {
      rows[id] ??= add('article', root)
      rows[id].getBoundingClientRect = () => ({ top: [...root.children].indexOf(rows[id]) * HEIGHT - scroller.scrollTop })
      if (bind) feed.setItemAttributes(rows[id], id)
    }
    // Only an article that is not in its place moves, because a move takes the focus away.
    ids.forEach((id, index) => { if (root.children[index] !== rows[id]) root.insertBefore(rows[id], root.children[index] ?? null) })
  }
  const settings = {
    items: ['b', 'c', 'd'],
    onRequestWindow: (request) => { requests.push(request) },
    onHighlightedValueChange: (id) => { highlights.push(id) },
    ...options,
  }
  const feed = createFeed({ root, onUpdate: () => { updates += 1 }, ...settings })
  render(settings.items)
  const press = (target, key, modifiers = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  // A browser focuses what is pressed before it reports the click.
  const click = (target) => {
    let focusable = target
    while (focusable !== null && focusable.tabIndex < 0 && !focusable.hasAttribute('tabindex')) focusable = focusable.parentElement
    ;(focusable ?? document.body).focus()
    target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
  }
  const sync = (ids, update) => { unwrap(feed.syncWindow({ items: ids, ...update })); render(ids) }
  try {
    await run({
      window, document, outside, scroller, root, rows, feed, requests, highlights, add, press, click, sync, render,
      state: () => feed.getSnapshot().state, updates: () => updates,
    })
  } finally {
    feed.destroy()
    window.close()
  }
}

const places = (rows) => Object.fromEntries(Object.entries(rows).map(([id, row]) =>
  [id, `${row.getAttribute('aria-posinset')}/${row.getAttribute('aria-setsize')}`]))
const stops = (rows) => Object.entries(rows).filter(([, row]) => row.tabIndex === 0).map(([id]) => id)

test('the articles tell their place in the whole feed, and follow it', async () => {
  await withFeed({ start: 1, total: 6, label: 'Updates' }, async ({ root, rows, feed, sync }) => {
    assert.deepEqual([root.getAttribute('role'), root.getAttribute('aria-label'), rows.b.getAttribute('role')], ['feed', 'Updates', 'article'])
    assert.deepEqual(places(rows), { b: '2/6', c: '3/6', d: '4/6' })
    assert.deepEqual(stops(rows), ['b'])
    sync(['b', 'c', 'd', 'e'], { revision: 1, start: 2, total: 9 })
    assert.deepEqual(places(rows), { b: '3/9', c: '4/9', d: '5/9', e: '6/9' })
    sync(['b', 'c'], { revision: 2, start: 0, total: null })
    assert.deepEqual(places(rows), { b: '1/-1', c: '2/-1' })
    unwrap(feed.configure({ label: 'News', setSize: 40, getPosition: (id) => ({ b: 11, c: 12 })[id] }))
    assert.deepEqual(places(rows), { b: '11/40', c: '12/40' })
    assert.equal(root.getAttribute('aria-label'), 'News')
    unwrap(feed.configure({}))
    assert.deepEqual([places(rows), root.hasAttribute('aria-label')], [{ b: '1/-1', c: '2/-1' }, false])
  })
})

test('the size that assistive technology hears does not end the requests', async () => {
  for (const setSize of [3, 40, -1]) {
    await withFeed({ setSize }, async ({ rows, feed, requests }) => {
      assert.equal(rows.b.getAttribute('aria-setsize'), String(setSize))
      assert.equal(feed.canRequest('before'), true)
      assert.equal(feed.handleEvent('request-before'), true)
      assert.deepEqual(requests, [{ direction: 'before', anchor: 'b', revision: 0, requestGeneration: 1 }])
    })
  }
})

test('a person moves through the articles by key and press', async () => {
  await withFeed({}, async ({ document, rows, press, click, highlights, add }) => {
    rows.b.focus()
    assert.equal(press(rows.b, 'PageDown'), true); await settle()
    assertFocus(document, rows.c)
    assert.equal(press(rows.c, 'ArrowDown'), true); await settle()
    assertFocus(document, rows.d)
    assert.equal(press(rows.d, 'ArrowDown'), true, 'the page does not scroll away from the last article'); await settle()
    assertFocus(document, rows.d)
    for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) assert.equal(press(rows.d, 'PageUp', { [modifier]: true }), false)
    assert.equal(press(rows.d, 'ArrowUp'), true); await settle()
    assertFocus(document, rows.c)
    click(add('p', rows.b)); await settle()
    assertFocus(document, rows.b)
    assert.deepEqual(highlights, ['c', 'd', 'c', 'b'])
    assert.deepEqual(stops(rows), ['b'])
  })
})

test('an owner that holds the highlight decides where the focus goes', async () => {
  let answer = (id) => id
  const owner = { held: 'b' }
  await withFeed({ highlightedValue: 'b', onHighlightedValueChange: (id) => { owner.held = answer(id) } }, async ({ document, rows, press, click, sync }) => {
    const give = () => { sync(['b', 'c', 'd'], { revision: 0, requestGeneration: null, highlightedValue: owner.held }) }
    rows.b.focus()
    assert.equal(press(rows.b, 'ArrowDown'), true); give(); await settle()
    assertFocus(document, rows.c); assert.deepEqual(stops(rows), ['c'])
    // An owner that keeps its item keeps the person there, also after a press on another one.
    answer = () => 'c'
    assert.equal(press(rows.c, 'ArrowDown'), true); give(); await settle()
    assertFocus(document, rows.c)
    click(rows.d); give(); await settle()
    assertFocus(document, rows.c); assert.deepEqual(stops(rows), ['c'])
    owner.held = 'd'; give(); await settle()
    assertFocus(document, rows.d)
  })
})

test('a control inside an article keeps its focus and its keys, and the feed knows where the person is', async () => {
  await withFeed({}, async ({ document, rows, root, press, click, add, state }) => {
    const reply = add('textarea', rows.c), like = add('button', rows.d), beside = add('button', root)
    click(reply); await settle()
    assertFocus(document, reply)
    assert.equal(state().cursor.current, 'c')
    for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) assert.equal(press(reply, key), false)
    assert.equal(state().cursor.current, 'c')
    click(like); await settle()
    assertFocus(document, like)
    assert.equal(state().cursor.current, 'd')
    assert.equal(press(like, 'Enter'), false)
    assert.equal(press(like, 'PageUp'), true); await settle()
    assertFocus(document, rows.c)
    beside.focus()
    assert.equal(press(beside, 'ArrowDown'), false)
    click(beside); await settle()
    assertFocus(document, beside)
  })
})

test('a request and an answer leave the focus where it is', async () => {
  await withFeed({}, async ({ document, outside, rows, feed, add, sync, press }) => {
    const reply = add('textarea', rows.c)
    for (const element of [outside, reply, rows.d]) {
      element.focus(); await settle()
      const { revision, requestGeneration } = feed.getSnapshot().state
      feed.handleEvent('request-after'); await settle()
      assertFocus(document, element, 'after the request')
      sync(['b', 'c', 'd', 'e'], { revision: revision + 1, requestGeneration: requestGeneration + 1 }); await settle()
      assertFocus(document, element, 'after the answer')
      sync(['b', 'c', 'd'], { revision: revision + 2, highlightedValue: 'b' }); await settle()
    }
    // The application moved a person that was at an article, so the focus goes along.
    assertFocus(document, rows.b)
    outside.focus()
    assert.equal(press(outside, 'ArrowDown'), false)
    feed.handleEvent('next'); await settle()
    assertFocus(document, rows.c, 'the application asked for the move itself')
  })
})

test('a person whose article leaves the page goes to the nearest one, however the application removes it', async () => {
  for (const [name, renderFirst] of [['window first', false], ['article first', true]]) {
    for (const [current, items, expected] of [['d', ['b', 'c'], 'c'], ['b', ['c', 'd'], 'c'], ['c', ['b', 'd'], 'd']]) {
      await withFeed({}, async ({ document, rows, feed, render, state }) => {
        rows[current].focus()
        if (renderFirst) render(items)
        unwrap(feed.syncWindow({ items, revision: 1 }))
        if (!renderFirst) render(items)
        await settle()
        assert.equal(state().cursor.current, expected)
        assertFocus(document, rows[expected], `${name}, ${current}`)
        assert.deepEqual(stops(rows), [expected])
      })
    }
  }
  await withFeed({}, async ({ document, root, rows, sync }) => {
    rows.b.focus()
    sync([], { revision: 1 }); await settle()
    assertFocus(document, root, 'an empty feed still holds the person')
  })
})

test('changing how a feed looks keeps its request, and disabling it still lets the answer in', async () => {
  await withFeed({ defaultHighlightedValue: 'c' }, async ({ root, rows, feed, requests, sync, state }) => {
    feed.handleEvent('request-before')
    assert.equal(root.getAttribute('aria-busy'), 'true')
    for (const configuration of [{ label: 'Other' }, { setSize: 9 }, { getPosition: () => 1 }, { scrollport: null }, { disabled: true }]) {
      unwrap(feed.configure(configuration))
      assert.deepEqual([state().pending, state().requestGeneration, state().cursor.current], ['before', 1, 'c'])
    }
    assert.deepEqual([root.getAttribute('aria-disabled'), stops(rows), feed.canRequest('after')], ['true', [], false])
    assert.equal(feed.handleEvent('next'), false)
    sync(['a', 'b', 'c', 'd'], { revision: 1, requestGeneration: 1 })
    assert.equal(root.hasAttribute('aria-busy'), false)
    unwrap(feed.configure({ disabled: false }))
    assert.deepEqual([root.hasAttribute('aria-disabled'), stops(rows)], [false, ['c']])
    feed.handleEvent('request-before')
    assert.deepEqual(requests.map(({ anchor, requestGeneration }) => [anchor, requestGeneration]), [['b', 1], ['a', 2]])
    assert.equal(feed.handleEvent({ type: 'clear-request', requestGeneration: 1 }), false, 'the first failure comes too late')
    assert.equal(state().pending, 'before')
    assert.equal(feed.handleEvent({ type: 'clear-request', requestGeneration: 2 }), true)
    assert.equal(root.hasAttribute('aria-busy'), false)
  })
})

test('an article that a person reads stays in place when earlier ones come', async () => {
  for (const [name, options, expected] of [
    ['the current one', { defaultHighlightedValue: 'c' }, 10 + 2 * HEIGHT],
    ['the first one without a current one', { defaultHighlightedValue: null }, 10 + 2 * HEIGHT],
    ['none without a scrollport', { scrollport: null }, 10],
  ]) {
    await withFeed(options, async ({ scroller, feed, sync }) => {
      scroller.scrollTop = 10
      feed.handleEvent('request-before')
      sync(['y', 'z', 'b', 'c', 'd'], { revision: 1, requestGeneration: 1 })
      feed.restoreScrollAnchor()
      assert.equal(scroller.scrollTop, expected, name)
      feed.restoreScrollAnchor()
      assert.equal(scroller.scrollTop, expected, 'once is enough')
      // The browser may have done it already.
      feed.handleEvent('request-before')
      sync(['x', 'y', 'z', 'b', 'c', 'd'], { revision: 2, requestGeneration: 2 })
      scroller.scrollTop += 7
      feed.restoreScrollAnchor()
      assert.equal(scroller.scrollTop, expected + 7)
    })
  }
})

test('only earlier articles that were asked for move the scroll position', async () => {
  await withFeed({}, async ({ scroller, feed, sync }) => {
    scroller.scrollTop = 10
    sync(['a', 'b', 'c', 'd'], { revision: 1 })
    feed.restoreScrollAnchor()
    feed.handleEvent('request-after')
    sync(['z', 'a', 'b', 'c', 'd', 'e'], { revision: 2, requestGeneration: 1 })
    feed.restoreScrollAnchor()
    feed.handleEvent('request-before')
    assert.equal(feed.syncWindow({ items: ['y', 'y'], revision: 3, requestGeneration: 2 }).ok, false)
    feed.restoreScrollAnchor()
    assert.equal(scroller.scrollTop, 10)
  })
})

test('a scaled scrollport moves by its own distance', async () => {
  await withFeed({}, async ({ scroller, rows, feed }) => {
    scroller.style.scale = '0.8'
    let top = 16
    rows.b.getBoundingClientRect = () => ({ top })
    scroller.scrollTop = 100
    feed.handleEvent('request-before')
    unwrap(feed.syncWindow({ items: ['a', 'b', 'c', 'd'], revision: 1, requestGeneration: 1 }))
    top = 56
    feed.restoreScrollAnchor()
    assert.equal(scroller.scrollTop, 150)
  })
})

test('a request outlives the page that showed it', async () => {
  await withFeed({}, async ({ add, document, feed, scroller }) => {
    feed.destroy()
    const controller = unwrap(createFeedController({ items: ['b', 'c'], defaultHighlightedValue: 'c' }))
    const roots = [add('div', scroller), add('div', scroller)]
    const first = connectFeed({ root: roots[0], controller })
    first.handleEvent('request-after')
    first.disconnect()
    assert.deepEqual([roots[0].hasAttribute('role'), roots[0].hasAttribute('aria-busy')], [false, false])
    assert.deepEqual([first.canRequest('after'), first.handleEvent('next'), first.syncWindow({ items: [], revision: 1 }).ok], [false, false, false])
    const second = connectFeed({ root: roots[1], controller })
    const article = add('article', roots[1])
    second.setItemAttributes(article, 'c')
    assert.deepEqual([roots[1].getAttribute('aria-busy'), article.tabIndex], ['true', 0])
    unwrap(second.syncWindow({ items: ['b', 'c', 'd'], revision: 1, requestGeneration: 1 }))
    assert.equal(second.getSnapshot().state.pending, null)
    second.releaseItem(article, 'c')
    article.click()
    second.disconnect()
    assertFocus(document, document.body)
  })
})

test('a callback of the application that fails does not leave the page behind', async () => {
  const failure = new Error('failed')
  await withFeed({ onRequestWindow: () => { throw failure } }, async ({ root, feed, state }) => {
    assert.throws(() => feed.handleEvent('request-after'), failure)
    assert.deepEqual([state().pending, root.getAttribute('aria-busy')], ['after', 'true'])
  })
  await withFeed({ onHighlightedValueChange: () => { throw failure } }, async ({ document, rows, feed }) => {
    rows.b.focus()
    assert.throws(() => feed.handleEvent('next'), failure); await settle()
    assert.deepEqual(stops(rows), ['c'])
    assertFocus(document, rows.c)
  })
})

test('an application may answer a request at once', async () => {
  let answer = () => {}
  await withFeed({ onRequestWindow: (request) => { answer(request) } }, async ({ feed, rows, sync, state, updates }) => {
    answer = ({ revision, requestGeneration }) => { sync(['b', 'c', 'd', 'e'], { revision: revision + 1, requestGeneration }) }
    const before = updates()
    assert.equal(feed.handleEvent('request-after'), true)
    assert.deepEqual([state().pending, state().size, places(rows).e], [null, 4, '4/-1'])
    assert.equal(updates() - before, 1)
  })
})

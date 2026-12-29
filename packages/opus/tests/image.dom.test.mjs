/* The picture of an application, and the small pictures that Opus draws in an avatar, a gallery and a list of files. */
import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/images' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement, SVGElement: window.SVGElement,
  HTMLImageElement: window.HTMLImageElement, HTMLButtonElement: window.HTMLButtonElement, HTMLInputElement: window.HTMLInputElement,
  Event: window.Event, KeyboardEvent: window.KeyboardEvent, MutationObserver: window.MutationObserver, ResizeObserver: window.ResizeObserver,
  IntersectionObserver: window.IntersectionObserver, getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
})
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
const { createApp, createSSRApp, h, nextTick, shallowRef } = await import('vue')
const { renderToString } = await import('vue/server-renderer')
const { Avatar, FileList, Image, ImageGroup, Lightbox } = await import('@sectile/opus')
const { default: sectileOpus } = await import('@sectile/opus/vue')

// The browser does not load a picture until the test says that it has come.
const come = new WeakMap()
Object.defineProperties(window.HTMLImageElement.prototype, {
  complete: { configurable: true, get() { return come.has(this) } },
  naturalWidth: { configurable: true, get() { return come.get(this) ? 96 : 0 } },
  naturalHeight: { configurable: true, get() { return come.get(this) ? 64 : 0 } },
  currentSrc: { configurable: true, get() { return this.src } },
  decode: { configurable: true, value() { return come.get(this) ? Promise.resolve() : Promise.reject(new Error('broken')) } },
})
async function answer(image, succeeds = true) {
  come.set(image, succeeds)
  image.dispatchEvent(new window.Event(succeeds ? 'load' : 'error'))
  await new Promise(resolve => setTimeout(resolve))
}

async function mounted(t, content) {
  const host = document.createElement('div')
  document.body.append(host)
  const app = createApp({ render: content })
  app.mount(host)
  t.after(() => { app.unmount(); host.remove() })
  await nextTick()
  return host
}
/** The markup of a server for an application with an image service, which the page of the test does not ask. */
const html = (content, options) => {
  const app = createSSRApp({ render: content })
  if (options) app.use(sectileOpus, options)
  return renderToString(app)
}
const imageURL = ({ src, width }) => `https://images.example.com/${width}${src}`
const attribute = (markup, name) => new RegExp(`<img[^>]*\\s${name}="([^"]*)"`, 'u').exec(markup)?.[1]

test('a picture shows what stands in for it until it is there, and tells once that it has come', async t => {
  const events = [], src = shallowRef('/a.png')
  const host = await mounted(t, () => h(Image, {
    src: src.value, alt: 'Lake', onLoad: details => events.push(['load', details]), onError: details => events.push(['error', details]),
  }, { loading: () => 'Wait' }))
  const frame = host.querySelector('.opus-image'), picture = host.querySelector('img')
  assert.deepEqual([frame.dataset.status, frame.textContent, picture.alt], ['loading', 'Wait', 'Lake'])
  await answer(picture)
  await answer(picture)
  assert.deepEqual([frame.dataset.status, frame.textContent, picture.hidden], ['ready', '', false])
  assert.deepEqual(events.splice(0), [['load', { src: 'https://sectile.test/a.png', width: 96, height: 64 }]])

  come.delete(picture)
  src.value = '/b.png'
  await nextTick()
  assert.deepEqual([frame.dataset.status, frame.textContent], ['loading', 'Wait'])
  await answer(picture, false)
  assert.deepEqual([frame.dataset.status, frame.textContent, picture.hidden], ['error', 'Lake', true], 'the text of the picture takes its place')
  assert.deepEqual(events.splice(0), [['error', { src: 'https://sectile.test/b.png' }]])

  src.value = undefined
  await nextTick()
  assert.deepEqual([host.querySelector('img'), frame.textContent, events], [null, 'Lake', []], 'a picture without an address is missing, not broken')
})

test('the pictures of a group wait for each other', async t => {
  const events = []
  const host = await mounted(t, () => h(ImageGroup, () => ['a', 'b'].map(name => h(Image, {
    src: `/${name}.png`, alt: name, onLoad: () => events.push(`${name} load`), onError: () => events.push(`${name} error`),
  }, { loading: () => 'Wait' }))))
  const frames = [...host.querySelectorAll('.opus-image')], [a, b] = host.querySelectorAll('img')
  const read = () => frames.map(frame => [frame.dataset.status, frame.querySelector('img').hasAttribute('data-held') ? 'held' : 'shown', frame.querySelector('.opus-image__fallback')?.textContent ?? ''].join(' '))
  await answer(b, false)
  assert.deepEqual(read(), ['loading held ', 'loading held '])
  assert.deepEqual(events, ['b error'], 'an application hears of a picture as soon as its answer is there')
  await answer(a)
  assert.deepEqual(read(), ['ready shown ', 'error shown b'])
  assert.deepEqual(events, ['b error', 'a load'])
})

test('a picture is loaded in the size it is shown in when the application has an image service', async () => {
  const picture = props => html(() => h(Image, { src: '/a b.png', alt: '', ...props }), { imageURL })
  const fixed = await picture({ width: 300, height: 200 })
  assert.equal(attribute(fixed, 'src'), 'https://images.example.com/600/a b.png')
  assert.equal(attribute(fixed, 'srcset'), 'https://images.example.com/300/a%20b.png 1x, https://images.example.com/600/a%20b.png 2x', 'a space would end an address')
  const widths = markup => attribute(markup, 'srcset').split(', ').map(candidate => candidate.split(' ')[1])
  assert.deepEqual(widths(await picture({ sizes: '50vw', width: 700 })), ['160w', '320w', '480w', '640w', '960w', '1280w', '1400w'])
  assert.deepEqual(widths(await picture({ sizes: '100vw' })), ['160w', '320w', '480w', '640w', '960w', '1280w', '1920w', '2560w', '3840w'])

  for (const [props, reason] of [
    [{}, 'its size is not known'], [{ width: 300, srcset: '/a.png 1x' }, 'it has addresses of its own'],
    [{ width: 300, src: 'data:image/gif;base64,R0lGOD' }, 'it is in the page already'], [{ width: 300, src: 'blob:https://sectile.test/1' }, 'only this page can read it'],
  ]) {
    const markup = await picture(props)
    assert.deepEqual([attribute(markup, 'src'), attribute(markup, 'srcset')], [props.src ?? '/a b.png', props.srcset], reason)
  }
  const kept = await html(() => h(Image, { src: '/a.png', alt: '', width: 300 }), { imageURL: ({ src }) => src })
  assert.deepEqual([attribute(kept, 'src'), attribute(kept, 'srcset')], ['/a.png', undefined], 'the service leaves the address as it is')
  const plain = await html(() => h(Image, { src: '/a.png', alt: '', width: 300 }))
  assert.deepEqual([attribute(plain, 'src'), attribute(plain, 'srcset')], ['/a.png', undefined])
})

test('the small pictures of Opus use the image service, but not for a thumbnail that the application gives', async () => {
  const item = { id: 'a', kind: 'image', src: '/a.png', alt: 'A', label: 'A' }
  const gallery = await html(() => h(Lightbox, { items: [item, { ...item, id: 'b', thumbnail: '/b-small.png' }] }), { imageURL })
  assert.deepEqual([...gallery.matchAll(/<img[^>]*\ssrc="([^"]*)"/gu)].map(([, src]) => src), ['https://images.example.com/1280/a.png', '/b-small.png'])
  assert.equal(attribute(gallery, 'sizes'), 'auto, 100vw')
  assert.equal(attribute(await html(() => h(Avatar, { name: 'A', src: '/a.png' }), { imageURL }), 'src'), 'https://images.example.com/192/a.png')
  const files = await html(() => h(FileList, { items: [{ id: 'a', name: 'a.png', thumbnailURL: '/a-small.png' }] }), { imageURL })
  assert.equal(attribute(files, 'src'), '/a-small.png')
})

test('one component draws the pictures', () => {
  const root = new URL('../src/', import.meta.url)
  const owners = pattern => globSync('**/*.{vue,ts}', { cwd: root }).filter(file => pattern.test(readFileSync(new URL(file, root), 'utf8'))).sort()
  // The viewer moves the large photo itself, from its thumbnail to the stage and under a finger.
  assert.deepEqual(owners(/<img\b|h\('img'/u), ['components/image/UIImage.vue', 'components/lightbox/UILightbox.vue'])
  assert.deepEqual(owners(/\buseImage\(/u).filter(file => file !== 'nuxt.ts'), ['components/image/UIImage.vue'])
})

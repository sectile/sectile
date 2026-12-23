import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { AppProvider, Button, PasswordField, ThemeProvider, defineTheme, useColorScheme } from '@sectile/opus'

const styles = await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8')

async function render(node) {
  return renderToString(createSSRApp({ render: () => node }))
}

test('color schemes: system is the default and dark bases apply by attribute or by preference', () => {
  assert.match(styles, /:root\{[^}]*color-scheme:\s*light dark/u)
  assert.match(styles, /\[data-opus-color-scheme=light\],\[data-opus-color-scheme=system\]/u)
  assert.match(styles, /@media screen and \(prefers-color-scheme:\s*dark\)\{:root:where\(:not\(\[data-opus-color-scheme=light\]\)\),\[data-opus-color-scheme=system\]/u)
  // Paper is light, so a dark page prints dark text instead of light text without its background.
  assert.match(styles, /@media not print\{\[data-opus-color-scheme=dark\]\{/u)
  assert.equal(styles.includes('light-dark('), false, 'light-dark() is above the stylesheet target and canvas cannot parse it')
})

test('derived colors are declared again on every theme scope so a scope recomputes them', () => {
  assert.match(styles, /\[data-opus-theme\][^{]*\{[^}]*--opus-color-accent-hover:/u)
  assert.match(styles, /--opus-color-accent-hover:color-mix\(/u)
})

test('a theme with a base color renders it as a scope variable and the scheme as an attribute', async () => {
  const html = await render(h(ThemeProvider, { theme: defineTheme({ colorScheme: 'dark', tokens: { color: { accent: '#6748a2' } } }) }, () => h('p', 'x')))
  assert.match(html, /data-opus-color-scheme="dark"/u)
  assert.match(html, /--opus-color-accent:\s*#6748a2/u)
})

test('useColorScheme is exported and starts as system on the server', async () => {
  let scheme
  await render(h({ setup() { scheme = useColorScheme().value; return () => h('i') } }))
  assert.equal(scheme, 'system')
})

test('Button tone is a data attribute independent of the variant', async () => {
  const html = await render(h(Button, { tone: 'danger', variant: 'outline' }, () => 'Delete'))
  assert.match(html, /data-tone="danger"/u)
  assert.match(html, /data-variant="outline"/u)
})

test('an icon purpose is replaced through AppProvider, and the rest keep their default icons', async () => {
  const Custom = { render: () => h('svg', { class: 'custom-icon' }) }
  const withProvider = await render(h(AppProvider, { icons: { show: Custom, hide: Custom } }, () => h(PasswordField, { label: 'Password' })))
  assert.match(withProvider, /custom-icon/u)
  const plain = await render(h(AppProvider, null, () => h(PasswordField, { label: 'Password' })))
  assert.doesNotMatch(plain, /custom-icon/u)
  assert.match(plain, /<svg/u)
})

test('only the icon module imports the icon library', async () => {
  const offenders = []
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directory)
      if (entry.isDirectory()) await walk(path)
      else if (/\.(vue|ts)$/u.test(entry.name) && !path.pathname.endsWith('/components/shared/icons.ts')) {
        if ((await readFile(path, 'utf8')).includes('@lucide/vue')) offenders.push(path.pathname)
      }
    }
  }
  await walk(new URL('../src/components/', import.meta.url))
  assert.deepEqual(offenders, [])
})

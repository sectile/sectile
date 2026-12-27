import { createServer as createHTTPServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer as createViteServer } from 'vite'

const fixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../tests/browser')
const port = Number.parseInt(process.env['SECTILE_BROWSER_PORT'] ?? '4179', 10)
if (!Number.isSafeInteger(port) || port < 0 || port > 65_535)
  throw new TypeError('SECTILE_BROWSER_PORT must be a valid TCP port.')

const server = createHTTPServer()
const vite = await createViteServer({
  root: fixtureRoot,
  appType: 'custom',
  logLevel: 'error',
  resolve: { alias: JSON.parse(process.env['SECTILE_BROWSER_ALIASES'] ?? '[]'), dedupe: ['vue', '@lucide/vue'] },
  define: { __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true' },
  // The update socket shares this server: the Vue server of the same run owns the default port.
  server: { middlewareMode: true, host: '127.0.0.1', hmr: { server } },
})
const template = fixture => `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"></head>
  <body><div id="app"></div><script type="module" src="/${fixture}"></script></body>
</html>`
const pages = {
  '/': template('overlay-fixture.mjs'), '/layout': template('layout-fixture.mjs'), '/form': template('form-fixture.mjs'), '/reorder': template('reorder-fixture.mjs'),
  '/content': template('content-fixture.mjs'), '/controls': template('controls-fixture.mjs'), '/theme': template('theme-fixture.mjs'),
}

server.on('request', async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost')
  if (!Object.hasOwn(pages, pathname)) {
    vite.middlewares(request, response)
    return
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  response.end(await vite.transformIndexHtml(pathname, pages[pathname]))
})

await new Promise((resolveListen) => server.listen(port, '127.0.0.1', resolveListen))
console.log(`browser verification ready: http://127.0.0.1:${server.address().port}/`)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await vite.close()
    server.close(() => process.exit(0))
  })
}

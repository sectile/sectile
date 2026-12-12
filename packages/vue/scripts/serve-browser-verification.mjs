import { createServer as createHTTPServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp } from 'vue'
import { createServer as createViteServer } from 'vite'
import { createHydrationFixture } from '../tests/browser/hydration-fixture.mjs'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fixtureRoot = resolve(packageRoot, 'tests/browser')
const port = Number.parseInt(process.env['SECTILE_BROWSER_PORT'] ?? '4178', 10)
if (!Number.isSafeInteger(port) || port < 0 || port > 65_535)
  throw new TypeError('SECTILE_BROWSER_PORT must be a valid TCP port.')

const vite = await createViteServer({
  root: fixtureRoot,
  appType: 'custom',
  logLevel: 'error',
  resolve: { alias: JSON.parse(process.env['SECTILE_BROWSER_ALIASES'] ?? '[]'), dedupe: ['vue'] },
  define: {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
  },
  server: { middlewareMode: true, host: '127.0.0.1' },
})
const rendered = await renderToString(createSSRApp(createHydrationFixture()))
const template = `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"></head>
  <body>
    <div id="app">${rendered}</div>
    <div id="external-form-control"></div>
    <pre id="result">pending</pre>
    <script type="module" src="/client.mjs?wi=47"></script>
  </body>
</html>`

const server = createHTTPServer(async (request, response) => {
  if (new URL(request.url ?? '/', 'http://localhost').pathname === '/interactions') {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end('<!doctype html><html lang="en"><body><div id="probe"></div><script type="module" src="/interaction-fixture.mjs"></script></body></html>')
    return
  }
  if (new URL(request.url ?? '/', 'http://localhost').pathname === '/tabular-interchange') {
    // A grid with its cell range and clipboard bound, and the controls that export it, for copy, paste and CSV checks.
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(`<!doctype html><html lang="en"><body>
<div id="grid-host"></div>
<p><button id="export-view" type="button">Export view</button> <button id="export-all" type="button">Export all matching</button> <input id="outside" aria-label="Outside input"></p>
<pre id="csv"></pre><pre id="log"></pre>
<script type="module" src="/tabular-interchange-fixture.mjs"></script></body></html>`)
    return
  }
  if (new URL(request.url ?? '/', 'http://localhost').pathname === '/until-found') {
    // Static panels so the browser's text-fragment match runs after the fixture connects.
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(`<!doctype html><html lang="en"><body>
<button id="disclosure-trigger" type="button">Details</button>
<div id="disclosure-panel" hidden="until-found">disclosure needle</div>
<div style="height:3000px"></div>
<div id="accordion"><button id="accordion-trigger" type="button">Refused</button>
<div id="accordion-panel" hidden="until-found">accordion needle</div></div>
<script type="module" src="/until-found-fixture.mjs"></script></body></html>`)
    return
  }
  if (new URL(request.url ?? '/', 'http://localhost').pathname !== '/') {
    vite.middlewares(request, response)
    return
  }
  try {
    const html = await vite.transformIndexHtml('/', template)
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(html)
  } catch (error) {
    vite.ssrFixStacktrace(error)
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    response.end(error instanceof Error ? error.stack : String(error))
  }
})

await new Promise((resolveListen) => server.listen(port, '127.0.0.1', resolveListen))
console.log(`browser verification ready: http://127.0.0.1:${server.address().port}/`)

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await vite.close()
    server.close(() => process.exit(0))
  })
}

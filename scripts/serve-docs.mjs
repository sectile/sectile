// Serves the generated docs as their static host does: a clean URL resolves to `<path>.html` without a redirect,
// `_redirects` applies, and media answers byte ranges. It first builds the packages and the docs when an input of
// that build changed since the output was made.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('..', import.meta.url))
const root = join(repository, 'apps/docs/.output/public')
const port = Number(process.argv[2])
if (!Number.isInteger(port) || port <= 0) throw new Error('Usage: node scripts/serve-docs.mjs <port>')

// Tracked and new files the build can read, plus the environment that changes its output.
const inputs = ['apps/docs', 'packages', 'tools', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig*.json']
const unread = /^packages\/[^/]+\/(?:tests|type-tests|testing|benchmarks|verification)\//u

function fingerprint() {
  const hash = createHash('sha256')
  for (const name of ['NUXT_APP_BASE_URL', 'NUXT_PUBLIC_SITE_URL']) hash.update(`${name}=${process.env[name] ?? ''}\0`)
  const listed = execFileSync('git', ['ls-files', '-coz', '--exclude-standard', '--', ...inputs], { cwd: repository, encoding: 'utf8', maxBuffer: 1 << 26 })
  for (const file of listed.split('\0')) {
    if (file === '' || unread.test(file) || stat(join(repository, file)) === undefined) continue
    const content = readFileSync(join(repository, file))
    hash.update(`${file}\0${content.length}\0`).update(content)
  }
  return hash.digest('hex')
}

// The stamp sits beside the generated site, so anything that regenerates the output also removes it.
function buildWhenChanged() {
  const stamp = join(repository, 'apps/docs/.output/serve-docs.sha256')
  const current = fingerprint()
  if (stat(join(root, '404.html')) !== undefined && stat(stamp) !== undefined && readFileSync(stamp, 'utf8') === current) {
    console.log('docs are up to date')
    return
  }
  for (const script of ['build', 'build:docs']) execFileSync('pnpm', ['run', script], { cwd: repository, stdio: 'inherit' })
  writeFileSync(stamp, current)
}

const types = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon', '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8',
  '.mp4': 'video/mp4', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm', '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.xml': 'application/xml',
}

function stat(path) {
  try {
    const found = statSync(path)
    return found.isFile() ? found : undefined
  } catch {
    return undefined
  }
}

buildWhenChanged()

const redirects = new Map()
if (stat(join(root, '_redirects')) !== undefined) {
  for (const line of readFileSync(join(root, '_redirects'), 'utf8').split('\n')) {
    const [from, to, status] = line.trim().split(/\s+/u)
    if (to !== undefined) redirects.set(from, { to, status: Number(status) || 301 })
  }
}

function pathnameOf(url) {
  try {
    return decodeURIComponent(new URL(url, 'http://localhost').pathname)
  } catch {
    return undefined
  }
}

createServer((request, response) => {
  const pathname = pathnameOf(request.url)
  if (pathname === undefined) return response.writeHead(400).end()
  const redirect = redirects.get(pathname)
  if (redirect !== undefined) return response.writeHead(redirect.status, { location: redirect.to }).end()
  const path = resolve(root, `.${pathname}`)
  if (path !== root && !path.startsWith(root + sep)) return response.writeHead(403).end()

  let target = [path, `${path.replace(/\/+$/u, '')}.html`, join(path, 'index.html')].find(stat)
  let status = 200
  if (target === undefined) {
    target = join(root, '404.html')
    status = 404
  }
  const { size } = statSync(target)
  const headers = { 'accept-ranges': 'bytes', 'content-type': types[extname(target)] ?? 'application/octet-stream' }
  const range = status === 200 ? /^bytes=(\d*)-(\d*)$/u.exec(request.headers.range ?? '') : null
  let start = 0
  let end = size - 1
  if (range !== null && (range[1] !== '' || range[2] !== '')) {
    if (range[1] === '') start = Math.max(0, size - Number(range[2]))
    else {
      start = Number(range[1])
      if (range[2] !== '') end = Math.min(end, Number(range[2]))
    }
    if (start > end) return response.writeHead(416, { 'content-range': `bytes */${size}` }).end()
    status = 206
    headers['content-range'] = `bytes ${start}-${end}/${size}`
  }
  headers['content-length'] = end - start + 1
  response.writeHead(status, headers)
  if (request.method === 'HEAD' || size === 0) return response.end()
  createReadStream(target, { start, end }).on('error', () => response.destroy()).pipe(response)
}).listen(port, '127.0.0.1', () => console.log(`docs on http://127.0.0.1:${port}`))

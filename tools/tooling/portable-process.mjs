import {
  execFile as execFileCallback,
  execFileSync,
  spawnSync,
} from 'node:child_process'
import { existsSync } from 'node:fs'
import { win32 } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFileCallback)
const javascriptEntry = /\.[cm]?js$/u
const packageManagerCLIPaths = Object.freeze({
  npm: Object.freeze(['node_modules/npm/bin/npm-cli.js']),
  pnpm: Object.freeze([
    'node_modules/corepack/dist/pnpm.js',
    'node_modules/pnpm/bin/pnpm.cjs',
    'node_modules/pnpm/bin/pnpm.js',
  ]),
})

export function resolvePortableCommand(command, args = [], options = {}) {
  const platform = options.platform ?? process.platform
  const cliPaths = packageManagerCLIPaths[command]
  if (cliPaths === undefined) {
    return Object.freeze({ command, args: Object.freeze([...args]) })
  }

  const environment = options.env ?? process.env
  const node = environment.npm_node_execpath ?? options.nodePath ?? process.execPath
  const activeManager = environment.npm_config_user_agent?.split('/')[0]
  const activeCLI = activeManager === command ? environment.npm_execpath : undefined
  if (activeCLI !== undefined) {
    // pnpm 12 runs as a native executable; node can only start a JavaScript entry.
    return javascriptEntry.test(activeCLI)
      ? Object.freeze({ command: node, args: Object.freeze([activeCLI, ...args]) })
      : Object.freeze({ command: activeCLI, args: Object.freeze([...args]) })
  }
  if (platform !== 'win32') {
    return Object.freeze({ command, args: Object.freeze([...args]) })
  }

  const exists = options.exists ?? existsSync
  const searchRoots = [
    win32.dirname(node),
    ...(environment.Path ?? environment.PATH ?? '').split(win32.delimiter).filter(Boolean),
  ]
  const cli = [...new Set(searchRoots)]
    .flatMap((root) => cliPaths.map((path) => win32.join(root, path)))
    .find((path) => exists(path))
  if (cli === undefined) {
    throw new Error(
      `Cannot locate the ${command} JavaScript CLI for Windows. Run this script through ${command} or expose its installation directory on PATH.`,
    )
  }
  return Object.freeze({ command: node, args: Object.freeze([cli, ...args]) })
}

export function spawnSyncPortable(command, args = [], options = {}) {
  const resolved = resolvePortableCommand(command, args, { env: options.env })
  return spawnSync(resolved.command, resolved.args, options)
}

export function execFileSyncPortable(command, args = [], options = {}) {
  const resolved = resolvePortableCommand(command, args, { env: options.env })
  return execFileSync(resolved.command, resolved.args, options)
}

export function execFilePortable(command, args = [], options = {}) {
  const resolved = resolvePortableCommand(command, args, { env: options.env })
  return execFileAsync(resolved.command, resolved.args, options)
}

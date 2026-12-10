import type * as library from './library-exports'

export * from './library-exports'

declare module './component.contracts' {
  /** The root entry registers the public library for name resolution. */
  interface PublicLibrary {
    readonly library: typeof library
  }
}

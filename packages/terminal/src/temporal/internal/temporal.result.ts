import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import type { TemporalErrorCode } from '@sectile/temporal'

interface TerminalFacadeOptions {
  readonly onUpdate?: () => void
}

interface TerminalSnapshotConnection {
  getSnapshot(): { readonly state: unknown }
}

export type TerminalTemporalResult<T> = Result<T, TemporalErrorCode>

export function createTerminalTemporalFacadeConnection<
  Options extends TerminalFacadeOptions,
  Connection extends TerminalSnapshotConnection,
>(
  options: Options,
  construct: (options: Options) => TerminalTemporalResult<Connection>,
): TerminalTemporalResult<FacadeConnection<Connection>> {
  return createFacadeConnection<Options, Connection, TemporalErrorCode>(
    options,
    construct,
  )
}

import type { StateChange } from '../../component.contracts'

export interface CopyToClipboardStatusChange extends StateChange<
  'idle' | 'pending' | 'copied' | 'failed', 'copy' | 'copied' | 'failed' | 'expired' | 'value-change'
> {
  readonly detail?: { readonly error: unknown }
}

export interface FullscreenActiveChange extends StateChange<boolean, 'browser'> {}

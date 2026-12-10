import type { ImageErrorCode, ImageStatus } from '@sectile/vue/image'
import type { StateChange } from '../../component.contracts'

export interface ImageStatusChange extends StateChange<
  ImageStatus, 'source-cleared' | 'loading' | 'loaded' | 'failed'
> {
  readonly detail: { readonly src?: string; readonly error?: ImageErrorCode }
}

import type { FileInputRootEmits, FileInputRootExpose } from '@sectile/vue/form/file-input'
import type { StateTransitionContext } from '../../component-transitions'

export interface FileInputDragTransitionContext extends StateTransitionContext<
  'idle' | 'dragging', 'enter' | 'leave' | 'drop' | 'cancel' | 'unavailable'
> {}

// The root's change and reject events reach the author unchanged.
export type FileInputEvents = Pick<FileInputRootEmits, 'update:modelValue' | 'change' | 'reject'>

export type FileInputExpose = FileInputRootExpose

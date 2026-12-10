import type { FileInputRootEmits, FileInputRootExpose } from '@sectile/vue/form/file-input'
import type { StateChange } from '../../component.contracts'

export interface FileInputDragStateChange extends StateChange<
  'idle' | 'dragging', 'enter' | 'leave' | 'drop' | 'cancel' | 'unavailable'
> {}

// The root's change and reject events reach the author unchanged; Opus tracks the drag state itself.
export type FileInputEvents = Pick<FileInputRootEmits, 'update:modelValue' | 'change' | 'reject'> & {
  dragStateChange: [change: FileInputDragStateChange]
}

export type FileInputExpose = FileInputRootExpose
